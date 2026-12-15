<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\WooOrder;
use App\Models\WooOrderItem;
use App\Services\Invoice\InvoiceNumberService;
use App\Services\WooCommerce\MirrorVersion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class GstInvoiceController extends Controller
{
    public function markGenerated(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'order_ids' => ['required', 'array', 'min:1'],
            'order_ids.*' => ['integer', 'min:1'],
        ]);

        $ids = array_values(array_unique(array_map('intval', $validated['order_ids'])));
        $now = now();

        $orders = WooOrder::query()
            ->whereIn('id', $ids)
            ->whereNotNull('woo_paid_at')
            ->whereNotIn('status', ['failed', 'cancelled', 'refunded'])
            ->orderBy('id')
            ->get();

        if ($orders->isEmpty()) {
            return response()->json([
                'message' => 'GST invoices can only be generated for paid orders.',
            ], 422);
        }

        $paidIds = $orders->pluck('id')->all();
        $invoiceNumbers = [];

        foreach ($orders as $order) {
            $invoiceNumbers[(string) $order->id] = InvoiceNumberService::assignIfMissing($order);
        }

        WooOrder::query()
            ->whereIn('id', $paidIds)
            ->whereNull('gst_invoice_generated_at')
            ->update(['gst_invoice_generated_at' => $now]);

        MirrorVersion::bump('orders');

        return response()->json([
            'ok' => true,
            'order_ids' => $paidIds,
            'generated_at' => $now->toIso8601String(),
            'invoice_numbers' => $invoiceNumbers,
        ]);
    }

    public function createManual(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'customer_name' => ['required', 'string', 'max:255'],
            'customer_phone' => ['nullable', 'string', 'max:50'],
            'customer_email' => ['nullable', 'email', 'max:255'],
            'billing_address' => ['nullable', 'string', 'max:500'],
            'billing_city' => ['nullable', 'string', 'max:120'],
            'billing_state' => ['nullable', 'string', 'max:120'],
            'billing_postcode' => ['nullable', 'string', 'max:30'],
            'payment_method' => ['nullable', 'string', 'max:100'],
            'payment_status' => ['nullable', 'in:paid'],
            'invoice_date' => ['nullable', 'date'],
            'shipping_total' => ['nullable', 'numeric', 'min:0'],
            'discount_total' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_woo_id' => ['nullable', 'integer', 'min:0'],
            'items.*.name' => ['required', 'string', 'max:255'],
            'items.*.sku' => ['nullable', 'string', 'max:100'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.price' => ['required', 'numeric', 'min:0'],
        ]);

        $order = DB::transaction(function () use ($validated) {
            $maxManualWooId = (int) WooOrder::query()
                ->where('woo_id', '>=', 9000000000)
                ->lockForUpdate()
                ->max('woo_id');
            $wooId = $maxManualWooId >= 9000000000 ? $maxManualWooId + 1 : 9000000001;

            $itemsSubtotal = 0.0;
            $lineItemsData = [];
            foreach ($validated['items'] as $idx => $item) {
                $qty = (int) $item['quantity'];
                $unitPrice = (float) $item['price'];
                $lineTotal = round($qty * $unitPrice, 2);
                $itemsSubtotal += $lineTotal;

                $lineItemsData[] = [
                    'order_woo_id' => $wooId,
                    'woo_item_id' => $idx + 1,
                    'product_woo_id' => (int) ($item['product_woo_id'] ?? 0),
                    'variation_woo_id' => 0,
                    'name' => $item['name'],
                    'sku' => ($item['sku'] ?? null) ?: null,
                    'quantity' => $qty,
                    'subtotal' => number_format($lineTotal, 2, '.', ''),
                    'total' => number_format($lineTotal, 2, '.', ''),
                ];
            }

            $shippingTotal = round((float) ($validated['shipping_total'] ?? 0), 2);
            $discountTotal = round((float) ($validated['discount_total'] ?? 0), 2);
            $grandTotal = max(0, round($itemsSubtotal + $shippingTotal - $discountTotal, 2));

            $isPaid = true;
            $createdAt = ! empty($validated['invoice_date'])
                ? Carbon::parse($validated['invoice_date'])->setTimeFrom(now())
                : now();
            $now = now();

            $nameParts = preg_split('/\s+/', trim($validated['customer_name']), 2);
            $firstName = $nameParts[0] ?? $validated['customer_name'];
            $lastName = $nameParts[1] ?? '';

            $billing = [
                'first_name' => $firstName,
                'last_name' => $lastName,
                'address_1' => $validated['billing_address'] ?? '',
                'address_2' => '',
                'city' => $validated['billing_city'] ?? '',
                'state' => $validated['billing_state'] ?? '',
                'postcode' => $validated['billing_postcode'] ?? '',
                'country' => 'IN',
                'email' => $validated['customer_email'] ?? '',
                'phone' => $validated['customer_phone'] ?? '',
            ];

            $paymentTitle = trim((string) ($validated['payment_method'] ?? 'Cash'));
            $paymentSlug = strtolower(preg_replace('/[^a-z0-9]+/i', '_', $paymentTitle) ?: 'cash');

            $order = WooOrder::create([
                'woo_id' => $wooId,
                'number' => 'M-' . ($wooId - 9000000000),
                'status' => 'processing',
                'currency' => 'INR',
                'total' => number_format($grandTotal, 2, '.', ''),
                'refunded_total' => '0.00',
                'discount_total' => number_format($discountTotal, 2, '.', ''),
                'shipping_total' => number_format($shippingTotal, 2, '.', ''),
                'total_tax' => '0.00',
                'payment_method' => $paymentSlug,
                'payment_method_title' => $paymentTitle,
                'transaction_id' => null,
                'customer_woo_id' => 0,
                'billing_name' => $validated['customer_name'],
                'billing_email' => $validated['customer_email'] ?? null,
                'billing_phone' => $validated['customer_phone'] ?? null,
                'billing_city' => $validated['billing_city'] ?? null,
                'billing_state' => $validated['billing_state'] ?? null,
                'shipping_city' => $validated['billing_city'] ?? null,
                'shipping_state' => $validated['billing_state'] ?? null,
                'customer_note' => $validated['notes'] ?? null,
                'coupon_codes' => [],
                'woo_created_at' => $createdAt,
                'woo_paid_at' => $isPaid ? $createdAt : null,
                'woo_completed_at' => null,
                'gst_invoice_generated_at' => $now,
                'raw' => [
                    'manual_invoice' => true,
                    'billing' => $billing,
                    'shipping' => $billing,
                ],
            ]);

            foreach ($lineItemsData as $itemRow) {
                WooOrderItem::create($itemRow);
            }

            $invoiceNo = InvoiceNumberService::assignIfMissing($order);
            $order->update([
                'number' => str_replace('INV-', '', $invoiceNo),
            ]);

            return $order->fresh('items.product');
        });

        MirrorVersion::bump('orders');
        $order->append(WooOrder::DETAIL_ATTRS);

        return response()->json($order, 201);
    }
}

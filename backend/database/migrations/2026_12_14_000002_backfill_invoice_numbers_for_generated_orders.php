<?php

use App\Models\AppSetting;
use App\Models\WooOrder;
use App\Services\Invoice\InvoiceNumberService;
use App\Services\WooCommerce\MirrorVersion;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        $orders = WooOrder::query()
            ->whereNotNull('gst_invoice_generated_at')
            ->whereNull('invoice_number')
            ->orderBy('woo_created_at')
            ->orderBy('id')
            ->get();

        $seq = 1;
        foreach ($orders as $order) {
            $formatted = InvoiceNumberService::format($seq);
            while (WooOrder::query()->where('invoice_number', $formatted)->exists()) {
                $seq++;
                $formatted = InvoiceNumberService::format($seq);
            }

            WooOrder::query()
                ->whereKey($order->id)
                ->update(['invoice_number' => $formatted]);

            $seq++;
        }

        $currentNext = (int) (AppSetting::getValue(InvoiceNumberService::NEXT_NUMBER_KEY) ?? 11);
        $targetNext = max(11, $currentNext, $seq);
        InvoiceNumberService::setNextNumber($targetNext);

        MirrorVersion::bump('orders');
    }

    public function down(): void
    {
        // Non-destructive backfill; nothing to roll back.
    }
};

<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\WooOrder;
use App\Services\WooCommerce\MirrorVersion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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

        WooOrder::query()
            ->whereIn('id', $ids)
            ->whereNull('gst_invoice_generated_at')
            ->update(['gst_invoice_generated_at' => $now]);

        MirrorVersion::bump('orders');

        return response()->json([
            'ok' => true,
            'order_ids' => $ids,
            'generated_at' => $now->toIso8601String(),
        ]);
    }
}

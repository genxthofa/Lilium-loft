<?php

namespace App\Services\Invoice;

use App\Models\AppSetting;
use App\Models\WooOrder;
use Illuminate\Support\Facades\DB;

class InvoiceNumberService
{
    public const NEXT_NUMBER_KEY = 'next_invoice_number';

    public static function format(int $sequence): string
    {
        return 'INV-' . str_pad((string) max(1, $sequence), 3, '0', STR_PAD_LEFT);
    }

    public static function getNextNumber(): int
    {
        $raw = AppSetting::getValue(self::NEXT_NUMBER_KEY);

        return max(1, (int) ($raw ?? 11));
    }

    public static function setNextNumber(int $next): int
    {
        $normalized = max(1, $next);
        AppSetting::setValue(self::NEXT_NUMBER_KEY, (string) $normalized);

        return $normalized;
    }

    /**
     * Atomically assign the next running invoice number (e.g. INV-011) to an order if it does not already have one.
     */
    public static function assignIfMissing(WooOrder $order): string
    {
        if (! empty($order->invoice_number)) {
            return (string) $order->invoice_number;
        }

        return DB::transaction(function () use ($order): string {
            $lockedOrder = WooOrder::query()->whereKey($order->id)->lockForUpdate()->first();
            if ($lockedOrder && ! empty($lockedOrder->invoice_number)) {
                $order->invoice_number = $lockedOrder->invoice_number;

                return (string) $lockedOrder->invoice_number;
            }

            AppSetting::query()->firstOrCreate(
                ['key' => self::NEXT_NUMBER_KEY],
                ['value' => '11']
            );

            $setting = AppSetting::query()
                ->where('key', self::NEXT_NUMBER_KEY)
                ->lockForUpdate()
                ->first();

            $seq = max(1, (int) ($setting?->value ?? 11));
            $formatted = self::format($seq);

            while (WooOrder::query()->where('invoice_number', $formatted)->exists()) {
                $seq++;
                $formatted = self::format($seq);
            }

            WooOrder::query()
                ->whereKey($order->id)
                ->update(['invoice_number' => $formatted]);

            AppSetting::query()->updateOrCreate(
                ['key' => self::NEXT_NUMBER_KEY],
                ['value' => (string) ($seq + 1)]
            );

            $order->invoice_number = $formatted;

            return $formatted;
        });
    }
}

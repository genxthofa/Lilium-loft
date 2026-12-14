<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Invoice\InvoiceNumberService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InvoiceSettingsController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json($this->payload());
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'next_invoice_number' => ['required', 'integer', 'min:1', 'max:999999999'],
        ]);

        InvoiceNumberService::setNextNumber((int) $validated['next_invoice_number']);

        return response()->json($this->payload());
    }

    private function payload(): array
    {
        $next = InvoiceNumberService::getNextNumber();

        return [
            'next_invoice_number' => $next,
            'next_invoice_preview' => InvoiceNumberService::format($next),
            'prefix' => 'INV-',
        ];
    }
}

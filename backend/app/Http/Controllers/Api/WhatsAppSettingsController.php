<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WhatsAppSettingsController extends Controller
{
    public const ADMIN_PHONE_KEY = 'interakt_admin_phone';
    public const STATUS_MODE_KEY = 'whatsapp_status_mode';
    public const ENABLED_KEY = 'whatsapp_enabled';

    public function index(): JsonResponse
    {
        return response()->json($this->payload());
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'admin_phone' => ['nullable', 'string', 'max:500'],
            'status_notification_mode' => ['nullable', 'in:auto,ask'],
            'enabled' => ['nullable', 'boolean'],
        ]);

        if (array_key_exists('admin_phone', $validated)) {
            AppSetting::setValue(self::ADMIN_PHONE_KEY, $validated['admin_phone']);
        }

        if (array_key_exists('status_notification_mode', $validated) && $validated['status_notification_mode'] !== null) {
            AppSetting::setValue(self::STATUS_MODE_KEY, $validated['status_notification_mode']);
        }

        if (array_key_exists('enabled', $validated) && $validated['enabled'] !== null) {
            AppSetting::setValue(self::ENABLED_KEY, $validated['enabled'] ? '1' : '0');
        }

        return response()->json($this->payload());
    }

    public static function getStatusNotificationMode(): string
    {
        $mode = AppSetting::getValue(self::STATUS_MODE_KEY, 'auto');

        return in_array($mode, ['auto', 'ask'], true) ? $mode : 'auto';
    }

    public static function isWhatsAppEnabled(): bool
    {
        $val = AppSetting::getValue(self::ENABLED_KEY);
        if ($val !== null) {
            return $val === '1' || strtolower($val) === 'true';
        }

        return (bool) config('services.interakt.enabled');
    }

    private function payload(): array
    {
        $dbPhone = AppSetting::getValue(self::ADMIN_PHONE_KEY) ?? '';
        $envPhone = trim((string) config('services.interakt.admin_phone', ''));
        $effectivePhone = $dbPhone !== '' ? $dbPhone : $envPhone;

        return [
            'enabled' => self::isWhatsAppEnabled(),
            'status_notification_mode' => self::getStatusNotificationMode(),
            'admin_phone' => $dbPhone,
            'env_admin_phone' => $envPhone,
            'effective_admin_phone' => $effectivePhone,
            'configured' => $effectivePhone !== '',
        ];
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AppSetting extends Model
{
    protected $table = 'app_settings';

    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'key',
        'value',
    ];

    /**
     * Read a setting value from the database, returning $default if missing or table not yet migrated.
     */
    public static function getValue(string $key, ?string $default = null): ?string
    {
        try {
            $value = static::query()->where('key', $key)->value('value');

            if ($value === null || trim((string) $value) === '') {
                return $default;
            }

            return (string) $value;
        } catch (\Throwable) {
            return $default;
        }
    }

    /**
     * Persist or clear a setting value in the database.
     */
    public static function setValue(string $key, ?string $value): void
    {
        $normalized = $value !== null ? trim($value) : null;

        if ($normalized === null || $normalized === '') {
            static::query()->where('key', $key)->delete();

            return;
        }

        static::query()->updateOrCreate(
            ['key' => $key],
            ['value' => $normalized]
        );
    }
}

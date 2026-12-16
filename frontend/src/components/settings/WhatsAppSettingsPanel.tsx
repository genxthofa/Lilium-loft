import { useEffect, useState } from 'react';
import { Loader2, MessageSquare, RotateCcw, Save } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  whatsappSettingsApi,
  type WhatsAppSettings,
  type WhatsAppStatusMode,
} from '@/services/api/endpoints';
import { getErrorMessage } from '@/utils/errors';
import { toast } from 'sonner';

export function WhatsAppSettingsPanel() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<WhatsAppSettings | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [mode, setMode] = useState<WhatsAppStatusMode>('auto');
  const [adminPhone, setAdminPhone] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await whatsappSettingsApi.get();
        if (!active) return;
        setSettings(data);
        setEnabled(Boolean(data.enabled));
        setMode(data.status_notification_mode === 'ask' ? 'ask' : 'auto');
        setAdminPhone(data.admin_phone ?? '');
      } catch (e) {
        if (!active) return;
        toast.error(getErrorMessage(e, 'Failed to load WhatsApp settings'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (overrideAdminPhone?: string) => {
    setSaving(true);
    try {
      const updated = await whatsappSettingsApi.update({
        enabled,
        status_notification_mode: mode,
        admin_phone: (overrideAdminPhone !== undefined ? overrideAdminPhone : adminPhone).trim(),
      });
      setSettings(updated);
      setEnabled(Boolean(updated.enabled));
      setMode(updated.status_notification_mode === 'ask' ? 'ask' : 'auto');
      setAdminPhone(updated.admin_phone ?? '');
      toast.success('WhatsApp settings saved.');
    } catch (e) {
      toast.error(getErrorMessage(e, 'Failed to save WhatsApp settings'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12 text-muted-foreground gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span className="text-sm">Loading WhatsApp settings...</span>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b border-slate-100 bg-primary/5 flex flex-row items-center justify-between gap-4 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2 text-base text-slate-900">
            <MessageSquare className="h-4 w-4 text-primary" />
            <span>WhatsApp Configuration</span>
          </CardTitle>
          <CardDescription className="text-xs mt-0.5">
            New WordPress orders always send <strong>Order Placed</strong> automatically. Choose how
            status-change notifications behave below.
          </CardDescription>
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer select-none shrink-0">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-primary cursor-pointer"
          />
          <span className="text-xs font-bold tracking-wider uppercase text-slate-800">Enable</span>
        </label>
      </CardHeader>

      <CardContent className="pt-5 space-y-6">
        {/* Status Notification Mode */}
        <div className="space-y-2.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Status Notification Mode
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('ask')}
              className={`text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 ${
                mode === 'ask'
                  ? 'border-primary bg-primary/5 shadow-xs'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <span
                className={`mt-0.5 h-4 w-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  mode === 'ask' ? 'border-primary' : 'border-slate-300'
                }`}
              >
                {mode === 'ask' && <span className="h-2 w-2 rounded-full bg-primary" />}
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-semibold text-slate-900">
                  Ask Every Time (Modal Popup)
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Prompts a confirmation modal with customer details &amp; phone before sending.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMode('auto')}
              className={`text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 ${
                mode === 'auto'
                  ? 'border-primary bg-primary/5 shadow-xs'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <span
                className={`mt-0.5 h-4 w-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  mode === 'auto' ? 'border-primary' : 'border-slate-300'
                }`}
              >
                {mode === 'auto' && <span className="h-2 w-2 rounded-full bg-primary" />}
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-semibold text-slate-900">
                  Send Automatically
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Immediately sends the WhatsApp message to the customer upon status change.
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Admin WhatsApp Number (hidden for now) */}
        <div className="hidden space-y-2 max-w-xl pt-2 border-t border-slate-100">
          <label htmlFor="admin-whatsapp-phone" className="text-xs font-semibold text-slate-800 block">
            Admin WhatsApp Number(s)
          </label>
          <Input
            id="admin-whatsapp-phone"
            type="text"
            value={adminPhone}
            onChange={(e) => setAdminPhone(e.target.value)}
            placeholder={
              settings?.env_admin_phone
                ? `Using .env fallback: ${settings.env_admin_phone}`
                : '+919876543210 or 9876543210'
            }
            className="h-9 text-xs"
          />
          <p className="text-[11px] text-slate-500">
            Receives new order alerts with PDF invoice. If empty, falls back to{' '}
            <code className="bg-slate-100 px-1 py-0.5 rounded">INTERAKT_ADMIN_PHONE</code> in{' '}
            <code className="bg-slate-100 px-1 py-0.5 rounded">.env</code>
            {settings?.env_admin_phone ? ` (${settings.env_admin_phone})` : ''}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => handleSave()} disabled={saving}>
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
            ) : (
              <Save className="h-4 w-4 mr-1.5" />
            )}
            Save WhatsApp Settings
          </Button>
          {adminPhone.trim() !== '' && (
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => {
                setAdminPhone('');
                void handleSave('');
              }}
            >
              <RotateCcw className="h-4 w-4 mr-1.5" />
              Clear Number (.env Fallback)
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

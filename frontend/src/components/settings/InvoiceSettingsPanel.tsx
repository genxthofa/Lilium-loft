import { useEffect, useState } from 'react';
import { FileText, Loader2, Save } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { invoiceSettingsApi, type InvoiceSettings } from '@/services/api/endpoints';
import { getErrorMessage } from '@/utils/errors';
import { toast } from 'sonner';

function formatInvoicePreview(seq: number): string {
  const safe = Number.isFinite(seq) && seq >= 1 ? Math.floor(seq) : 1;
  return `INV-${String(safe).padStart(3, '0')}`;
}

export function InvoiceSettingsPanel() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<InvoiceSettings | null>(null);
  const [nextNumber, setNextNumber] = useState('11');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await invoiceSettingsApi.get();
        if (!active) return;
        setSettings(data);
        setNextNumber(String(data.next_invoice_number ?? 11));
      } catch (e) {
        if (!active) return;
        toast.error(getErrorMessage(e, 'Failed to load invoice settings'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const parsedNumber = Math.max(1, parseInt(nextNumber, 10) || 1);
  const preview = formatInvoicePreview(parsedNumber);

  const handleSave = async () => {
    const val = parseInt(nextNumber, 10);
    if (!Number.isFinite(val) || val < 1) {
      toast.error('Please enter a valid starting number (1 or greater).');
      return;
    }

    setSaving(true);
    try {
      const updated = await invoiceSettingsApi.update(val);
      setSettings(updated);
      setNextNumber(String(updated.next_invoice_number));
      toast.success(`Next invoice number set to ${updated.next_invoice_preview}.`);
    } catch (e) {
      toast.error(getErrorMessage(e, 'Failed to save invoice settings'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12 text-muted-foreground gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span className="text-sm">Loading invoice settings...</span>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <FileText className="h-4 w-4 text-primary" />
          Running Invoice Number
        </CardTitle>
        <CardDescription>
          Set the next sequential invoice number used across both WordPress orders and the React
          dashboard. For example, if WordPress already reached 10, set this to <strong>11</strong>{' '}
          so the next order or generated invoice becomes <strong>INV-011</strong>.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2 max-w-md">
          <label htmlFor="next-invoice-number" className="text-sm font-medium leading-none block">
            Next Invoice Number
          </label>
          <Input
            id="next-invoice-number"
            type="number"
            min={1}
            step={1}
            value={nextNumber}
            onChange={(e) => setNextNumber(e.target.value)}
            placeholder="11"
          />
          <p className="text-xs text-muted-foreground">
            Automatically increments by 1 for each new WordPress order or newly generated GST invoice.
          </p>
        </div>

        <div className="rounded-lg border bg-muted/40 p-3.5 text-xs space-y-1.5 max-w-md">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Next invoice preview:</span>
            <span className="font-mono font-semibold text-foreground">{preview}</span>
          </div>
          {settings && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Currently saved in DB:</span>
              <span className="font-mono text-foreground">{settings.next_invoice_preview}</span>
            </div>
          )}
        </div>

        <div>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
            ) : (
              <Save className="h-4 w-4 mr-1.5" />
            )}
            Save Invoice Number
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

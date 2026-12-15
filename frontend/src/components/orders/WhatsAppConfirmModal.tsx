import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  MessageSquare,
  Phone,
  Send,
  User,
  X,
} from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Order, OrderStatus } from '@/types';

const STATUS_LABELS: Record<string, string> = {
  processing: 'Order Placed',
  'in-processing': 'Processing',
  dispatch: 'Dispatched',
  'out-for-delivery': 'Out for Delivery',
  completed: 'Delivered',
};

function extractTenDigitPhone(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits.slice(-10);
}

interface WhatsAppConfirmModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: Order;
  nextStatus: OrderStatus | null;
  onConfirm: (sendWhatsApp: boolean, whatsappPhone?: string) => Promise<void>;
}

export function WhatsAppConfirmModal({
  open,
  onOpenChange,
  order,
  nextStatus,
  onConfirm,
}: WhatsAppConfirmModalProps) {
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [submitting, setSubmitting] = useState<'send' | 'skip' | null>(null);

  useEffect(() => {
    if (!open) return;
    const rawPhone = order.billing?.phone || order.shipping?.phone || '';
    setPhone(extractTenDigitPhone(rawPhone));
    setPhoneError('');
    setSubmitting(null);
  }, [open, order]);

  if (!nextStatus) return null;

  const statusLabel = STATUS_LABELS[nextStatus] || nextStatus;
  const includesPdf = nextStatus === 'completed';

  const handleSend = async () => {
    const clean = phone.replace(/\D/g, '');
    if (clean.length !== 10) {
      setPhoneError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setPhoneError('');
    setSubmitting('send');
    try {
      await onConfirm(true, `+91${clean}`);
      onOpenChange(false);
    } finally {
      setSubmitting(null);
    }
  };

  const handleSkip = async () => {
    setSubmitting('skip');
    try {
      await onConfirm(false);
      onOpenChange(false);
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !submitting && onOpenChange(v)}>
      <DialogContent className="sm:max-w-[440px] p-0 gap-0 overflow-hidden [&>button]:hidden">
        {/* Primary Header Banner */}
        <div className="bg-primary text-primary-foreground px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
              <MessageSquare className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold leading-tight truncate">
                Send WhatsApp Update
              </h3>
              <p className="text-[11px] text-white/80 truncate mt-0.5">
                Order #{order.orderNumber} • {statusLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={!!submitting}
            onClick={() => onOpenChange(false)}
            className="p-1 rounded-md text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 bg-white">
          {/* Summary Card */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-slate-400" />
                <span>Customer:</span>
              </span>
              <span className="font-semibold text-slate-900 truncate max-w-[220px]">
                {order.customerName || 'Guest'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-slate-400" />
                <span>{includesPdf ? 'Attachment:' : 'New Status:'}</span>
              </span>
              {includesPdf ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
                  <CheckCircle2 className="h-3 w-3" />
                  PDF Included
                </span>
              ) : (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
                  {statusLabel}
                </span>
              )}
            </div>
          </div>

          {/* Customer WhatsApp Number */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
              Customer WhatsApp Number
            </label>
            <div
              className={`flex items-center rounded-xl border bg-white px-3 h-11 transition-colors focus-within:ring-2 focus-within:ring-primary/30 ${
                phoneError ? 'border-red-500' : 'border-slate-300 focus-within:border-primary'
              }`}
            >
              <span className="text-xs font-medium text-slate-400 pr-2.5 select-none">+91</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={10}
                disabled={!!submitting}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                  if (phoneError) setPhoneError('');
                }}
                placeholder="9876543210"
                className="flex-1 bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-300 focus:outline-none tracking-wide disabled:opacity-60"
              />
              <Phone className="h-4 w-4 text-slate-400 shrink-0 ml-2" />
            </div>
            {phoneError ? (
              <p className="text-[11px] text-red-600 font-medium flex items-center gap-1">
                <AlertCircle className="h-3 w-3 shrink-0" />
                <span>{phoneError}</span>
              </p>
            ) : (
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Enter the 10-digit mobile number where the customer will receive this WhatsApp update.
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/60 flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!!submitting}
            onClick={handleSkip}
            className="text-xs text-slate-600 hover:text-slate-900"
          >
            {submitting === 'skip' ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                <span>Updating...</span>
              </>
            ) : (
              <span>Skip / Close</span>
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!!submitting}
            onClick={handleSend}
            className="gap-1.5 text-xs bg-primary hover:bg-primary/90 text-primary-foreground px-4"
          >
            {submitting === 'send' ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Sending...</span>
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                <span>Send WhatsApp</span>
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

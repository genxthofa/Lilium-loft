import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  ExternalLink,
  FileText,
  Package,
  User,
  MapPin,
  CreditCard,
  Calendar,
  Truck,
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Order, OrderStatus } from '@/types';
import { formatCurrency, formatDateTime } from '@/utils/formatters';
import { useOrderStore, useProductStore, useUIStore } from '@/store';
import { whatsappSettingsApi } from '@/services/api/endpoints';
import { getErrorMessage } from '@/utils/errors';
import { InvoiceModal } from './InvoiceModal';
import { DispatchModal } from './DispatchModal';
import { WhatsAppConfirmModal } from './WhatsAppConfirmModal';
import { ImagePreviewModal } from '@/components/ui/image-preview-modal';
import { toast } from 'sonner';

const WA_TRIGGER_STATUSES: OrderStatus[] = [
  'processing',
  'in-processing',
  'dispatch',
  'out-for-delivery',
  'completed',
];

interface OrderDetailModalProps {
  order: Order | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onViewInvoice?: (order: Order) => void;
}

export function OrderDetailModal({
  order: orderProp,
  open,
  onOpenChange,
  onViewInvoice,
}: OrderDetailModalProps) {
  const navigate = useNavigate();
  const products = useProductStore((s) => s.products);
  const liveOrder = useOrderStore((s) =>
    orderProp ? s.orders.find((o) => String(o.id) === String(orderProp.id)) : undefined
  );
  const updateOrderStatus = useOrderStore((s) => s.updateOrderStatus);
  const { generateInvoice } = useUIStore();
  const [customerInvoiceOpen, setCustomerInvoiceOpen] = useState(false);
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [pendingWaStatus, setPendingWaStatus] = useState<OrderStatus | null>(null);
  const [previewImage, setPreviewImage] = useState<{ src: string; alt: string } | null>(null);
  const [pendingDispatch, setPendingDispatch] = useState<{
    courierName: string;
    trackingNumber: string;
  } | null>(null);
  const [askWhatsApp, setAskWhatsApp] = useState<boolean | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    whatsappSettingsApi
      .get()
      .then((s) => {
        if (active) setAskWhatsApp(Boolean(s.enabled && s.status_notification_mode === 'ask'));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open]);

  const order = liveOrder ?? orderProp;
  if (!order) return null;

  const shouldAskWhatsApp = async (): Promise<boolean> => {
    if (askWhatsApp !== null) return askWhatsApp;
    const settings = await whatsappSettingsApi.get().catch(() => null);
    const result = Boolean(settings?.enabled && settings?.status_notification_mode === 'ask');
    setAskWhatsApp(result);
    return result;
  };

  const handleStatusChange = async (newStatus: OrderStatus) => {
    if (newStatus === order.status) return;
    if (newStatus === 'dispatch') {
      setDispatchModalOpen(true);
      return;
    }
    if (WA_TRIGGER_STATUSES.includes(newStatus) && (await shouldAskWhatsApp())) {
      setPendingDispatch(null);
      setPendingWaStatus(newStatus);
      setWaModalOpen(true);
      return;
    }
    try {
      await updateOrderStatus(order.id, newStatus);
      toast.success(`Order #${order.orderNumber} status updated to ${newStatus}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleConfirmDispatch = async (courierName: string, trackingNumber: string) => {
    if (await shouldAskWhatsApp()) {
      setPendingDispatch({ courierName, trackingNumber });
      setPendingWaStatus('dispatch');
      setWaModalOpen(true);
      return;
    }
    try {
      await updateOrderStatus(order.id, 'dispatch', {
        courierName,
        trackingNumber,
      });
      toast.success(`Order #${order.orderNumber} marked as Dispatched.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
      throw err;
    }
  };

  const handleConfirmWhatsApp = async (sendWhatsApp: boolean, whatsappPhone?: string) => {
    if (!pendingWaStatus) return;
    try {
      await updateOrderStatus(order.id, pendingWaStatus, {
        ...(pendingDispatch ?? {}),
        sendWhatsApp,
        whatsappPhone,
      });
      toast.success(
        sendWhatsApp
          ? `Order #${order.orderNumber} updated & WhatsApp sent.`
          : `Order #${order.orderNumber} updated (WhatsApp skipped).`
      );
    } catch (err) {
      toast.error(getErrorMessage(err));
      throw err;
    }
  };

  const isGenerated = Boolean(order.gstInvoiceGeneratedAt);

  const getProductImage = (item: any) => {
    if (item.image) return item.image;
    const match = products.find(
      (p) =>
        (item.productId && (String(p.id) === String(item.productId) || String(p.wooId) === String(item.productId))) ||
        (item.sku && p.sku && String(p.sku).trim() === String(item.sku).trim()) ||
        (item.name && p.name && p.name.trim().toLowerCase() === item.name.trim().toLowerCase())
    );
    return (
      match?.images?.[0]?.src ||
      (match as any)?.image_url ||
      (match as any)?.imageUrl
    );
  };

  const billName = `${order.billing?.firstName || ''} ${order.billing?.lastName || ''}`.trim() || order.customerName || '—';
  const billAddress = [
    order.billing?.address1,
    order.billing?.address2,
    order.billing?.city,
    order.billing?.state,
    order.billing?.postcode,
  ].filter(Boolean).join(', ');

  const shipName = `${order.shipping?.firstName || ''} ${order.shipping?.lastName || ''}`.trim() || billName;
  const shipAddress = [
    order.shipping?.address1,
    order.shipping?.address2,
    order.shipping?.city,
    order.shipping?.state,
    order.shipping?.postcode,
  ].filter(Boolean).join(', ') || billAddress;

  const subtotal = order.items.reduce((acc, item) => acc + (item.total || item.price * item.quantity), 0);

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto overflow-x-hidden p-4 sm:p-6">
        <DialogHeader className="pb-3 border-b border-slate-100 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div className="flex items-center gap-2.5">
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900">
                  Order #{order.orderNumber}
                </DialogTitle>
                <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                  <Calendar className="h-3 w-3" />
                  <span>{formatDateTime(order.dateCreated)}</span>
                </div>
              </div>
            </div>
            <div>
              <Select
                value={order.status}
                disabled={Boolean(order.deletedAt)}
                onValueChange={(v) => handleStatusChange(v as OrderStatus)}
              >
                <SelectTrigger className="w-[150px] h-8 bg-white text-xs font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="processing">Order Placed</SelectItem>
                  <SelectItem value="in-processing">Processing</SelectItem>
                  <SelectItem value="dispatch">Dispatched</SelectItem>
                  <SelectItem value="out-for-delivery">Out for Delivery</SelectItem>
                  <SelectItem value="completed">Delivered</SelectItem>
                  <SelectItem value="on-hold">On-Hold</SelectItem>
                  <SelectItem value="pending">Pending Payment</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                  <SelectItem value="refunded">Refunded</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </DialogHeader>

        {/* Billing Details & Shipping Details Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-1 min-w-0">
          <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-100 space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
              <User className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              <span>Billing Details</span>
            </div>
            <p className="text-sm font-semibold text-slate-900 truncate">{order.customerName || 'Guest'}</p>
            <p className="text-xs text-slate-600 break-all">{order.customerEmail || 'No email provided'}</p>
            {order.billing?.phone && (
              <p className="text-xs text-slate-500">{order.billing.phone}</p>
            )}
          </div>

          <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-100 space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
              <MapPin className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              <span>Shipping Details</span>
            </div>
            <p className="text-sm font-semibold text-slate-900 truncate">{shipName}</p>
            <p className="text-xs text-slate-600 line-clamp-2">{shipAddress || 'No address provided'}</p>
          </div>
        </div>

        {/* Ordered Items */}
        <div className="space-y-2 min-w-0">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Ordered Items ({order.items.length})
          </h4>
          <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 min-w-0">
            {order.items.map((item, idx) => {
              const img = getProductImage(item);
              const price = item.price || (item.quantity > 0 ? item.total / item.quantity : 0);
              const total = item.total || price * item.quantity;
              return (
                <div key={idx} className="p-2.5 flex items-center justify-between gap-3 bg-white hover:bg-slate-50/50 min-w-0">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      onClick={() => {
                        if (img) setPreviewImage({ src: img, alt: item.name });
                      }}
                      className={`h-10 w-10 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center ${
                        img ? 'cursor-zoom-in hover:opacity-90 transition-opacity' : ''
                      }`}
                    >
                      {img ? (
                        <img src={img} alt={item.name} className="h-full w-full object-cover" />
                      ) : (
                        <Package className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900 truncate">{item.name}</p>
                      <p className="text-[11px] text-slate-500">
                        Qty: <strong className="text-slate-800">{item.quantity}</strong> × {formatCurrency(price, order.currency)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-bold text-slate-900">
                      {formatCurrency(total, order.currency)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Payment & Totals */}
        <div className="bg-slate-50/70 p-3.5 rounded-xl border border-slate-100 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Subtotal</span>
            <span>{formatCurrency(subtotal, order.currency)}</span>
          </div>
          {order.shippingTotal > 0 && (
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>Shipping</span>
              <span>{formatCurrency(order.shippingTotal, order.currency)}</span>
            </div>
          )}
          {order.discountTotal > 0 && (
            <div className="flex items-center justify-between text-xs text-emerald-600">
              <span>Discount</span>
              <span>-{formatCurrency(order.discountTotal, order.currency)}</span>
            </div>
          )}
          {order.taxTotal > 0 && (
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>Tax</span>
              <span>{formatCurrency(order.taxTotal, order.currency)}</span>
            </div>
          )}
          <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <CreditCard className="h-3.5 w-3.5 text-slate-500" />
              <span className="capitalize">{order.paymentMethodTitle || order.paymentMethod || 'PhonePe'}</span>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-500 mr-2">Total</span>
              <span className="text-base font-bold text-slate-900">
                {formatCurrency(order.total, order.currency)}
              </span>
            </div>
          </div>
        </div>

        {(order.courierName || order.trackingNumber) && (
          <div className="bg-indigo-50/50 p-3.5 rounded-xl border border-indigo-100 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-950">
              <Truck className="h-3.5 w-3.5 text-indigo-600" />
              <span>Dispatch & Tracking</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {order.courierName && (
                <div>
                  <span className="text-slate-500">Courier: </span>
                  <span className="font-semibold text-slate-900">{order.courierName}</span>
                </div>
              )}
              {order.trackingNumber && (
                <div>
                  <span className="text-slate-500">Tracking: </span>
                  <span className="font-mono font-semibold text-slate-900">{order.trackingNumber}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                if (!isGenerated) {
                  generateInvoice(order.id);
                }
                if (onViewInvoice) {
                  onOpenChange(false);
                  onViewInvoice(order);
                } else {
                  setCustomerInvoiceOpen(true);
                }
              }}
              className="gap-1.5 text-xs text-slate-700 bg-white"
            >
              <FileText className="h-3.5 w-3.5 text-red-600" />
              <span>Customer Invoice</span>
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs"
            >
              Close
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={Boolean(order.deletedAt)}
              onClick={() => {
                onOpenChange(false);
                navigate(`/orders/${order.id}`);
              }}
              className="gap-1.5 text-xs bg-red-600 hover:bg-red-700 text-white disabled:opacity-40"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>View More</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    <InvoiceModal
      order={order}
      open={customerInvoiceOpen}
      onOpenChange={setCustomerInvoiceOpen}
      variant="customer"
    />

    <DispatchModal
      open={dispatchModalOpen}
      onOpenChange={setDispatchModalOpen}
      orderNumber={order.orderNumber}
      initialCourierName={order.courierName}
      initialTrackingNumber={order.trackingNumber}
      onConfirm={handleConfirmDispatch}
    />

    <WhatsAppConfirmModal
      open={waModalOpen}
      onOpenChange={setWaModalOpen}
      order={order}
      nextStatus={pendingWaStatus}
      onConfirm={handleConfirmWhatsApp}
    />

    <ImagePreviewModal
      open={Boolean(previewImage)}
      onOpenChange={(isOpen) => {
        if (!isOpen) setPreviewImage(null);
      }}
      images={previewImage ? [previewImage] : []}
    />
    </>
  );
}

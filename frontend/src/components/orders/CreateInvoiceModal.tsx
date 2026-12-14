import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Loader2,
  Plus,
  Receipt,
  Search,
  Trash2,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useOrderStore, useProductStore } from '@/store';
import { gstApi, mapBackendOrder } from '@/services/api';
import { Order, Product } from '@/types';
import { formatCurrency } from '@/utils/formatters';
import { getErrorMessage } from '@/utils/errors';
import { toast } from 'sonner';

interface LineItemDraft {
  productId?: string;
  productWooId?: number;
  name: string;
  sku: string;
  quantity: string;
  price: string;
}

interface ItemFieldError {
  name?: string;
  quantity?: string;
  price?: string;
}

interface FormErrors {
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  items?: Record<number, ItemFieldError>;
}

interface CreateInvoiceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (order: Order) => void;
}

function getTodayInput(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function resolveProductPrice(p: Product): number {
  const sale = Number(p.salePrice);
  if (Number.isFinite(sale) && sale > 0) return sale;
  const price = Number(p.price);
  if (Number.isFinite(price) && price > 0) return price;
  const regular = Number(p.regularPrice);
  if (Number.isFinite(regular) && regular > 0) return regular;
  return 0;
}

interface ProductSearchSelectProps {
  products: Product[];
  selectedProductId?: string;
  portalHostRef: React.RefObject<HTMLDivElement | null>;
  onSelect: (product: Product | null) => void;
}

function ProductSearchSelect({
  products,
  selectedProductId,
  portalHostRef,
  onSelect,
}: ProductSearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [coords, setCoords] = useState<{ top: number; left: number; width: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const updatePosition = () => {
    const btn = buttonRef.current;
    const host = portalHostRef.current;
    if (!btn || !host) return;
    const btnRect = btn.getBoundingClientRect();
    const hostRect = host.getBoundingClientRect();
    const menuHeight = 250;
    const spaceBelow = hostRect.bottom - btnRect.bottom;
    const showAbove = spaceBelow < menuHeight && btnRect.top - hostRect.top > menuHeight;
    setCoords({
      top: showAbove
        ? btnRect.top - hostRect.top - menuHeight - 4
        : btnRect.bottom - hostRect.top + 4,
      left: Math.max(8, btnRect.left - hostRect.left),
      width: Math.max(btnRect.width, 280),
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        buttonRef.current &&
        !buttonRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onReposition = () => updatePosition();
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [open]);

  const selectedProduct = useMemo(
    () => products.find((p) => String(p.id) === String(selectedProductId)),
    [products, selectedProductId]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products.slice(0, 60);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [products, query]);

  const menuNode =
    open && coords && portalHostRef.current
      ? createPortal(
          <div
            ref={menuRef}
            style={{
              position: 'absolute',
              top: coords.top,
              left: coords.left,
              width: coords.width,
            }}
            className="z-[100] rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden"
          >
            <div className="p-2 border-b border-slate-100 bg-slate-50/70">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search product or SKU..."
                  className="h-8 pl-8 text-xs bg-white"
                />
              </div>
            </div>

            <div className="max-h-48 overflow-y-auto divide-y divide-slate-50">
              <button
                type="button"
                onClick={() => {
                  onSelect(null);
                  setOpen(false);
                  setQuery('');
                }}
                className="w-full px-3 py-2 text-left text-xs text-slate-600 hover:bg-slate-50 flex items-center justify-between"
              >
                <span>Custom item (manual entry)</span>
                {!selectedProduct && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
              </button>

              {filtered.length === 0 ? (
                <div className="px-3 py-4 text-center text-[11px] text-slate-400">
                  No matching products
                </div>
              ) : (
                filtered.map((p) => {
                  const isSelected = String(p.id) === String(selectedProductId);
                  const price = resolveProductPrice(p);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        onSelect(p);
                        setOpen(false);
                        setQuery('');
                      }}
                      className={`w-full px-3 py-2 text-left text-xs hover:bg-slate-50 flex items-center justify-between gap-2 ${
                        isSelected ? 'bg-red-50/60 text-primary font-medium' : 'text-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate">{p.name}</div>
                        {p.sku && (
                          <div className="text-[10px] text-slate-400 font-mono truncate">
                            SKU: {p.sku}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
                          {formatCurrency(price)}
                        </span>
                        {isSelected && <Check className="h-3.5 w-3.5 text-primary" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          portalHostRef.current
        )
      : null;

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full h-9 px-3 rounded-md border border-input bg-white text-left text-xs flex items-center justify-between gap-2 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1"
      >
        <span className={`truncate ${selectedProduct ? 'text-slate-900 font-medium' : 'text-slate-400'}`}>
          {selectedProduct ? selectedProduct.name : 'Search or select product...'}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
      </button>
      {menuNode}
    </div>
  );
}

const NO_SPINNER_CLASS =
  '[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none';

function sanitizeNonNegativeInt(val: string): string {
  return val.replace(/[^\d]/g, '');
}

function sanitizeNonNegativeDecimal(val: string): string {
  const cleaned = val.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length <= 1) return cleaned;
  return `${parts[0]}.${parts.slice(1).join('')}`;
}

function blockNegativeKeys(e: React.KeyboardEvent<HTMLInputElement>) {
  if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E') {
    e.preventDefault();
  }
}

export function CreateInvoiceModal({
  open,
  onOpenChange,
  onCreated,
}: CreateInvoiceModalProps) {
  const products = useProductStore((s) => s.products);
  const dialogHostRef = useRef<HTMLDivElement | null>(null);
  const itemsListRef = useRef<HTMLDivElement | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [billingCity, setBillingCity] = useState('');
  const [billingState, setBillingState] = useState('');
  const [billingPostcode, setBillingPostcode] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(getTodayInput());
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [paymentStatus, setPaymentStatus] = useState<'paid' | 'unpaid'>('paid');
  const [shippingTotal, setShippingTotal] = useState('0');
  const [discountTotal, setDiscountTotal] = useState('0');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<LineItemDraft[]>([
    { name: '', sku: '', quantity: '1', price: '' },
  ]);
  const [errors, setErrors] = useState<FormErrors>({});

  const totals = useMemo(() => {
    const subtotal = items.reduce((sum, item) => {
      const qty = Math.max(0, parseInt(item.quantity, 10) || 0);
      const price = Math.max(0, parseFloat(item.price) || 0);
      return sum + qty * price;
    }, 0);
    const shipping = Math.max(0, parseFloat(shippingTotal) || 0);
    const discount = Math.max(0, parseFloat(discountTotal) || 0);
    const grandTotal = Math.max(0, subtotal + shipping - discount);
    return { subtotal, shipping, discount, grandTotal };
  }, [items, shippingTotal, discountTotal]);

  const resetForm = () => {
    setCustomerName('');
    setCustomerPhone('');
    setCustomerEmail('');
    setBillingAddress('');
    setBillingCity('');
    setBillingState('');
    setBillingPostcode('');
    setInvoiceDate(getTodayInput());
    setPaymentMethod('Cash');
    setPaymentStatus('paid');
    setShippingTotal('0');
    setDiscountTotal('0');
    setNotes('');
    setItems([{ name: '', sku: '', quantity: '1', price: '' }]);
    setErrors({});
  };

  const handleProductPick = (index: number, product: Product | null) => {
    if (!product) {
      setItems((prev) =>
        prev.map((it, i) =>
          i === index ? { ...it, productId: undefined, productWooId: undefined } : it
        )
      );
      return;
    }

    const resolvedPrice = resolveProductPrice(product);
    setItems((prev) =>
      prev.map((it, i) =>
        i === index
          ? {
              ...it,
              productId: String(product.id),
              productWooId: product.wooId || undefined,
              name: product.name,
              sku: product.sku || '',
              price: String(resolvedPrice),
            }
          : it
      )
    );
    setErrors((prev) => {
      if (!prev.items?.[index]) return prev;
      const nextItems = { ...prev.items };
      delete nextItems[index];
      return { ...prev, items: nextItems };
    });
  };

  const updateItem = (index: number, patch: Partial<LineItemDraft>) => {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
    setErrors((prev) => {
      if (!prev.items?.[index]) return prev;
      const nextRow = { ...prev.items[index] };
      if (patch.name !== undefined) delete nextRow.name;
      if (patch.quantity !== undefined) delete nextRow.quantity;
      if (patch.price !== undefined) delete nextRow.price;
      const nextItems = { ...prev.items, [index]: nextRow };
      if (Object.keys(nextRow).length === 0) delete nextItems[index];
      return { ...prev, items: nextItems };
    });
  };

  const addItemRow = () => {
    setItems((prev) => [{ name: '', sku: '', quantity: '1', price: '' }, ...prev]);
    setErrors((prev) => {
      if (!prev.items) return prev;
      const shifted: Record<number, ItemFieldError> = {};
      for (const [k, v] of Object.entries(prev.items)) {
        shifted[Number(k) + 1] = v;
      }
      return { ...prev, items: shifted };
    });
    itemsListRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const removeItemRow = (index: number) => {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
    setErrors((prev) => {
      if (!prev.items) return prev;
      return { ...prev, items: undefined };
    });
  };

  const validate = (): boolean => {
    const nextErrors: FormErrors = {};

    if (!customerName.trim()) {
      nextErrors.customerName = 'Customer name is required.';
    }

    if (customerEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      nextErrors.customerEmail = 'Enter a valid email address.';
    }

    if (customerPhone.trim() && customerPhone.replace(/\D/g, '').length < 7) {
      nextErrors.customerPhone = 'Enter a valid phone number.';
    }

    const itemErrors: Record<number, ItemFieldError> = {};
    items.forEach((it, idx) => {
      const rowErr: ItemFieldError = {};
      if (!it.name.trim()) {
        rowErr.name = 'Item name is required.';
      }
      const qty = parseInt(it.quantity, 10);
      if (!Number.isFinite(qty) || qty < 1) {
        rowErr.quantity = 'Min 1';
      }
      const price = parseFloat(it.price);
      if (it.price.trim() === '' || !Number.isFinite(price) || price < 0) {
        rowErr.price = 'Enter valid price';
      }
      if (Object.keys(rowErr).length > 0) {
        itemErrors[idx] = rowErr;
      }
    });

    if (Object.keys(itemErrors).length > 0) {
      nextErrors.items = itemErrors;
    }

    setErrors(nextErrors);
    return !nextErrors.customerName && !nextErrors.customerEmail && !nextErrors.customerPhone && !nextErrors.items;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const validItems = items.map((it) => ({
      product_woo_id: it.productWooId,
      name: it.name.trim(),
      sku: it.sku.trim() || undefined,
      quantity: Math.max(1, parseInt(it.quantity, 10) || 1),
      price: Math.max(0, parseFloat(it.price) || 0),
    }));

    setSubmitting(true);
    try {
      const backendOrder = await gstApi.createManual({
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim() || undefined,
        customer_email: customerEmail.trim() || undefined,
        billing_address: billingAddress.trim() || undefined,
        billing_city: billingCity.trim() || undefined,
        billing_state: billingState.trim() || undefined,
        billing_postcode: billingPostcode.trim() || undefined,
        payment_method: paymentMethod,
        payment_status: paymentStatus,
        invoice_date: invoiceDate || undefined,
        shipping_total: totals.shipping,
        discount_total: totals.discount,
        notes: notes.trim() || undefined,
        items: validItems,
      });

      const mapped = mapBackendOrder(backendOrder);
      useOrderStore.setState((s) => ({
        orders: [mapped, ...s.orders.filter((o) => String(o.id) !== String(mapped.id))],
      }));

      toast.success(`Invoice ${mapped.invoiceNumber || `#${mapped.orderNumber}`} created!`);
      resetForm();
      onOpenChange(false);
      onCreated?.(mapped);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create invoice'));
    } finally {
      setSubmitting(false);
    }
  };

  const renderError = (msg?: string) =>
    msg ? (
      <p className="text-[11px] text-red-600 font-medium flex items-center gap-1 mt-1">
        <AlertCircle className="h-3 w-3 shrink-0" />
        <span>{msg}</span>
      </p>
    ) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        ref={dialogHostRef}
        className="w-[95vw] sm:max-w-[860px] max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden"
      >
        <DialogHeader className="px-4 sm:px-6 py-4 border-b border-slate-100 shrink-0">
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Receipt className="h-4 w-4 text-primary" />
            <span>Create Manual Invoice</span>
          </DialogTitle>
        </DialogHeader>

        <form noValidate onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5 text-xs">
            {/* Customer Details */}
            <div className="space-y-3">
              <h3 className="font-semibold text-slate-800 text-[11px] uppercase tracking-wider">
                Customer Details
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-medium text-slate-700 block">
                    Customer Name <span className="text-red-500">*</span>
                  </label>
                  <Input
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (errors.customerName) {
                        setErrors((p) => ({ ...p, customerName: undefined }));
                      }
                    }}
                    placeholder="Customer name"
                    className={`h-9 text-xs ${errors.customerName ? 'border-red-500 focus-visible:ring-red-500' : ''}`}
                  />
                  {renderError(errors.customerName)}
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-slate-700 block">Phone</label>
                  <Input
                    value={customerPhone}
                    onChange={(e) => {
                      setCustomerPhone(e.target.value);
                      if (errors.customerPhone) {
                        setErrors((p) => ({ ...p, customerPhone: undefined }));
                      }
                    }}
                    placeholder="Phone number"
                    className={`h-9 text-xs ${errors.customerPhone ? 'border-red-500 focus-visible:ring-red-500' : ''}`}
                  />
                  {renderError(errors.customerPhone)}
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-slate-700 block">Email</label>
                  <Input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => {
                      setCustomerEmail(e.target.value);
                      if (errors.customerEmail) {
                        setErrors((p) => ({ ...p, customerEmail: undefined }));
                      }
                    }}
                    placeholder="Email address"
                    className={`h-9 text-xs ${errors.customerEmail ? 'border-red-500 focus-visible:ring-red-500' : ''}`}
                  />
                  {renderError(errors.customerEmail)}
                </div>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="font-medium text-slate-700 block">Address</label>
                  <Input
                    value={billingAddress}
                    onChange={(e) => setBillingAddress(e.target.value)}
                    placeholder="Street / Door No."
                    className="h-9 text-xs"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700 block">City</label>
                    <Input
                      value={billingCity}
                      onChange={(e) => setBillingCity(e.target.value)}
                      placeholder="City"
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700 block">State</label>
                    <Input
                      value={billingState}
                      onChange={(e) => setBillingState(e.target.value)}
                      placeholder="State"
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700 block">Pincode</label>
                    <Input
                      value={billingPostcode}
                      onChange={(e) => setBillingPostcode(e.target.value)}
                      placeholder="Pincode"
                      className="h-9 text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-slate-800 text-[11px] uppercase tracking-wider">
                  Items ({items.length})
                </h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addItemRow}
                  className="h-7 px-2.5 text-xs gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Item
                </Button>
              </div>

              <div ref={itemsListRef} className="max-h-[240px] overflow-y-auto pr-1 space-y-2.5">
                {items.map((item, idx) => {
                  const rowErr = errors.items?.[idx];
                  return (
                    <div
                      key={idx}
                      className="p-3 rounded-lg border border-slate-200 bg-slate-50/70"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-start">
                        <div className="sm:col-span-4 space-y-1">
                          <label className="text-[11px] font-medium text-slate-600 block">
                            Select Product
                          </label>
                          <ProductSearchSelect
                            products={products}
                            selectedProductId={item.productId}
                            portalHostRef={dialogHostRef}
                            onSelect={(p) => handleProductPick(idx, p)}
                          />
                        </div>

                        <div className="sm:col-span-3 space-y-1">
                          <label className="text-[11px] font-medium text-slate-600 block">
                            Item Name <span className="text-red-500">*</span>
                          </label>
                          <Input
                            value={item.name}
                            onChange={(e) => updateItem(idx, { name: e.target.value })}
                            placeholder="Item name"
                            className={`h-9 text-xs bg-white ${
                              rowErr?.name ? 'border-red-500 focus-visible:ring-red-500' : ''
                            }`}
                          />
                          {renderError(rowErr?.name)}
                        </div>

                        <div className="grid grid-cols-12 sm:contents gap-2">
                          <div className="col-span-4 sm:col-span-2 space-y-1">
                            <label className="text-[11px] font-medium text-slate-600 block">
                              Qty
                            </label>
                            <Input
                              type="text"
                              inputMode="numeric"
                              value={item.quantity}
                              onKeyDown={blockNegativeKeys}
                              onChange={(e) =>
                                updateItem(idx, { quantity: sanitizeNonNegativeInt(e.target.value) })
                              }
                              placeholder="1"
                              className={`h-9 text-xs bg-white text-center ${NO_SPINNER_CLASS} ${
                                rowErr?.quantity ? 'border-red-500 focus-visible:ring-red-500' : ''
                              }`}
                            />
                            {renderError(rowErr?.quantity)}
                          </div>

                          <div className="col-span-6 sm:col-span-2 space-y-1">
                            <label className="text-[11px] font-medium text-slate-600 block">
                              Price (₹) <span className="text-red-500">*</span>
                            </label>
                            <Input
                              type="text"
                              inputMode="decimal"
                              value={item.price}
                              onKeyDown={blockNegativeKeys}
                              onChange={(e) =>
                                updateItem(idx, {
                                  price: sanitizeNonNegativeDecimal(e.target.value),
                                })
                              }
                              placeholder="0.00"
                              className={`h-9 text-xs bg-white ${NO_SPINNER_CLASS} ${
                                rowErr?.price ? 'border-red-500 focus-visible:ring-red-500' : ''
                              }`}
                            />
                            {renderError(rowErr?.price)}
                          </div>

                          <div className="col-span-2 sm:col-span-1 flex items-end justify-end sm:pt-5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={items.length <= 1}
                              onClick={() => removeItemRow(idx)}
                              className="h-9 w-9 text-slate-400 hover:text-red-600"
                              aria-label="Remove item"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Payment & Charges (2 Rows) */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-medium text-slate-700 block">Invoice Date</label>
                  <Input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-slate-700 block">Payment Method</label>
                  <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Cash">Cash</SelectItem>
                      <SelectItem value="UPI">UPI</SelectItem>
                      <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                      <SelectItem value="Card">Card</SelectItem>
                      <SelectItem value="Online">Online</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-slate-700 block">Payment Status</label>
                  <Select
                    value={paymentStatus}
                    onValueChange={(v) => setPaymentStatus(v as 'paid' | 'unpaid')}
                  >
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="paid">Paid</SelectItem>
                      <SelectItem value="unpaid">Unpaid</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-medium text-slate-700 block">Shipping (₹)</label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={shippingTotal}
                    onKeyDown={blockNegativeKeys}
                    onChange={(e) => setShippingTotal(sanitizeNonNegativeDecimal(e.target.value))}
                    placeholder="0.00"
                    className={`h-9 text-xs ${NO_SPINNER_CLASS}`}
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-slate-700 block">Discount (₹)</label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={discountTotal}
                    onKeyDown={blockNegativeKeys}
                    onChange={(e) => setDiscountTotal(sanitizeNonNegativeDecimal(e.target.value))}
                    placeholder="0.00"
                    className={`h-9 text-xs ${NO_SPINNER_CLASS}`}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-medium text-slate-700 block">Notes</label>
              <Textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Order or invoice note..."
                className="text-xs resize-none"
              />
            </div>
          </div>

          <DialogFooter className="px-4 sm:px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                Subtotal:{' '}
                <strong className="text-slate-900">{formatCurrency(totals.subtotal)}</strong>
              </span>
              {totals.shipping > 0 && (
                <span>
                  Shipping:{' '}
                  <strong className="text-slate-900">{formatCurrency(totals.shipping)}</strong>
                </span>
              )}
              {totals.discount > 0 && (
                <span>
                  Discount:{' '}
                  <strong className="text-red-600">-{formatCurrency(totals.discount)}</strong>
                </span>
              )}
              <span className="text-sm font-bold text-slate-900">
                Total: {formatCurrency(totals.grandTotal)}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                ) : (
                  <Plus className="h-4 w-4 mr-1.5" />
                )}
                Create Invoice
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

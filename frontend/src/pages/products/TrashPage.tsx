import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Eye, Package, RefreshCw, RotateCcw, ShoppingCart, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MobileList, MobileRow, TableOnly } from '@/components/ui/mobile-list';
import { EmptyState } from '@/components/ui/empty-state';
import { PageLoading } from '@/components/ui/page-loading';
import { ProductStatusBadge } from '@/components/products/ProductStatusBadge';
import { OrderDetailModal } from '@/components/orders/OrderDetailModal';
import { productsApi, type BackendTrashedProduct } from '@/services/api/endpoints';
import { useOrderStore, useProductStore } from '@/store';
import { Order } from '@/types';
import { formatCurrency, formatDateTime, formatMoney } from '@/utils/formatters';
import { getErrorMessage } from '@/utils/errors';
import { toast } from 'sonner';

type Status = 'publish' | 'draft' | 'pending' | 'private';

const price = (p: BackendTrashedProduct) => {
  const value = p.price ?? p.regular_price;
  return value === null ? '—' : formatMoney(Number(value));
};

/** Products moved to the WooCommerce trash & soft-deleted orders. */
export function TrashPage() {
  const fetchProducts = useProductStore((s) => s.fetchProducts);
  const { orders, fetchOrders, restoreOrder } = useOrderStore();
  const [activeTab, setActiveTab] = useState<'products' | 'orders'>('products');
  const [items, setItems] = useState<BackendTrashedProduct[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [target, setTarget] = useState<BackendTrashedProduct | null>(null);
  const [chosen, setChosen] = useState<Status | ''>('');
  const [restoring, setRestoring] = useState(false);

  const [viewOrder, setViewOrder] = useState<Order | null>(null);
  const [restoringOrderId, setRestoringOrderId] = useState<string | null>(null);

  const trashedOrders = useMemo(
    () => orders.filter((o) => Boolean(o.deletedAt)),
    [orders]
  );

  const load = useCallback(async () => {
    try {
      const [res] = await Promise.all([
        productsApi.trash(),
        fetchOrders({ silent: true }),
      ]);
      setItems(res.data);
      setLoadFailed(false);
    } catch (err) {
      console.warn('Failed to load the trash:', err);
      setLoadFailed(true);
    } finally {
      setLoaded(true);
    }
  }, [fetchOrders]);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const openRestore = (p: BackendTrashedProduct) => {
    setTarget(p);
    setChosen('');
  };

  const confirmRestore = async () => {
    if (!target) return;
    const status = target.previous_status ?? (chosen || undefined);
    if (!status) return;
    setRestoring(true);
    try {
      await productsApi.restore(target.woo_id, target.previous_status ? undefined : status);
      toast.success(`Product "${target.name}" restored.`);
      setItems((prev) => prev.filter((i) => i.woo_id !== target.woo_id));
      setTarget(null);
      fetchProducts({ silent: true });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRestoring(false);
    }
  };

  const handleRestoreOrder = async (order: Order) => {
    setRestoringOrderId(order.id);
    try {
      await restoreOrder(order.id);
      toast.success(`Order #${order.orderNumber} restored.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRestoringOrderId(null);
    }
  };

  return (
    <div className="space-y-6 w-full">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <Button variant="outline" size="icon" asChild className="h-9 w-9 bg-white shrink-0">
            <Link to="/products" aria-label="Back to products">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-slate-900 truncate">Trash</h1>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={refresh} disabled={refreshing} className="gap-1.5 bg-white shrink-0 h-9 px-3">
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'products' | 'orders')} className="space-y-4">
        <TabsList className="bg-slate-100 p-1">
          <TabsTrigger value="products" className="gap-1.5 text-xs">
            <Package className="h-3.5 w-3.5" />
            <span>Products ({items.length})</span>
          </TabsTrigger>
          <TabsTrigger value="orders" className="gap-1.5 text-xs">
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>Orders ({trashedOrders.length})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="products" className="mt-0">
          {!loaded ? (
            <PageLoading />
          ) : items.length === 0 ? (
            <EmptyState
              icon={Trash2}
              title={loadFailed ? 'The trash could not be loaded' : 'No trashed products'}
              description={
                loadFailed
                  ? 'Try again in a moment.'
                  : 'Products you move to the trash show up here until they are restored or removed in WooCommerce.'
              }
              actionLabel={loadFailed ? 'Try again' : undefined}
              onAction={loadFailed ? refresh : undefined}
            />
          ) : (
            <Card>
              <CardContent className="p-0">
                <MobileList>
                  {items.map((p) => (
                    <MobileRow key={p.woo_id}>
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 rounded-lg bg-slate-100 overflow-hidden border border-slate-200 shrink-0 flex items-center justify-center">
                          {p.image_url ? (
                            <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" />
                          ) : (
                            <Package className="h-5 w-5 text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-slate-900 line-clamp-2">{p.name}</div>
                          {p.sku && <div className="text-xs text-slate-400 truncate">SKU {p.sku}</div>}
                        </div>
                        <span className="font-semibold text-slate-900 text-sm shrink-0">{price(p)}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {p.previous_status ? (
                          <ProductStatusBadge status={p.previous_status} />
                        ) : (
                          <Badge variant="outline" className="whitespace-nowrap">Status unknown</Badge>
                        )}
                        {p.trashed_at && <span className="text-xs text-slate-400">{formatDateTime(p.trashed_at)}</span>}
                        <Button size="sm" variant="outline" onClick={() => openRestore(p)} className="ml-auto gap-1.5 bg-white">
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Restore</span>
                        </Button>
                      </div>
                    </MobileRow>
                  ))}
                </MobileList>

                <TableOnly>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead className="hidden lg:table-cell">Categories</TableHead>
                        <TableHead>Price</TableHead>
                        <TableHead>Status before trash</TableHead>
                        <TableHead className="hidden lg:table-cell">Trashed</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((p) => (
                        <TableRow key={p.woo_id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="h-10 w-10 rounded-lg bg-slate-100 overflow-hidden border border-slate-200 shrink-0 flex items-center justify-center">
                                {p.image_url ? (
                                  <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" />
                                ) : (
                                  <Package className="h-4 w-4 text-slate-400" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="font-medium text-slate-900 truncate max-w-xs">{p.name}</div>
                                {p.sku && <div className="text-xs font-mono text-slate-400">{p.sku}</div>}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="hidden lg:table-cell text-xs text-slate-600">{p.categories.join(', ')}</TableCell>
                          <TableCell className="font-medium text-slate-900">{price(p)}</TableCell>
                          <TableCell>
                            {p.previous_status ? (
                              <ProductStatusBadge status={p.previous_status} />
                            ) : (
                              <Badge variant="outline" className="whitespace-nowrap">Unknown</Badge>
                            )}
                          </TableCell>
                          <TableCell className="hidden lg:table-cell text-xs text-slate-500">
                            {p.trashed_at ? formatDateTime(p.trashed_at) : ''}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button size="sm" variant="outline" onClick={() => openRestore(p)} className="gap-1.5 bg-white">
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Restore</span>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableOnly>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="orders" className="mt-0">
          {trashedOrders.length === 0 ? (
            <EmptyState
              icon={Trash2}
              title="No deleted orders"
              description="Orders you delete will appear here so you can view or restore them."
            />
          ) : (
            <Card>
              <CardContent className="p-0">
                <MobileList>
                  {trashedOrders.map((order) => (
                    <MobileRow key={order.id}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 text-sm truncate">
                            {order.customerName || 'Guest'}
                          </div>
                          <div className="text-xs text-slate-500 font-mono">
                            #{order.orderNumber}
                            {order.invoiceNumber ? ` • ${order.invoiceNumber}` : ''}
                          </div>
                        </div>
                        <span className="font-bold text-slate-900 text-sm shrink-0">
                          {formatCurrency(order.total, order.currency)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-slate-400">
                          Deleted: {order.deletedAt ? formatDateTime(order.deletedAt) : '—'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Button size="sm" variant="outline" onClick={() => setViewOrder(order)} className="gap-1 bg-white">
                            <Eye className="h-3.5 w-3.5" />
                            <span>View</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={restoringOrderId === order.id}
                            onClick={() => handleRestoreOrder(order)}
                            className="gap-1 bg-white"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>{restoringOrderId === order.id ? 'Restoring...' : 'Restore'}</span>
                          </Button>
                        </div>
                      </div>
                    </MobileRow>
                  ))}
                </MobileList>

                <TableOnly>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Customer</TableHead>
                        <TableHead>Order #</TableHead>
                        <TableHead>Order Date</TableHead>
                        <TableHead>Deleted At</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {trashedOrders.map((order) => (
                        <TableRow key={order.id}>
                          <TableCell>
                            <div className="font-medium text-slate-900 text-xs">{order.customerName || 'Guest'}</div>
                            <div className="text-[11px] text-slate-400">{order.customerEmail}</div>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-slate-700">
                            #{order.orderNumber}
                            {order.invoiceNumber && (
                              <span className="ml-1.5 text-[11px] text-slate-500">({order.invoiceNumber})</span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-slate-500">
                            {formatDateTime(order.dateCreated)}
                          </TableCell>
                          <TableCell className="text-xs text-slate-500">
                            {order.deletedAt ? formatDateTime(order.deletedAt) : '—'}
                          </TableCell>
                          <TableCell className="text-right font-bold text-slate-900">
                            {formatCurrency(order.total, order.currency)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setViewOrder(order)}
                                className="gap-1 bg-white"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>View</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={restoringOrderId === order.id}
                                onClick={() => handleRestoreOrder(order)}
                                className="gap-1 bg-white"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>{restoringOrderId === order.id ? 'Restoring...' : 'Restore'}</span>
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableOnly>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={target !== null} onOpenChange={(open) => !open && setTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restore product</DialogTitle>
            <DialogDescription>
              {target?.previous_status
                ? `"${target.name}" will be restored exactly as it was: its status goes back to what it was before it was trashed.`
                : `"${target?.name}" was moved to the trash outside this app, so its earlier status is not known. Choose the status to restore it with.`}
            </DialogDescription>
          </DialogHeader>

          {target && !target.previous_status && (
            <Select value={chosen} onValueChange={(v) => setChosen(v as Status)}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="publish">Published</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="pending">Pending Review</SelectItem>
                <SelectItem value="private">Private</SelectItem>
              </SelectContent>
            </Select>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setTarget(null)} disabled={restoring}>
              Cancel
            </Button>
            <Button
              onClick={confirmRestore}
              disabled={restoring || (!target?.previous_status && !chosen)}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {restoring ? 'Restoring...' : 'Restore'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <OrderDetailModal
        order={viewOrder}
        open={!!viewOrder}
        onOpenChange={(open) => !open && setViewOrder(null)}
      />
    </div>
  );
}

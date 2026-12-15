import React, { useMemo, useState } from 'react';
import { ExternalLink, Search, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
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
import { useOrderStore } from '@/store';
import { Order, Transaction } from '@/types';
import { OrderDetailModal } from '@/components/orders/OrderDetailModal';
import { Pagination } from '@/components/ui/pagination';
import { formatCurrency, formatDateTime } from '@/utils/formatters';

const PAGE_SIZE = 15;

type StatusFilter = 'all' | 'completed' | 'pending' | 'failed' | 'refunded';

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'completed', label: 'Paid' },
  { value: 'pending', label: 'Unpaid' },
  { value: 'failed', label: 'Failed' },
  { value: 'refunded', label: 'Refunded' },
];

export function PaymentsPage() {
  const orders = useOrderStore((s) => s.orders);

  // The ledger is built from the real orders the store reported.
  const transactions = useMemo<Transaction[]>(
    () =>
      orders
        .filter((o) => !o.deletedAt)
        .map((o) => ({
        id: `tx-${o.id}`,
        orderId: o.id,
        orderNumber: o.orderNumber,
        customerName: o.customerName,
        amount: o.total,
        currency: o.currency,
        // Only what WooCommerce recorded: a payment date means paid. (An order being "processing" does not,
        // e.g. cash on delivery.)
        status:
          o.status === 'refunded'
            ? 'refunded'
            : o.status === 'failed' || o.status === 'cancelled'
            ? 'failed'
            : o.datePaid
            ? 'completed'
            : 'pending',
        paymentMethod: o.paymentMethodTitle || o.paymentMethod,
        date: o.dateCreated,
        transactionReference: o.transactionId,
      })),
    [orders]
  );

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [viewOrder, setViewOrder] = useState<Order | null>(null);

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: transactions.length,
      completed: 0,
      pending: 0,
      failed: 0,
      refunded: 0,
    };
    for (const tx of transactions) {
      if (tx.status in counts) {
        counts[tx.status as Exclude<StatusFilter, 'all'>] += 1;
      }
    }
    return counts;
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
      if (!q) return true;
      return (
        tx.orderNumber.toLowerCase().includes(q) ||
        tx.customerName.toLowerCase().includes(q) ||
        (tx.transactionReference || '').toLowerCase().includes(q) ||
        (tx.paymentMethod || '').toLowerCase().includes(q)
      );
    });
  }, [transactions, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTransactions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredTransactions.slice(start, start + PAGE_SIZE);
  }, [filteredTransactions, safePage]);

  const getStatusBadge = (status: Transaction['status']) => {
    switch (status) {
      case 'completed':
        return <Badge variant="success">Paid</Badge>;
      case 'pending':
        return <Badge variant="secondary">Unpaid</Badge>;
      case 'refunded':
        return <Badge variant="purple">Refunded</Badge>;
      case 'failed':
        return <Badge variant="destructive">Failed</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6 w-full pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Transactions
          </h1>
        </div>
      </div>

      {/* Transactions Card */}
      <Card>
        <CardHeader className="pb-3 border-b border-slate-100 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <CardTitle className="text-base font-semibold">
              Transactions ({filteredTransactions.length})
            </CardTitle>

            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search order #, customer, ref..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-9 pr-8 h-9 text-xs sm:text-sm bg-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCurrentPage(1);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Status Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((filter) => {
              const active = statusFilter === filter.value;
              return (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => {
                    setStatusFilter(filter.value);
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                    active
                      ? 'bg-red-600 text-white border-red-600 shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  {filter.label} ({statusCounts[filter.value]})
                </button>
              );
            })}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {filteredTransactions.length === 0 ? (
            <div className="text-center text-xs text-slate-400 py-8">
              {transactions.length === 0
                ? 'No transactions yet.'
                : 'No transactions match the selected filter.'}
            </div>
          ) : (
            <>
              {/* Mobile & Tablet Card View (< lg) */}
              <div className="lg:hidden p-3 sm:p-4 space-y-3 bg-slate-50/40">
                {paginatedTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    onClick={() => setSelectedTx(tx)}
                    className="p-3.5 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm hover:border-slate-300 transition-all space-y-2 cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold font-mono text-xs text-slate-900">
                        {tx.orderNumber}
                      </span>
                      {getStatusBadge(tx.status)}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 flex-1">
                        <span className="font-medium text-slate-800 block truncate">
                          {tx.customerName}
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono block truncate">
                          Ref: {tx.transactionReference || '—'}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-bold text-slate-900 text-sm block">
                          {formatCurrency(tx.amount, tx.currency)}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {tx.paymentMethod}
                        </span>
                      </div>
                    </div>

                    <div className="pt-1.5 border-t border-slate-100 text-[11px] text-slate-400">
                      {formatDateTime(tx.date)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table View (lg and above) */}
              <div className="hidden lg:block overflow-x-auto w-full">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Reference ID</TableHead>
                      <TableHead>Order</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Gateway</TableHead>
                      <TableHead>Order Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedTransactions.map((tx) => (
                      <TableRow
                        key={tx.id}
                        onClick={() => setSelectedTx(tx)}
                        className="cursor-pointer hover:bg-slate-50/80 transition-colors"
                      >
                        <TableCell className="font-mono text-xs text-slate-700 whitespace-nowrap">
                          {tx.transactionReference || '—'}
                        </TableCell>
                        <TableCell className="font-bold font-mono text-xs text-slate-900 whitespace-nowrap">
                          {tx.orderNumber}
                        </TableCell>
                        <TableCell className="text-xs font-medium text-slate-800 whitespace-nowrap">
                          {tx.customerName}
                        </TableCell>
                        <TableCell className="text-xs text-slate-600 whitespace-nowrap">
                          {tx.paymentMethod}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                          {formatDateTime(tx.date)}
                        </TableCell>
                        <TableCell>{getStatusBadge(tx.status)}</TableCell>
                        <TableCell className="text-right font-bold text-slate-900 whitespace-nowrap">
                          {formatCurrency(tx.amount, tx.currency)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="border-t border-slate-100">
                <Pagination
                  currentPage={safePage}
                  totalPages={totalPages}
                  totalItems={filteredTransactions.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setCurrentPage}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Transaction View Modal */}
      {selectedTx && (
        <Dialog
          open={!!selectedTx}
          onOpenChange={(open) => !open && setSelectedTx(null)}
        >
          <DialogContent className="sm:max-w-[480px]">
            <DialogHeader className="pb-3 border-b border-slate-100">
              <div className="flex items-center justify-between gap-2 pr-6">
                <div>
                  <DialogTitle className="text-base font-bold text-slate-900">
                    Transaction Details
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-500 mt-0.5">
                    Order #{selectedTx.orderNumber}
                  </DialogDescription>
                </div>
                {getStatusBadge(selectedTx.status)}
              </div>
            </DialogHeader>

            <div className="space-y-3 py-2 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100 flex items-center justify-between">
                <span className="text-slate-500 font-medium">Amount</span>
                <span className="text-lg font-bold text-slate-900">
                  {formatCurrency(selectedTx.amount, selectedTx.currency)}
                </span>
              </div>

              <div className="rounded-xl border border-slate-100 divide-y divide-slate-100">
                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <span className="text-slate-500">Reference ID</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {selectedTx.transactionReference || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <span className="text-slate-500">Order Number</span>
                  <span className="font-mono font-semibold text-slate-900">
                    #{selectedTx.orderNumber}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <span className="text-slate-500">Customer</span>
                  <span className="font-semibold text-slate-900">
                    {selectedTx.customerName}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <span className="text-slate-500">Payment Gateway</span>
                  <span className="font-medium text-slate-800">
                    {selectedTx.paymentMethod || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <span className="text-slate-500">Order Date</span>
                  <span className="text-slate-700">
                    {formatDateTime(selectedTx.date)}
                  </span>
                </div>
              </div>
            </div>

            <DialogFooter className="pt-2 border-t border-slate-100 gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedTx(null)}
              >
                Close
              </Button>
              {(() => {
                const linkedOrder = orders.find((o) => String(o.id) === String(selectedTx.orderId));
                if (!linkedOrder) return null;
                return (
                  <Button
                    size="sm"
                    onClick={() => {
                      setSelectedTx(null);
                      setViewOrder(linkedOrder);
                    }}
                    className="gap-1.5 bg-red-600 hover:bg-red-700 text-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>View Order</span>
                  </Button>
                );
              })()}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Linked Order Quick View Modal */}
      <OrderDetailModal
        order={viewOrder}
        open={!!viewOrder}
        onOpenChange={(open) => !open && setViewOrder(null)}
      />
    </div>
  );
}

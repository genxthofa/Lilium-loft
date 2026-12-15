import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  ShoppingCart,
  AlertTriangle,
  CheckCircle2,
  CheckCheck,
  Search,
  RefreshCw,
  X,
  Check,
} from 'lucide-react';
import { useUIStore } from '@/store';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/empty-state';
import { toast } from 'sonner';

type NotificationTab = 'all' | 'unread';

export function NotificationsPage() {
  const {
    notifications,
    fetchNotifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useUIStore();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<NotificationTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const counts = useMemo(
    () => ({
      all: notifications.length,
      unread: unreadCount,
    }),
    [notifications, unreadCount]
  );

  const filteredNotifications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notifications.filter((n) => {
      if (activeTab === 'unread' && n.read) return false;
      if (
        q &&
        !n.title.toLowerCase().includes(q) &&
        !n.message.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [notifications, activeTab, searchQuery]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchNotifications();
      toast.success('Notifications refreshed.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    await markAllNotificationsRead();
    toast.success('All notifications marked as read.');
  };

  const handleItemClick = async (id: string, link?: string) => {
    await markNotificationRead(id);
    if (link) {
      navigate(link);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'order':
        return (
          <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
            <ShoppingCart className="h-4 w-4" />
          </div>
        );
      case 'stock':
        return (
          <div className="h-9 w-9 rounded-xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center shrink-0">
            <AlertTriangle className="h-4 w-4" />
          </div>
        );
      default:
        return (
          <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
            <CheckCircle2 className="h-4 w-4" />
          </div>
        );
    }
  };

  return (
    <div className="space-y-5 w-full pb-12">
      {/* Page Header - Single Row on Mobile */}
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-slate-900 truncate">
            Notifications
          </h1>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700 shrink-0">
              {unreadCount}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
            className="gap-1.5 bg-white text-slate-700 h-8 sm:h-9 px-2.5 sm:px-3 text-xs"
            title="Refresh notifications"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          {unreadCount > 0 && (
            <Button
              size="sm"
              onClick={handleMarkAllRead}
              className="gap-1.5 bg-red-600 hover:bg-red-700 text-white h-8 sm:h-9 px-2.5 sm:px-3 text-xs"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Mark All Read</span>
            </Button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {(
          [
            { key: 'all', label: 'All', count: counts.all },
            { key: 'unread', label: 'Unread', count: counts.unread },
          ] as { key: NotificationTab; label: string; count: number }[]
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                active
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 rounded-full text-[10px] ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search Bar */}
      <Card>
        <CardContent className="p-3 sm:p-4">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search notifications..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-8 bg-slate-50/50 text-xs sm:text-sm h-9 sm:h-10"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Notifications List */}
      <Card>
        <CardContent className="p-0">
          {filteredNotifications.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={Bell}
                title="No notifications found"
                description={
                  activeTab === 'unread'
                    ? 'You are all caught up! No unread notifications.'
                    : 'Store order and stock notifications will appear here.'
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredNotifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => handleItemClick(n.id, n.link)}
                  className={`p-3.5 sm:px-5 sm:py-4 flex items-start justify-between gap-3 cursor-pointer transition-colors ${
                    !n.read
                      ? 'bg-red-50/35 hover:bg-red-50/60'
                      : 'hover:bg-slate-50/80'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {getIcon(n.type)}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!n.read && (
                          <span
                            className="h-2 w-2 rounded-full bg-red-600 shrink-0"
                            aria-label="Unread"
                          />
                        )}
                        <h3
                          className={`text-sm truncate ${
                            !n.read
                              ? 'font-bold text-slate-900'
                              : 'font-semibold text-slate-700'
                          }`}
                        >
                          {n.title}
                        </h3>
                      </div>

                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {n.message}
                      </p>

                      <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400">
                        <span>{n.time}</span>
                      </div>
                    </div>
                  </div>

                  {!n.read && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        markNotificationRead(n.id);
                      }}
                      className="h-8 px-2.5 text-xs text-slate-500 hover:text-red-600 hover:bg-red-50 shrink-0 gap-1"
                      title="Mark as read"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Mark read</span>
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

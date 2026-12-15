import React, { useMemo } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Home, Package, ShoppingCart, Receipt } from 'lucide-react';
import { useOrderStore } from '@/store';
import { getRecentOrdersCount } from '@/utils/orders';
import { cn } from '@/utils/cn';

export function BottomTabNav() {
  const location = useLocation();
  const orders = useOrderStore((s) => s.orders);
  const recentOrdersCount = useMemo(() => getRecentOrdersCount(orders), [orders]);

  const tabs = [
    {
      label: 'Home',
      href: '/',
      icon: Home,
      isActive: (path: string) => path === '/',
    },
    {
      label: 'Products',
      href: '/products',
      icon: Package,
      isActive: (path: string) => path.startsWith('/products'),
    },
    {
      label: 'Orders',
      href: '/orders',
      icon: ShoppingCart,
      badge: recentOrdersCount > 0 ? recentOrdersCount : undefined,
      isActive: (path: string) => path.startsWith('/orders'),
    },
    {
      label: 'Invoice',
      href: '/gst',
      icon: Receipt,
      isActive: (path: string) => path.startsWith('/gst'),
    },
  ];

  return (
    <nav
      aria-label="Bottom Navigation"
      className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-2px_10px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 h-16 max-w-xl mx-auto px-2">
        {tabs.map((tab) => {
          const active = tab.isActive(location.pathname);
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.href}
              to={tab.href}
              className={cn(
                'relative flex flex-col items-center justify-center gap-1 rounded-xl my-1 transition-colors',
                active
                  ? 'text-red-700 bg-red-50/70 font-semibold'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50 font-medium'
              )}
            >
              <div className="relative flex items-center justify-center">
                <Icon
                  className={cn(
                    'h-5 w-5 transition-transform',
                    active && 'scale-105 text-red-700'
                  )}
                />
                {tab.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center leading-none shadow-xs">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </div>
              <span className="text-[11px] leading-none tracking-tight">
                {tab.label}
              </span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

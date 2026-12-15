import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';
import { MobileNav } from './MobileNav';
import { BottomTabNav } from './BottomTabNav';
import { SearchModal } from './SearchModal';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { useLiveUpdates } from '@/hooks/useLiveUpdates';
import { useBackendSyncStore, useUIStore } from '@/store';

export function MainLayout() {
  // Reload lists as soon as WooCommerce changes something (no manual refresh needed).
  useLiveUpdates();

  const isManualSyncing = useUIStore((s) => s.isManualSyncing);
  // Amounts are formatted with the store's currency. Redraw the screen once it becomes known (or changes).
  const currency = useBackendSyncStore((s) => s.summary?.currency ?? 'unknown');

  return (
    <div className="h-screen h-[100dvh] flex bg-slate-50/50 text-slate-900 font-sans antialiased overflow-hidden">
      {isManualSyncing && (
        <LoadingScreen
          message="Website Sync in Progress..."
          subMessage="Fetching the latest updates from your store. Please wait."
        />
      )}
      {/* Permanent Fixed Sidebar */}
      <Sidebar />
      <MobileNav />
      <SearchModal />

      {/* Main Viewport Container */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Permanent Fixed Top Header */}
        <TopHeader />

        {/* Scrollable Content Body */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden">
          <div className="px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-20 lg:pb-6 w-full max-w-[1680px]">
            <Outlet key={currency} />
          </div>
        </main>
      </div>

      {/* Mobile & Tablet Bottom Tab Navigation */}
      <BottomTabNav />
    </div>
  );
}

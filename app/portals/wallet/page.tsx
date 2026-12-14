'use client';

import { useSyncExternalStore } from 'react';
import GatewayNavigation from '@/components/GatewayNavigation';
import ReleaseNotice72h from '@/components/ReleaseNotice72h';
import WalletCenter from '@/components/WalletCenter';
import {
  getServerLocaleSnapshot,
  getStoredLocaleSnapshot,
  subscribeToLocale,
} from '@/lib/i18n';

export default function WalletPage() {
  const locale = useSyncExternalStore(
    subscribeToLocale,
    getStoredLocaleSnapshot,
    getServerLocaleSnapshot,
  );

  return (
    <div className="min-h-screen bg-[#07070B] text-white">
      <GatewayNavigation locale={locale} />
      <ReleaseNotice72h locale={locale} />
      <WalletCenter locale={locale} />
    </div>
  );
}

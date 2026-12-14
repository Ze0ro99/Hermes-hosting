'use client';

import React, { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { ReactNode } from 'react';
import AgentMarketplacePanel from '@/components/AgentMarketplacePanel';
import PiMicroEconomyPanel from '@/components/PiMicroEconomyPanel';
import AgentContractStudioPortal from '@/components/AgentContractStudioPortal';
import CisaKevPanel from '@/components/CisaKevPanel';
import CyberDefensePlaybooks from '@/components/CyberDefensePlaybooks';
import LinkScannerPanel from '@/components/LinkScannerPanel';
import LiveNewsPanel from '@/components/LiveNewsPanel';
import PortalFrame from '@/components/PortalFrame';
import PiMonthlySubscriptionPanel from '@/components/PiMonthlySubscriptionPanel';
import ServiceStatusPanel from '@/components/ServiceStatusPanel';
import {
  getServerLocaleSnapshot,
  getStoredLocaleSnapshot,
  subscribeToLocale,
} from '@/lib/i18n';
import { PORTAL_PAGE_COPY } from '@/lib/portal-i18n';
import type { AppLocale } from '@/lib/types';

export default function PortalRoutePage() {
  const params = useParams<{ portal: string }>();
  const portalId = params.portal;
  const locale = useSyncExternalStore(
    subscribeToLocale,
    getStoredLocaleSnapshot,
    getServerLocaleSnapshot,
  );
  const ar = locale === 'ar';
  const portal = PORTAL_PAGE_COPY[portalId];

  let content: ReactNode = null;
  switch (portalId) {
    case 'global-news':
      content = <LiveNewsPanel locale={locale} />;
      break;
    case 'cyber-defense':
      content = <><CisaKevPanel locale={locale} /><CyberDefensePlaybooks locale={locale} /></>;
      break;
    case 'link-analyzer':
      content = <LinkScannerPanel locale={locale} />;
      break;
    case 'agent-marketplace':
      content = <><AgentMarketplacePanel locale={locale} /><PiMicroEconomyPanel locale={locale} /></>;
      break;
    case 'agent-contract-studio':
      content = <AgentContractStudioPortal locale={locale} />;
      break;
    case 'subscription-quote-preview':
      content = <PiMonthlySubscriptionPanel locale={locale} />;
      break;
    case 'service-status':
      content = <ServiceStatusPanel locale={locale} />;
      break;
    default:
      content = (
        <section className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="text-lg font-semibold text-white">
            {ar ? 'البوابة غير موجودة' : 'Portal not found'}
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            {ar ? 'اختر بوابة من شريط التنقل للمتابعة.' : 'Choose a portal from the navigation to continue.'}
          </p>
          <Link href="/" className="mt-4 inline-flex text-sm font-semibold text-cyan-200 underline underline-offset-4">
            {ar ? 'العودة إلى المرصد' : 'Return to the observatory'}
          </Link>
        </section>
      );
  }

  if (!portal) {
    return (
      <PortalFrame
        key={portalId}
        portalId={portalId}
        locale={locale}
        title={ar ? 'البوابة غير موجودة' : 'Portal not found'}
        description={ar ? 'المسار المطلوب غير معروف.' : 'The requested portal path is not recognized.'}
      >
        {content}
      </PortalFrame>
    );
  }

  const copy = portal[locale as AppLocale];

  return (
    <PortalFrame key={portalId} portalId={portalId} locale={locale} title={copy.title} description={copy.description}>
      {content}
    </PortalFrame>
  );
}

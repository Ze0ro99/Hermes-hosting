import type { Metadata } from 'next';
import PrivacyPolicyContent from '@/components/PrivacyPolicyContent';

export const metadata: Metadata = {
  title: 'Privacy Policy | Foresight Paths Observatory',
  description: 'How Foresight Paths Observatory handles Pi identity, research inputs, AI analysis, and application data.',
};

export default function PrivacyPolicyPage() {
  return <PrivacyPolicyContent />;
}

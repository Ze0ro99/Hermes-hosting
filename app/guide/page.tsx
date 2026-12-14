import UserGuideAssistant from '@/components/UserGuideAssistant';

export const metadata = {
  title: 'Foresight Paths Guide',
  description: 'Multilingual in-app guide for the Foresight Paths Observatory, agent catalogue, Pi safety gates, and Hermes.',
};

export default function GuidePage() {
  return <UserGuideAssistant />;
}

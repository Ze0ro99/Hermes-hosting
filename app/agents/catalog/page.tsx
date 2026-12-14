import AgentCatalogPage from '@/components/AgentCatalogPage';

export const metadata = {
  title: 'Agent & Contract Catalogue',
  description: 'Browse 30,000 generated draft blueprints and save private Pi UID-bound workspace drafts.',
};

export default function CatalogueRoute() {
  return <AgentCatalogPage />;
}

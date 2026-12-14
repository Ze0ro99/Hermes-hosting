-- Make the public catalogue count view honor each caller's RLS policies.
-- PostgreSQL 15+ supports security_invoker views; this project runs PostgreSQL 17.
create or replace view public.agent_catalog_counts
with (security_invoker = true)
as
select catalog_kind, count(*)::integer as template_count
from public.agent_catalog_templates
where catalog_status = 'available_draft'
group by catalog_kind;

grant select on public.agent_catalog_counts to anon, authenticated;

-- Atomic, identity-scoped majority gate for advisory agent proposals.
-- Approval/rejection changes only proposal status; execution remains permanently disabled here.
create or replace function public.cast_agent_proposal_vote(
  p_proposal_id uuid,
  p_owner_pi_uid text,
  p_vote text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_proposal public.agent_proposals%rowtype;
  v_votes_for integer := 0;
  v_votes_against integer := 0;
  v_total integer := 0;
  v_status text;
  v_decision text := 'await_more_votes_or_repropose';
  v_minimum_participants constant integer := 3;
begin
  if p_proposal_id is null
     or p_owner_pi_uid is null
     or length(btrim(p_owner_pi_uid)) not between 3 and 160
     or p_vote is null
     or p_vote not in ('for','against') then
    raise exception 'INVALID_VOTE';
  end if;

  -- Serialize votes on this proposal to prevent a stale tally under concurrency.
  select * into v_proposal
  from public.agent_proposals
  where id = p_proposal_id
  for update;

  if not found or v_proposal.status <> 'open' then
    raise exception 'PROPOSAL_NOT_OPEN';
  end if;

  insert into public.agent_proposal_votes(proposal_id, owner_pi_uid, vote)
  values (p_proposal_id, p_owner_pi_uid, p_vote)
  on conflict (proposal_id, owner_pi_uid) do nothing;

  if not found then
    raise exception 'ALREADY_VOTED';
  end if;

  select
    count(*) filter (where vote = 'for')::integer,
    count(*) filter (where vote = 'against')::integer
  into v_votes_for, v_votes_against
  from public.agent_proposal_votes
  where proposal_id = p_proposal_id;

  v_total := v_votes_for + v_votes_against;
  v_status := v_proposal.status;

  if v_total >= v_minimum_participants and v_votes_for > v_votes_against then
    v_status := 'approved';
    v_decision := 'majority_approved_not_executed';
  elsif v_total >= v_minimum_participants and v_votes_against > v_votes_for then
    v_status := 'rejected';
    v_decision := 'majority_rejected';
  elsif v_total < v_minimum_participants then
    v_decision := 'await_minimum_participants';
  else
    v_decision := 'tie_deferred_open_for_further_votes';
  end if;

  if v_status <> v_proposal.status then
    update public.agent_proposals
    set status = v_status
    where id = p_proposal_id and status = 'open';
  end if;

  return jsonb_build_object(
    'proposalId', p_proposal_id,
    'votesFor', v_votes_for,
    'votesAgainst', v_votes_against,
    'totalVotes', v_total,
    'minimumParticipants', v_minimum_participants,
    'quorumMet', v_total >= v_minimum_participants,
    'status', v_status,
    'decision', v_decision,
    'executionState', 'not_executed',
    'notice', 'A majority decision changes the proposal status only. No agent, contract, payment, subscription, or external action was executed.'
  );
end
$function$;

revoke all on function public.cast_agent_proposal_vote(uuid,text,text) from public, anon, authenticated;
grant execute on function public.cast_agent_proposal_vote(uuid,text,text) to service_role;

comment on function public.cast_agent_proposal_vote(uuid,text,text) is
  'Atomically records one Pi-authenticated vote per Pioneer. Requires at least three distinct voters and a strict majority; ties remain open. Approval never executes privileged work.';

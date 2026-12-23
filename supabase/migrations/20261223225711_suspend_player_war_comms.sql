-- Temporarily suspend every player-facing War Comms path.
-- Retain existing messages, reports, blocks and moderation evidence.
revoke execute on function public.suits_war_comms(jsonb) from public, anon, authenticated;
revoke execute on function suits_comms_private.dispatch(jsonb) from public, anon, authenticated;
revoke usage on schema suits_comms_private from public, anon, authenticated;


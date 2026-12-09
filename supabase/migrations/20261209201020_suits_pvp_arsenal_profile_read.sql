-- Match acceptance reads both players' owned arsenal snapshots on the server.
-- Grant only required columns to the backend; retain existing client grants and RLS.
grant select (user_id, snapshot) on table public.suits_profiles to service_role;

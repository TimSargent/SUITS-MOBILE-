create schema if not exists suits_rank_read;
revoke all on schema suits_rank_read from public,anon,authenticated;
grant usage on schema suits_rank_read to authenticated;
create or replace function suits_rank_read.lookup(p_names text[]) returns table(screen_name text,rating integer,ranked boolean)
language sql stable security definer set search_path='' as $$
 select a.screen_name,coalesce(s.rating,1000),s.user_id is not null
 from public.suits_accounts a left join public.suits_skill s on s.user_id=a.user_id
 where (select auth.uid()) is not null
 and exists(select 1 from public.suits_accounts own where own.user_id=(select auth.uid()))
 and cardinality(p_names) between 1 and 100 and a.screen_name=any(p_names)
$$;
revoke all on function suits_rank_read.lookup(text[]) from public,anon,authenticated;
grant execute on function suits_rank_read.lookup(text[]) to authenticated;
create or replace function public.suits_rank_labels(p_names text[]) returns table(screen_name text,rating integer,ranked boolean)
language sql stable security invoker set search_path='' as $$
 select * from suits_rank_read.lookup(p_names)
$$;
revoke all on function public.suits_rank_labels(text[]) from public,anon,authenticated;
grant execute on function public.suits_rank_labels(text[]) to authenticated;
notify pgrst,'reload schema';
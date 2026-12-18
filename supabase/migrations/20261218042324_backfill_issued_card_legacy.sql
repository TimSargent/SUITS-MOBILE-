-- Recover only matches started after actual card issuance. Do not fabricate pre-issue achievements.
do $$ declare r record; begin
 for r in select m.*,s.payload->'roundLog' raw_rounds,
  coalesce(a.started_at,m.received_at-make_interval(secs=>coalesce((m.receipt->>'durationMs')::double precision,0)/1000)) started
 from suits_dev_private.match_replays m
 left join suits_dev_private.solo_attempts a on a.user_id=m.user_id and a.match_id=m.match_id
 left join public.suits_matches s on s.user_id=m.user_id and s.match_id=m.match_id::text
 where m.receipt->>'mode' in ('career','competitive','practice')
 and m.received_at >= (select min(awarded_at) from public.suits_collectible_decks)
 loop
  perform suits_collectibles_private.capture_duel(r.match_id::text,r.receipt->>'mode',array[r.user_id,null::uuid],r.receipt->'factions',
   case when jsonb_typeof(r.raw_rounds)='array' and jsonb_array_length(r.raw_rounds)=jsonb_array_length(r.receipt->'rounds') then r.raw_rounds else r.receipt->'rounds' end,
   r.receipt->'events',(r.receipt->>'winner')::integer,r.started,r.received_at);
 end loop;
 for r in select * from public.suits_pvp_matches where status='finished' and created_at >= (select min(awarded_at) from public.suits_collectible_decks)
 loop
  perform suits_collectibles_private.capture_duel(r.id::text,'warfare',array[r.p1,r.p2],jsonb_build_array(r.state->'players'->0->'faction',r.state->'players'->1->'faction'),r.state->'log',r.state->'trace'->'events',(r.state->>'winner')::integer,r.created_at,r.updated_at);
 end loop;
end $$;

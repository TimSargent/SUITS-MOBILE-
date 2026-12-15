CREATE OR REPLACE FUNCTION suits_rewards_private.settle_online_match()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s jsonb:=new.state; mode text; player jsonb; other_player jsonb; rr jsonb; normalized jsonb; logs jsonb; rec jsonb; uid uuid; oid text; idx integer; other_idx integer; player_id text; target_id text; player_faction text; opponent_faction text; result text; score integer; target_score integer; own_hp integer; enemy_hp integer; hit integer; dealt integer; cp_uses integer; round_count integer; prior record; previous_streak integer; xp integer; custom boolean;
begin
 if new.status<>'finished' or old.status='finished' then return new; end if;
 if tg_table_name='suits_pvp_matches' then
  mode:='warfare';
  if coalesce(s->>'endReason','') in ('forfeit','inactivity','timeout','abandoned') or coalesce((s->'cfg'->>'life')::int,0)<>15 or coalesce((s->'cfg'->>'rounds')::int,0)<>5 or jsonb_array_length(coalesce(s->'log','[]'::jsonb))=0 or s->>'winner' is null then return new;end if;
  -- Stable lock order for simultaneous matches sharing a player.
  for uid,idx in select x.u,x.i from (values(new.p1,0),(new.p2,1)) x(u,i) order by x.u loop
   perform 1 from public.suits_profiles where user_id=uid for update;
   other_idx:=1-idx; player:=s->'players'->idx; other_player:=s->'players'->other_idx;
   player_faction:=player->>'faction';opponent_faction:=other_player->>'faction';
   result:=case when (s->>'winner')::int=idx then 'win' when (s->>'winner')::int=-1 then 'draw' else 'loss' end;
   logs:='[]'::jsonb;cp_uses:=0;
   for rr in select value from jsonb_array_elements(s->'log') loop
    normalized:=jsonb_build_object('scores',jsonb_build_array(rr->'scores'->idx,rr->'scores'->other_idx),'damage',jsonb_build_array(rr->'damage'->idx,rr->'damage'->other_idx),'life',jsonb_build_array(rr->'life'->idx,rr->'life'->other_idx),'round',rr->'round');
    logs:=logs||jsonb_build_array(normalized);
    if rr->'abilities'->>idx is not null then cp_uses:=cp_uses+1;end if;
   end loop;
   custom:=coalesce((s->'rewardCustomDeck'->>idx)::boolean,false);
   rec:=jsonb_build_object('id','warfare:'||new.id,'mode',mode,'date',to_char(new.updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'faction',player_faction,'opponent',opponent_faction,'outcome',result,'startingHp',15,'hp',jsonb_build_array(player->'life',other_player->'life'),'roundLog',logs,'cpUses',cp_uses,'customDeck',custom);
   previous_streak:=0;
   for prior in select payload from public.suits_online_rewards where user_id=uid order by played_at desc,match_id desc limit 5 loop if prior.payload->>'outcome'<>'win' then exit;end if;previous_streak:=previous_streak+1;end loop;
   xp:=suits_rewards_private.online_xp(rec,previous_streak);
   if xp>0 then
    rec:=rec||jsonb_build_object('xp',xp);
    insert into public.suits_online_rewards(user_id,match_id,mode,played_at,faction,xp,payload) values(uid,new.id,mode,new.updated_at,player_faction,xp,rec) on conflict do nothing;
    update public.suits_profiles set snapshot=snapshot where user_id=uid;
   end if;
  end loop;
 else
  mode:='tables';
  if coalesce((s->>'startingHp')::int,0)<>15 or jsonb_array_length(coalesce(s->'history','[]'::jsonb))=0 then return new;end if;
  for player in select value from jsonb_array_elements(s->'players') order by value->>'id' loop
   player_id:=player->>'id';uid:=player_id::uuid;
   if not coalesce(s->'rewardActive','[]'::jsonb) ? player_id then continue;end if;
   perform 1 from public.suits_profiles where user_id=uid for update;
   player_faction:=player->>'faction';opponent_faction:=null;
   result:=case when s->>'winner'=player_id then 'win' when coalesce((s->>'draw')::boolean,false) then 'draw' else 'loss' end;
   logs:='[]'::jsonb;cp_uses:=0;own_hp:=coalesce((player->>'life')::int,0);
   select coalesce(max((value->>'life')::int),0) into enemy_hp from jsonb_array_elements(s->'players') where value->>'id'<>player_id;
   for rr in select value from jsonb_array_elements(s->'history') loop
    if not coalesce(rr->'scores','{}'::jsonb) ? player_id then continue;end if;
    select value->>'to',coalesce((value->>'damage')::int,0) into target_id,hit from jsonb_array_elements(coalesce(rr->'attacks','[]'::jsonb)) where value->>'from'=player_id limit 1;
    if target_id is null then continue;end if;
    score:=coalesce((rr->'scores'->>player_id)::int,0);target_score:=coalesce((rr->'scores'->>target_id)::int,0);
    -- Allocate actual applied damage proportionally where multiple players hit one target.
    dealt:=case when coalesce((rr->'rawDamage'->>target_id)::int,0)>0 then floor(hit::numeric*coalesce((rr->'damage'->>target_id)::int,0)/(rr->'rawDamage'->>target_id)::int)::int else 0 end;
    select value into other_player from jsonb_array_elements(rr->'players') where value->>'id'=target_id limit 1;
    select value into player from jsonb_array_elements(rr->'players') where value->>'id'=player_id limit 1;
    if player->>'ability' is not null then cp_uses:=cp_uses+1;end if;
    normalized:=jsonb_build_object('round',rr->'round','scores',jsonb_build_array(score,target_score),'damage',jsonb_build_array(coalesce((rr->'damage'->>player_id)::int,0),dealt),'life',jsonb_build_array(player->'life',other_player->'life'));
    logs:=logs||jsonb_build_array(normalized);
    select value->>'faction' into oid from jsonb_array_elements(s->'players') where value->>'id'=target_id limit 1;
    if opponent_faction is null or (opponent_faction=player_faction and oid<>player_faction) then opponent_faction:=oid;end if;
   end loop;
   if jsonb_array_length(logs)=0 then continue;end if;
   rec:=jsonb_build_object('id','tables:'||new.id,'mode',mode,'date',to_char(new.updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'faction',player_faction,'opponent',opponent_faction,'outcome',result,'startingHp',15,'hp',jsonb_build_array(own_hp,enemy_hp),'roundLog',logs,'cpUses',cp_uses,'customDeck',coalesce((s->'rewardCustomDeck'->>player_id)::boolean,false));
   previous_streak:=0;
   for prior in select payload from public.suits_online_rewards where user_id=uid order by played_at desc,match_id desc limit 5 loop if prior.payload->>'outcome'<>'win' then exit;end if;previous_streak:=previous_streak+1;end loop;
   xp:=suits_rewards_private.online_xp(rec,previous_streak);
   if xp>0 then
    rec:=rec||jsonb_build_object('xp',xp);
    insert into public.suits_online_rewards(user_id,match_id,mode,played_at,faction,xp,payload) values(uid,new.id,mode,new.updated_at,player_faction,xp,rec) on conflict do nothing;
    update public.suits_profiles set snapshot=snapshot where user_id=uid;
   end if;
  end loop;
 end if;
 return new;
exception when others then
 -- Never break match settlement if a legacy state format differs.
 raise warning 'SUITS online reward settlement failed for match %: %',new.id,sqlerrm;
 return new;
end $function$
;
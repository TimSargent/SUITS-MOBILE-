-- Installed and verified on SUITS production database.
create table public.suits_daily_awards(user_id uuid not null references auth.users(id) on delete cascade,day date not null,objective text not null,faction text not null,xp integer not null check(xp between 1 and 1000),awarded_at timestamptz not null default now(),primary key(user_id,day));
alter table public.suits_daily_awards enable row level security;
revoke all on public.suits_daily_awards from public,anon,authenticated;
grant select on public.suits_daily_awards to authenticated;
create policy "Players read their own daily awards" on public.suits_daily_awards for select to authenticated using ((select auth.uid())=user_id);
CREATE OR REPLACE FUNCTION suits_rewards_private.daily_task(d date)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare n int:=((d-date '2026-12-14')%5040+5040)%5040; w int:=n/7; wd int:=n%7; g int[]; slot int; oi int; cycle int; f text; k text; restricted boolean:=false;
 keys text[]:=array['engage3','play2','wins2','damage25','margin10','cp3','engage5','different','noCP','health','sweep','streak','variety','pvp','play3','custom','damage50','veteran','op','wins3'];
 goals int[]:=array[3,2,2,25,1,3,5,1,1,1,1,2,2,1,3,1,50,1,1,3];
 rewards int[]:=array[250,150,300,250,300,200,350,250,400,400,500,450,350,400,200,300,400,350,750,500];
 fs text[]:=array['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline'];
begin
 if wd=5 then g:=array[8,9,10,11];slot:=w;restricted:=true;
 elsif wd=6 then g:=array[17,18,19];slot:=w;
 elsif wd in (0,2,3) then g:=array[0,1,2,3,4,5,6,7];slot:=w*3+case wd when 0 then 0 when 2 then 1 else 2 end;restricted:=true;
 else g:=array[12,13,14,15,16];slot:=w*2+case wd when 1 then 0 else 1 end;end if;
 oi:=g[slot%cardinality(g)+1];cycle:=slot/cardinality(g);k:=keys[oi+1];
 if k in ('cp3','noCP') then fs:=fs[1:5];end if;
 if restricted then f:=fs[(oi+cycle)%cardinality(fs)+1];end if;
 return jsonb_build_object('day',d,'key',k,'faction',f,'goal',goals[oi+1],'reward',rewards[oi+1]);
end $function$
;

CREATE OR REPLACE FUNCTION suits_rewards_private.daily_count(task jsonb, matches jsonb)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
with eligible as (
 select m, m->>'outcome'='win' as won,
 case when m->>'cpUses' ~ '^[0-9]+$' then (m->>'cpUses')::int
 when m->'behavior'->>'cpDecisions' ~ '^[0-9]+$' and m->'behavior'->>'cpSaved' ~ '^[0-9]+$' then greatest(0,(m->'behavior'->>'cpDecisions')::int-(m->'behavior'->>'cpSaved')::int)
 when jsonb_typeof(m->'roundLog')='array' and not exists(select 1 from jsonb_array_elements(m->'roundLog') r where jsonb_typeof(r->'abilities') is distinct from 'array') then (select count(*)::int from jsonb_array_elements(m->'roundLog') r where r->'abilities'->>0 is not null)
 else null end as cp
 from jsonb_array_elements(matches) m
 where coalesce((m->>'xp')::int,0)>0 and m->>'mode' in ('career','competitive','warfare','tables') and coalesce(m->>'endReason','') not in ('inactivity','forfeit','abandoned','timeout')
), chosen as (
 select * from eligible where task->>'faction' is null or m->>'faction'=task->>'faction'
), rounds as (
 select r from chosen cross join lateral jsonb_array_elements(coalesce(m->'roundLog','[]'::jsonb)) r
), streak_groups as (
 select coalesce(won and m->>'faction'=task->>'faction',false) good,
 count(*) filter(where not coalesce(won and m->>'faction'=task->>'faction',false)) over(order by m->>'date',m->>'id' rows unbounded preceding) grp
 from eligible
)
select (case task->>'key'
 when 'streak' then coalesce((select max(n) from (select count(*) n from streak_groups where good group by grp) q),0)
 when 'play2' then (select count(*) from chosen)
 when 'play3' then (select count(*) from chosen)
 when 'wins2' then (select count(*) from chosen where won)
 when 'wins3' then (select count(*) from chosen where won)
 when 'different' then (select count(*) from chosen where won and m->>'opponent'<>m->>'faction')
 when 'health' then (select count(*) from chosen where won and coalesce((m->'hp'->>0)::numeric,0)>=coalesce((m->>'startingHp')::numeric,15)*.75)
 when 'variety' then (select count(distinct m->>'faction') from chosen where won)
 when 'pvp' then (select count(*) from chosen where won and m->>'mode' in ('warfare','tables'))
 when 'custom' then (select count(*) from chosen where won and m->>'customDeck'='true')
 when 'veteran' then (select count(*) from chosen where won and m->>'mode' in ('career','competitive') and coalesce(m->>'aiDifficulty',m->>'difficulty')='veteran')
 when 'op' then (select count(*) from chosen where won and m->>'mode' in ('career','competitive') and coalesce(m->>'aiDifficulty',m->>'difficulty')='overpowered')
 when 'cp3' then coalesce((select sum(cp) from chosen),0)
 when 'noCP' then (select count(*) from chosen where won and cp=0)
 when 'engage3' then (select count(*) from rounds where (r->'scores'->>0)::int>(r->'scores'->>1)::int)
 when 'engage5' then (select count(*) from rounds where (r->'scores'->>0)::int>(r->'scores'->>1)::int)
 when 'damage25' then coalesce((select sum(greatest(0,coalesce((r->'damage'->>1)::int,0))) from rounds),0)
 when 'damage50' then coalesce((select sum(greatest(0,coalesce((r->'damage'->>1)::int,0))) from rounds),0)
 when 'margin10' then (select count(*) from rounds where (r->'scores'->>0)::int-(r->'scores'->>1)::int>=10)
 when 'sweep' then (select count(*) from chosen where won and jsonb_array_length(coalesce(m->'roundLog','[]'::jsonb))>0 and not exists(select 1 from jsonb_array_elements(m->'roundLog') r where not coalesce((r->'scores'->>0)::int>(r->'scores'->>1)::int,false)))
 else 0 end)::integer
$function$
;

CREATE OR REPLACE FUNCTION suits_rewards_private.reconcile_daily_xp()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare total bigint; delta bigint; last_day date; f record; p jsonb; a jsonb; marker jsonb; prior text;
begin
 select coalesce(sum(xp),0),max(day) into total,last_day from public.suits_daily_awards where user_id=new.user_id;
 delta:=total-least(total,suits_rewards_private.number_or_zero(new.snapshot->>'dailyXpApplied'));
 if delta>0 then
  new.snapshot:=jsonb_set(new.snapshot,'{xp}',to_jsonb(suits_rewards_private.number_or_zero(new.snapshot->>'xp')+delta),true);
  new.snapshot:=jsonb_set(new.snapshot,'{spendable}',to_jsonb(suits_rewards_private.number_or_zero(new.snapshot->>'spendable')+delta),true);
 end if;
 new.snapshot:=jsonb_set(new.snapshot,'{dailyXpApplied}',to_jsonb(total),true);
 prior:=case when tg_op='UPDATE' then old.snapshot->>'dailyRewardDay' else null end;
 if greatest(last_day::text,prior,new.snapshot->>'dailyRewardDay') is not null then
  new.snapshot:=jsonb_set(new.snapshot,'{dailyRewardDay}',to_jsonb(greatest(last_day::text,prior,new.snapshot->>'dailyRewardDay')),true);
 end if;
 p:=coalesce(new.snapshot->'factions','{}'::jsonb);marker:=coalesce(new.snapshot->'dailyFactionXpApplied','{}'::jsonb);
 if jsonb_typeof(p)<>'object' then p:='{}'::jsonb;end if;
 if jsonb_typeof(marker)<>'object' then marker:='{}'::jsonb;end if;
 for f in select faction,sum(xp) total_xp from public.suits_daily_awards where user_id=new.user_id group by faction loop
  delta:=f.total_xp-least(f.total_xp,suits_rewards_private.number_or_zero(marker->>f.faction));
  if delta>0 then
   a:=coalesce(p->f.faction,'{"xp":0,"wins":0,"losses":0,"draws":0}'::jsonb);
   if jsonb_typeof(a)<>'object' then a:='{"xp":0,"wins":0,"losses":0,"draws":0}'::jsonb;end if;
   a:=jsonb_set(a,'{xp}',to_jsonb(suits_rewards_private.number_or_zero(a->>'xp')+delta),true);p:=jsonb_set(p,array[f.faction],a,true);
  end if;
  marker:=jsonb_set(marker,array[f.faction],to_jsonb(f.total_xp),true);
 end loop;
 new.snapshot:=jsonb_set(jsonb_set(new.snapshot,'{factions}',p,true),'{dailyFactionXpApplied}',marker,true);
 return new;
end $function$
;

CREATE OR REPLACE FUNCTION suits_rewards_private.settle_daily_award()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d date:=(now() at time zone 'UTC')::date; task jsonb; rows jsonb; p jsonb; uid uuid:=new.user_id;
begin
 if (new.played_at at time zone 'UTC')::date<>d or new.xp<=0 then return new;end if;
 select snapshot into p from public.suits_profiles where user_id=uid for update;
 if p is null or p->>'dailyRewardDay'=d::text or exists(select 1 from public.suits_daily_awards where user_id=uid and day=d) then return new;end if;
 task:=suits_rewards_private.daily_task(d);
 select coalesce(jsonb_agg(payload order by played_at,id),'[]'::jsonb) into rows from (
  select payload,played_at,match_id::text as id from public.suits_matches where user_id=uid and played_at>=d::timestamp at time zone 'UTC' and played_at<(d+1)::timestamp at time zone 'UTC' and xp>0
  union all
  select payload,played_at,mode||':'||match_id::text from public.suits_online_rewards where user_id=uid and played_at>=d::timestamp at time zone 'UTC' and played_at<(d+1)::timestamp at time zone 'UTC'
 ) combined;
 if suits_rewards_private.daily_count(task,rows)>=(task->>'goal')::int then
  insert into public.suits_daily_awards(user_id,day,objective,faction,xp) values(uid,d,task->>'key',coalesce(task->>'faction',new.faction),(task->>'reward')::int) on conflict do nothing;
  update public.suits_profiles set snapshot=snapshot where user_id=uid;
 end if;
 return new;
exception when others then
 raise warning 'SUITS daily reward evaluation failed: %',sqlerrm;return new;
end $function$
;

revoke all on function suits_rewards_private.daily_task(date),suits_rewards_private.daily_count(jsonb,jsonb),suits_rewards_private.reconcile_daily_xp(),suits_rewards_private.settle_daily_award() from public,anon,authenticated;
create trigger suits_reconcile_daily_xp before insert or update on public.suits_profiles for each row execute function suits_rewards_private.reconcile_daily_xp();
create trigger suits_daily_from_solo after insert on public.suits_matches for each row execute function suits_rewards_private.settle_daily_award();
create trigger suits_daily_from_online after insert on public.suits_online_rewards for each row execute function suits_rewards_private.settle_daily_award();

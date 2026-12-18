-- Trading Table beta: one offered physical card, one optional requested physical card.
-- No currency, listings, cash-out, or server-side card creation.
create schema if not exists suits_trading_private;
revoke all on schema suits_trading_private from public,anon,authenticated;
create table suits_trading_private.offers(
 id uuid primary key,
 sender uuid references public.suits_accounts(user_id) on delete set null,
 recipient uuid references public.suits_accounts(user_id) on delete set null,
 sender_name text not null,recipient_name text not null,
 kind text not null check(kind in ('trade','gift')),
 offered_id text not null references public.suits_collectible_cards(card_id),
 requested_id text references public.suits_collectible_cards(card_id),
 offered_card jsonb not null,requested_card jsonb,
 status text not null default 'pending' check(status in ('pending','completed','declined','cancelled','expired','unavailable')),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '7 days'),
 resolved_at timestamptz,
 check(sender is null or recipient is null or sender<>recipient),
 check((kind='gift' and requested_id is null and requested_card is null) or (kind='trade' and requested_id is not null and requested_card is not null and offered_id<>requested_id))
);
alter table suits_trading_private.offers enable row level security;
revoke all on suits_trading_private.offers from public,anon,authenticated;
create unique index suits_trading_one_outgoing_card on suits_trading_private.offers(offered_id) where status='pending';
create index suits_trading_sender on suits_trading_private.offers(sender,created_at desc);
create index suits_trading_recipient on suits_trading_private.offers(recipient,created_at desc);
create index suits_trading_requested on suits_trading_private.offers(requested_id) where status='pending';

-- Expose only collector-facing attributes, never account identifiers/email/internal timestamps.
create function suits_trading_private.card_public(c public.suits_collectible_cards) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('card_id',c.card_id,'faction',c.faction,'edition',c.edition,'serial',c.serial,
 'card_position',c.card_position,'card_count',c.card_count,'foil_positions',c.foil_positions,'art_variant',c.art_variant)
$$;
revoke all on function suits_trading_private.card_public(public.suits_collectible_cards) from public,anon,authenticated;
create function suits_trading_private.blocked(a uuid,b uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from suits_comms_private.blocks where (owner=a and blocked=b) or (owner=b and blocked=a))
$$;
revoke all on function suits_trading_private.blocked(uuid,uuid) from public,anon,authenticated;

-- Remove precise references to a card the player no longer owns; standard fallback keeps the deck playable.
-- The original deck/serial registry is never reassigned.
create function suits_trading_private.clear_lost_card(p_owner uuid,p_card text) returns void
language plpgsql security definer set search_path='' as $$
declare row_data jsonb; new_decks jsonb;
begin
 select data into row_data from public.suits_deck_loadouts where user_id=p_owner for update;
 if not found then return;end if;
 select coalesce(jsonb_agg(case when jsonb_typeof(d->'cardSelections')='object' then
  jsonb_set(d,'{cardSelections}',(select coalesce(jsonb_object_agg(k,case when v=to_jsonb(p_card) then 'null'::jsonb else v end),'{}'::jsonb) from jsonb_each(d->'cardSelections') x(k,v)))
 else d end order by n),'[]'::jsonb) into new_decks
 from jsonb_array_elements(coalesce(row_data->'decks','[]'::jsonb)) with ordinality x(d,n);
 if new_decks is distinct from row_data->'decks' then
  update public.suits_deck_loadouts set data=jsonb_set(row_data,'{decks}',new_decks),updated_at=now() where user_id=p_owner;
 end if;
end $$;
revoke all on function suits_trading_private.clear_lost_card(uuid,text) from public,anon,authenticated;

-- Each response contains immutable offer metadata plus the caller's direction.
create function suits_trading_private.offer_public(o suits_trading_private.offers,u uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',o.id,'kind',o.kind,'direction',case when o.sender=u then 'outgoing' else 'incoming' end,
 'sender',o.sender_name,'recipient',o.recipient_name,'offered',o.offered_card,'requested',o.requested_card,
 'status',case when o.status='pending' and o.expires_at<=now() then 'expired' else o.status end,
 'created_at',o.created_at,'expires_at',o.expires_at,'resolved_at',o.resolved_at)
$$;
revoke all on function suits_trading_private.offer_public(suits_trading_private.offers,uuid) from public,anon,authenticated;

create function public.suits_trading_table(p_action text,p_payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); uname text; target uuid; target_name text;
 offer_id uuid; kind_in text; left_card public.suits_collectible_cards%rowtype; right_card public.suits_collectible_cards%rowtype;
 o suits_trading_private.offers%rowtype; result jsonb; found_owner uuid; page_offset integer;
begin
 select a.screen_name into uname from public.suits_accounts a join auth.users au on au.id=a.user_id where a.user_id=u and au.email_confirmed_at is not null;
 if uname is null then raise exception 'Sign in to a verified SUITS account' using errcode='42501';end if;
 if jsonb_typeof(p_payload)<>'object' then raise exception 'Invalid request';end if;
 if p_action='overview' then
  return jsonb_build_object('me',uname,
   'players',(select coalesce(jsonb_agg(a.screen_name order by lower(a.screen_name)),'[]') from public.suits_accounts a join auth.users au on au.id=a.user_id where a.user_id<>u and au.email_confirmed_at is not null and not suits_trading_private.blocked(u,a.user_id)),
   'offers',(select coalesce(jsonb_agg(suits_trading_private.offer_public(x.item,u) order by x.is_open desc,x.created_at desc),'[]') from (select o1 as item,(o1.status='pending' and o1.expires_at>now()) as is_open,o1.created_at from suits_trading_private.offers o1 where o1.sender=u or o1.recipient=u order by is_open desc,created_at desc limit 150) x));
 elsif p_action='history' then
  if coalesce(p_payload->>'offset','0') !~ '^[0-9]{1,6}$' then raise exception 'Invalid history page';end if;
  page_offset=coalesce(p_payload->>'offset','0')::integer;
  return jsonb_build_object('offers',(select coalesce(jsonb_agg(suits_trading_private.offer_public(x.item,u) order by x.sort_time desc,x.item_id),'[]') from (select o1 as item,coalesce(o1.resolved_at,o1.expires_at) as sort_time,o1.id as item_id from suits_trading_private.offers o1 where (o1.sender=u or o1.recipient=u) and (o1.status<>'pending' or o1.expires_at<=now()) order by sort_time desc,item_id offset page_offset limit 31) x));
 elsif p_action='inventory' then
  select a.user_id,a.screen_name into target,target_name from public.suits_accounts a join auth.users au on au.id=a.user_id where lower(a.screen_name)=lower(left(p_payload->>'player',24)) and au.email_confirmed_at is not null;
  if target is null or target=u or suits_trading_private.blocked(u,target) then raise exception 'Commander unavailable' using errcode='42501';end if;
  return jsonb_build_object('player',target_name,'cards',(select coalesce(jsonb_agg(suits_trading_private.card_public(c) order by c.faction,c.card_position,c.edition,c.serial),'[]') from public.suits_collectible_cards c where c.owner_user_id=target));
 elsif p_action not in ('create','accept','decline','cancel') then raise exception 'Unknown Trading Table action';
 end if;
 -- Small playtest economy: serialize mutating requests to make accepted exchanges and reservations atomic.
 perform pg_advisory_xact_lock(742167,1176);
 update suits_trading_private.offers set status='expired',resolved_at=now() where status='pending' and expires_at<=now();
 if p_action='create' then
  if coalesce(p_payload->>'id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then raise exception 'Invalid offer identifier';end if;
  offer_id=(p_payload->>'id')::uuid;
  select * into o from suits_trading_private.offers where id=offer_id;
  if found then
   if o.sender is distinct from u then raise exception 'Offer unavailable' using errcode='42501';end if;
   return jsonb_build_object('ok',true,'offer',suits_trading_private.offer_public(o,u));
  end if;
  kind_in=p_payload->>'kind';
  if kind_in is null or kind_in not in ('trade','gift') then raise exception 'Select trade or gift';end if;
  select a.user_id,a.screen_name into target,target_name from public.suits_accounts a join auth.users au on au.id=a.user_id where lower(a.screen_name)=lower(left(p_payload->>'recipient',24)) and au.email_confirmed_at is not null;
  if target is null or target=u or suits_trading_private.blocked(u,target) then raise exception 'Commander unavailable' using errcode='42501';end if;
  if (select count(*) from suits_trading_private.offers where sender=u and status='pending')>=20 or (select count(*) from suits_trading_private.offers where sender=u and created_at>now()-interval '1 day')>=50 then raise exception 'Offer limit reached. Cancel an open offer or try later.';end if;
  select * into left_card from public.suits_collectible_cards where card_id=left(p_payload->>'offered',128) and owner_user_id=u;
  if not found then raise exception 'You do not own the offered card' using errcode='42501';end if;
  if exists(select 1 from suits_trading_private.offers where status='pending' and offered_id=left_card.card_id) then raise exception 'This card already has an outgoing offer. Cancel it first.';end if;
  if kind_in='trade' then
   select * into right_card from public.suits_collectible_cards where card_id=left(p_payload->>'requested',128) and owner_user_id=target;
   if not found then raise exception 'The requested card is no longer available';end if;
  elsif nullif(p_payload->>'requested','') is not null then raise exception 'A gift must not request a card';
  end if;
  insert into suits_trading_private.offers(id,sender,recipient,sender_name,recipient_name,kind,offered_id,requested_id,offered_card,requested_card)
  values(offer_id,u,target,uname,target_name,kind_in,left_card.card_id,case when kind_in='trade' then right_card.card_id end,suits_trading_private.card_public(left_card),case when kind_in='trade' then suits_trading_private.card_public(right_card) end)
  returning * into o;
  return jsonb_build_object('ok',true,'offer',suits_trading_private.offer_public(o,u));
 end if;
 if coalesce(p_payload->>'id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then raise exception 'Invalid offer identifier';end if;
 select * into o from suits_trading_private.offers where id=(p_payload->>'id')::uuid for update;
 if not found or (p_action='cancel' and o.sender is distinct from u) or (p_action in ('accept','decline') and o.recipient is distinct from u) then raise exception 'Offer unavailable' using errcode='42501';end if;
 if o.status<>'pending' then
  return jsonb_build_object('ok',o.status=case p_action when 'accept' then 'completed' when 'decline' then 'declined' else 'cancelled' end,'offer',suits_trading_private.offer_public(o,u),'message','Offer is already '||o.status);
 end if;
 if p_action in ('cancel','decline') then
  update suits_trading_private.offers set status=case when p_action='cancel' then 'cancelled' else 'declined' end,resolved_at=now() where id=o.id returning * into o;
  return jsonb_build_object('ok',true,'offer',suits_trading_private.offer_public(o,u));
 end if;
 -- Accept: lock both rows in deterministic order, recheck ownership and eligibility, then move the existing IDs.
 perform 1 from public.suits_collectible_cards where card_id in (o.offered_id,o.requested_id) order by card_id for update;
 select owner_user_id into found_owner from public.suits_collectible_cards where card_id=o.offered_id;
 if o.sender is null or o.recipient is null or found_owner is distinct from o.sender or suits_trading_private.blocked(o.sender,o.recipient) or not exists(select 1 from auth.users where id=o.sender and email_confirmed_at is not null)
  or (o.kind='trade' and not exists(select 1 from public.suits_collectible_cards c where c.card_id=o.requested_id and c.owner_user_id=o.recipient)) then
  update suits_trading_private.offers set status='unavailable',resolved_at=now() where id=o.id returning * into o;
  return jsonb_build_object('ok',false,'message','The card or commander is no longer available. No cards were moved.','offer',suits_trading_private.offer_public(o,u));
 end if;
 update public.suits_collectible_cards set owner_user_id=o.recipient where card_id=o.offered_id;
 if o.kind='trade' then update public.suits_collectible_cards set owner_user_id=o.sender where card_id=o.requested_id;end if;
 perform suits_trading_private.clear_lost_card(o.sender,o.offered_id);
 if o.kind='trade' then perform suits_trading_private.clear_lost_card(o.recipient,o.requested_id);end if;
 update suits_trading_private.offers set status='completed',resolved_at=now() where id=o.id returning * into o;
 -- All offers referencing either now-moved card become stale. Never transfer based on an old owner.
 update suits_trading_private.offers set status='unavailable',resolved_at=now()
 where status='pending' and (offered_id in (o.offered_id,o.requested_id) or requested_id in (o.offered_id,o.requested_id));
 return jsonb_build_object('ok',true,'offer',suits_trading_private.offer_public(o,u));
end $$;
revoke all on function public.suits_trading_table(text,jsonb) from public,anon,authenticated;
grant execute on function public.suits_trading_table(text,jsonb) to authenticated;

-- A registered participant may inspect a currently pending offer's exact cards before consenting.
-- Other collections remain non-writable and private details are never exposed.
create function suits_trading_private.can_inspect_offer_card(p_card_id text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from suits_trading_private.offers o join public.suits_accounts a on a.user_id=auth.uid()
  join auth.users au on au.id=a.user_id
  where au.email_confirmed_at is not null and (o.sender=a.user_id or o.recipient=a.user_id)
  and o.status='pending' and o.expires_at>now() and (o.offered_id=p_card_id or o.requested_id=p_card_id)
  and not suits_trading_private.blocked(o.sender,o.recipient))
$$;
revoke all on function suits_trading_private.can_inspect_offer_card(text) from public,anon,authenticated;

-- Match snapshots keep the exact ID and equipped owner for the lifetime of a match, even after a trade.
create or replace function public.suits_match_collectibles(p_mode text,p_match_id text,p_faction text default null,p_loadout_id text default null)
returns setof public.suits_collectible_cards language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null then raise exception 'Not signed in';end if;
 if p_mode in ('career','competitive','practice') and p_faction is not null and p_match_id ~ '^[0-9a-f-]{36}$' then
  perform suits_collectibles_private.snapshot_cards(u,p_mode,p_match_id,p_faction,p_loadout_id);
 end if;
 return query select c.faction,c.edition,c.serial,c.card_position,s.owner_user_id,c.card_count,c.original_signup_at,c.awarded_at,c.foil_positions,c.foil_awarded_at,c.art_variant,c.card_id
 from suits_collectibles_private.match_card_slots s join public.suits_collectible_cards c using(faction,edition,serial,card_position) where s.mode=p_mode and s.match_id=p_match_id and s.owner_user_id=u order by c.card_position;
end $$;

-- Old builds must not mistake a partly transferred print run for a single owned deck.
alter policy "Players can read their own collectible decks" on public.suits_collectible_decks using(
 owner_user_id=(select auth.uid()) and card_count=(select count(*) from public.suits_collectible_cards c where c.owner_user_id=(select auth.uid()) and (c.faction,c.edition,c.serial)=(suits_collectible_decks.faction,suits_collectible_decks.edition,suits_collectible_decks.serial))
);
create or replace function public.suits_card_legacy(p_faction text,p_edition smallint,p_serial integer,p_position smallint)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d record; result jsonb; stats jsonb; provenance jsonb; recent jsonb;
begin
 select * into d from public.suits_collectible_cards where faction=p_faction and edition=p_edition and serial=p_serial and card_position=p_position and (owner_user_id=(select auth.uid()) or suits_trading_private.can_inspect_offer_card(card_id));
 if not found or p_position is null or p_position not between 1 and d.card_count then raise exception 'Card unavailable' using errcode='42501';end if;
 with legacy as (
  select * from suits_collectibles_private.card_legacy_rounds where (faction,edition,serial,card_position)=(p_faction,p_edition,p_serial,p_position)
 ), groups as (select unnest(array['pvp','solo']) as grp),
 classified as (select *,case when mode in ('warfare','tables') then 'pvp' else 'solo' end grp from legacy),
 usage as (
  select grp,ability,count(distinct case when ability in ('zombify','illegal-upgrade') then mode||':'||match_id else mode||':'||match_id||':'||round_no end) as uses
  from classified cross join lateral unnest(abilities) ability group by grp,ability
 ), summary as (
  select g.grp,jsonb_build_object('deployments',count(c.match_id) filter(where c.deployed),'matches',count(distinct (c.mode,c.match_id)) filter(where c.deployed),
   'wins',count(distinct (c.mode,c.match_id)) filter(where c.deployed and c.outcome='win'),'losses',count(distinct (c.mode,c.match_id)) filter(where c.deployed and c.outcome='loss'),
   'draws',count(distinct (c.mode,c.match_id)) filter(where c.deployed and c.outcome='draw'),'combatValue',coalesce(sum(c.combat_value),0),
   'roundFinishers',count(*) filter(where c.round_finisher),'finalBlows',count(*) filter(where c.final_blow),'combosCompleted',count(*) filter(where c.combo_completed),'comebackWins',count(*) filter(where c.comeback_win),
   'abilities',coalesce((select jsonb_agg(jsonb_build_object('ability',u.ability,'uses',u.uses) order by u.uses desc,u.ability) from usage u where u.grp=g.grp),'[]')) as value
  from groups g left join classified c on c.grp=g.grp group by g.grp
 )
 select jsonb_object_agg(grp,value) into stats from summary;
 select coalesce(jsonb_agg(jsonb_build_object('owner',owner_name,'kind',event_kind,'at',recorded_at) order by sequence),'[]') into provenance
 from suits_collectibles_private.card_provenance where (faction,edition,serial,card_position)=(p_faction,p_edition,p_serial,p_position);
 select coalesce(jsonb_agg(to_jsonb(x) order by x.recorded_at desc),'[]') into recent from (
  select mode,round_no,recorded_at,round_finisher,final_blow,combo_completed,comeback_win,abilities from suits_collectibles_private.card_legacy_rounds
  where (faction,edition,serial,card_position)=(p_faction,p_edition,p_serial,p_position)
  and (round_finisher or final_blow or combo_completed or comeback_win or cardinality(abilities)>0) order by recorded_at desc,round_no desc limit 12
 ) x;
 select jsonb_build_object('stats',stats,'provenance',provenance,'milestones',recent,'currentOwner',(select screen_name from public.suits_accounts where user_id=d.owner_user_id),
 'knownDeployments',(select count(*) from (
 select mode,match_id,round_no from suits_collectibles_private.card_legacy_rounds where (faction,edition,serial,card_position)=(p_faction,p_edition,p_serial,p_position) and deployed
 union select mode,match_id,round_no from public.suits_collectible_card_events where (faction,edition,serial,card_position)=(p_faction,p_edition,p_serial,p_position)
 ) all_deployments),
 'observedDeployments',(select count(*) from (select distinct mode,match_id,round_no from public.suits_collectible_card_events where (faction,edition,serial,card_position)=(p_faction,p_edition,p_serial,p_position)) x),
 'observedRecent',(select coalesce(jsonb_agg(to_jsonb(x) order by x.recorded_at desc),'[]') from (select mode,round_no,recorded_at from public.suits_collectible_card_events where (faction,edition,serial,card_position)=(p_faction,p_edition,p_serial,p_position) order by recorded_at desc limit 12) x)) into result;
 return result;
end $$;
revoke all on function public.suits_card_legacy(text,smallint,integer,smallint) from public,anon,authenticated;
grant execute on function public.suits_card_legacy(text,smallint,integer,smallint) to authenticated;


-- The previous equipped owner can still record a deployment for an immutable match snapshot.
-- The authoritative match legacy remains separate from client observations.
create function public.suits_card_observation_allowed(p_faction text,p_edition smallint,p_serial integer,p_position smallint,p_mode text,p_match text)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (
 exists(select 1 from suits_collectibles_private.match_card_slots s where s.owner_user_id=auth.uid() and s.mode=p_mode and s.match_id=p_match and (s.faction,s.edition,s.serial,s.card_position)=(p_faction,p_edition,p_serial,p_position))
 or (not exists(select 1 from suits_collectibles_private.match_card_slots s where s.owner_user_id=auth.uid() and s.mode=p_mode and s.match_id=p_match)
 and exists(select 1 from public.suits_collectible_cards c where c.owner_user_id=auth.uid() and (c.faction,c.edition,c.serial,c.card_position)=(p_faction,p_edition,p_serial,p_position)))
 )
$$;
revoke all on function public.suits_card_observation_allowed(text,smallint,integer,smallint,text,text) from public,anon,authenticated;
grant execute on function public.suits_card_observation_allowed(text,smallint,integer,smallint,text,text) to authenticated;
alter policy "Append current owned card observations" on public.suits_collectible_card_events with check(
 owner_user_id=(select auth.uid()) and public.suits_card_observation_allowed(faction,edition,serial,card_position,mode,match_id)
);

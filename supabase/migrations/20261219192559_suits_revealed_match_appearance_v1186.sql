-- A display-only projection of the authoritative battlefield. Never return a player's
-- hand, deck order, entire collection, private attributes or unseen loadout slots.
create schema if not exists suits_appearance_private;
revoke all on schema suits_appearance_private from public, anon, authenticated;
grant usage on schema suits_appearance_private to authenticated;
create or replace function suits_appearance_private.revealed_cards(p_mode text,p_match_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  viewer uuid:=auth.uid(); st jsonb; ver integer; roster jsonb;
  result jsonb:='[]'::jsonb; seat jsonb; owner_seat jsonb; token jsonb;
  idx integer; pos integer; raw integer; rank integer; owner_id uuid;
  seat_id uuid; owner_faction text; swap jsonb; ambiguous boolean; appearance jsonb;
begin
  if viewer is null or p_match_id is null then return null; end if;
  if p_mode='warfare' then
    select m.state,m.version,
      jsonb_build_array(m.state->'players'->0||jsonb_build_object('id',m.p1),
                        m.state->'players'->1||jsonb_build_object('id',m.p2))
      into st,ver,roster
    from public.suits_pvp_matches m
    where m.id=p_match_id and viewer in(m.p1,m.p2) and m.status in ('active','finished');
  elsif p_mode='tables' then
    select m.state,m.version,m.state->'players' into st,ver,roster
    from public.suits_table_matches m
    where m.id=p_match_id and m.status in ('active','finished')
      and jsonb_typeof(m.state->'players')='array'
      and exists(select 1 from jsonb_array_elements(m.state->'players') p where p->>'id'=viewer::text);
  else return null;
  end if;
  if st is null or jsonb_typeof(roster) is distinct from 'array' then return null; end if;
  swap:=st->'infiltrationSwap';
  for seat,idx in select x,(n-1)::integer from jsonb_array_elements(roster) with ordinality t(x,n) loop
    if jsonb_typeof(seat->'played') is distinct from 'array' then continue; end if;
    seat_id:=(seat->>'id')::uuid;
    for token,pos in select x,(n-1)::integer from jsonb_array_elements(seat->'played') with ordinality t(x,n) loop
      if jsonb_typeof(token) is distinct from 'number' or token::text !~ '^-?[0-9]{1,9}$' then continue; end if;
      raw:=token::text::integer;
      rank:=suits_collectibles_private.legacy_rank(raw);
      if rank is null then continue; end if;
      owner_id:=seat_id;
      if p_mode='warfare' and jsonb_typeof(swap)='object' and
         ((swap->>'side'=idx::text and swap->>'ownSlot'=pos::text) or
          (swap->>'side'<>idx::text and swap->>'enemySlot'=pos::text)) then
        owner_id:=(roster->(1-idx)->>'id')::uuid;
      elsif p_mode='tables' and jsonb_typeof(seat->'owners')='array' then
        owner_id:=coalesce((seat->'owners'->>pos)::uuid,seat_id);
      end if;
      select x into owner_seat from jsonb_array_elements(roster) x where x->>'id'=owner_id::text;
      if not found then continue; end if;
      owner_faction:=owner_seat->>'faction';
      if suits_collectibles_private.legacy_origin(raw,owner_faction) is distinct from owner_faction then continue; end if;
      -- Annex tokens don't encode an original account when factions match. Do not
      -- falsely attribute an ambiguous transferred collectible to another player.
      if raw<=-1000000 then
        if p_mode='warfare' then
          ambiguous:=exists(select 1 from jsonb_array_elements(coalesce(st->'universalEvents','[]')) e
            where e->>'kind'='annex' and coalesce(e->>'miss','false')<>'true');
        else
          ambiguous:=exists(select 1 from jsonb_array_elements(coalesce(st->'abilityEvents','[]')) e
            where e->>'kind'='annex' and e->>'round'=st->>'round'
              and seat_id::text in(e->>'actor',e->>'target'));
        end if;
        if ambiguous then continue; end if;
      end if;
      select jsonb_build_object('faction',c.faction,'edition',c.edition,'serial',c.serial,
        'card_position',c.card_position,'card_count',c.card_count,'owner_user_id',s.owner_user_id,
        'foil_positions',c.foil_positions,'art_variant',c.art_variant,'card_id',c.card_id)
      into appearance
      from suits_collectibles_private.match_card_slots s
      join public.suits_collectible_cards c using(faction,edition,serial,card_position)
      where s.mode=p_mode and s.match_id=p_match_id::text and s.owner_user_id=owner_id
        and s.faction=owner_faction and s.card_position=case when rank=14 then 1 else rank end;
      if found then result:=result||jsonb_build_array(jsonb_build_object(
        'seat',seat_id,'slot',pos,'rank',raw,'appearance',appearance)); end if;
    end loop;
  end loop;
  return jsonb_build_object('version',ver,'round',(st->>'round')::integer,'slots',result);
end $$;
revoke all on function suits_appearance_private.revealed_cards(text,uuid) from public, anon, authenticated;
grant execute on function suits_appearance_private.revealed_cards(text,uuid) to authenticated;
create or replace function public.suits_revealed_match_collectibles(p_mode text,p_match_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select suits_appearance_private.revealed_cards(p_mode,p_match_id)
$$;
revoke all on function public.suits_revealed_match_collectibles(text,uuid) from public, anon, authenticated;
grant execute on function public.suits_revealed_match_collectibles(text,uuid) to authenticated;

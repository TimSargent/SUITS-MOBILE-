create or replace function suits_collectibles_private.snapshot_online_cards() returns trigger language plpgsql security definer set search_path='' as $$
declare p jsonb; challenger_deck text;
begin
 if new.status<>'active' then return new;end if;
 if tg_table_name='suits_pvp_matches' then
 if tg_op='UPDATE' and old.status='pending' then challenger_deck=old.state->>'deckId';end if;
 perform suits_collectibles_private.snapshot_cards(new.p1,'warfare',new.id::text,new.state->'players'->0->>'faction',challenger_deck);
 perform suits_collectibles_private.snapshot_cards(new.p2,'warfare',new.id::text,new.state->'players'->1->>'faction');
 else
 for p in select value from jsonb_array_elements(new.state->'players') loop
 perform suits_collectibles_private.snapshot_cards((p->>'id')::uuid,'tables',new.id::text,p->>'faction');
 end loop;
 end if;
 return new;
end $$;

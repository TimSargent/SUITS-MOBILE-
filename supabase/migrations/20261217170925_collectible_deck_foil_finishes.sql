alter table public.suits_collectible_decks
 add column foil_positions smallint[] not null default '{}'::smallint[],
 add column foil_awarded_at timestamptz,
 add constraint suits_collectible_decks_foil_positions_check check (
  foil_positions <@ array[1,11,12,13]::smallint[] and array_position(foil_positions,null) is null
  and (cardinality(foil_positions)=0)=(foil_awarded_at is null)
  and (cardinality(foil_positions)=0 or faction='Diamonds')
 );
comment on column public.suits_collectible_decks.foil_positions is 'Server-awarded foil finishes for supported card positions; base card IDs remain permanent.';
comment on column public.suits_collectible_decks.foil_awarded_at is 'Timestamp of cosmetic foil award on this deck.';

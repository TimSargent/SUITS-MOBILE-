-- Permit Predator in solo results; online match rules and authorization are unchanged.
alter table public.suits_matches
  drop constraint suits_matches_faction_check,
  drop constraint suits_matches_opponent_check,
  add constraint suits_matches_faction_check check (
    faction in ('Diamonds','Verd','Afton Down','Boffin','Alien Collective','Predator')
  ),
  add constraint suits_matches_opponent_check check (
    opponent in ('Diamonds','Verd','Afton Down','Boffin','Alien Collective','Predator')
  );

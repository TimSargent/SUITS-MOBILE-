// Presentation name only. The persisted faction identifier remains Predator.
export const displayFaction=f=>f==='Predator'||f==='Gladiators'?'The Vanguards':f;
export const displayFactionText=s=>String(s??'').replace(/\bGladiators\b/g,'The Vanguards').replace(/\bGladiator\b/g,'Vanguard');

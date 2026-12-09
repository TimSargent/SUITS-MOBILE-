export function renderPassives(){
 const entries=[['Second Chance','Trade a 2 from your hand to recover a card your opponent just made you discard.','Solo · No CP'],['Systems Sabotage','Boffin: discard a 2 through Advanced Recon and optionally pay 3 CP. After deployment, the opponent must choose one deployed card to discard. The Vanguards are protected.','Solo · Boffin · Optional 3 CP']];
 return {profile:'Second Chance and Systems Sabotage available from the first match.',arsenal:entries.map(([name,description,scope])=>'<article class="passive-card"><div class="row"><b>'+name+'</b><span class="passive-status" data-unlocked="true">Available</span></div><p>'+description+'</p><small>'+scope+'</small></article>').join('')};
}

// Paired-seed comparison: same initial deals, XP and opponent mix, different
// STRATOS policies. The tactical player is a heuristic proxy, not real users.
import {simulateSolo} from './simulate-solo-xp.mjs';
import {DECK_FACTIONS} from '../deck-loadouts-v1156.mjs';
import * as previous from '../solo-stratos-v1230.mjs';
import * as proposed from '../solo-stratos-v1231.mjs';
const [count='5',xp='10000',mode='career',player='tactical']=process.argv.slice(2);
const totals=()=>({games:0,wins:0,losses:0,draws:0,hp:0,enemyHp:0,rounds:0});
const result={before:totals(),after:totals(),opponents:{}};
for(const [j,opponent] of DECK_FACTIONS.entries()){
  const row=result.opponents[opponent]={before:totals(),after:totals()};
  for(const [i,faction] of DECK_FACTIONS.entries())for(let k=0;k<Number(count);k++){
    const seed=Math.imul(1+i*6+j+k*36,2654435761)>>>0;
    for(const [label,policy] of [['before',previous],['after',proposed]]){
      const game=simulateSolo({faction,opponent,mode,player,style:'veteran',xp:Number(xp),seed,policy});
      for(const t of [row[label],result[label]]){
        t.games++;t[game.winner===0?'wins':game.winner===1?'losses':'draws']++;
        t.hp+=game.hp[0];t.enemyHp+=game.hp[1];t.rounds+=game.round;
      }
    }
  }
  console.log(opponent,JSON.stringify(row));
}
console.log(JSON.stringify({count:Number(count),xp:Number(xp),mode,player,...result}));

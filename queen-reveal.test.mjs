import test from 'node:test';
import assert from 'node:assert/strict';
import {queenRevealOutcome} from './queen-reveal-v1076.mjs';
const alien='Alien Collective';
const match=(phase,faction,winner)=>({phase,players:[{faction},{faction:alien}],winner});
test('winning and losing Alien solo matches use their actual match outcome',()=>{
 assert.equal(queenRevealOutcome(match('end',alien,0)),'victory');
 assert.equal(queenRevealOutcome(match('end',alien,1)),'defeat');
});
test('draws, other player factions and nonterminal rounds keep the normal flow',()=>{
 for(const row of [match('end',alien,-1),match('end','Verd',0),match('resolve',alien,1),null])assert.equal(queenRevealOutcome(row),null);
});

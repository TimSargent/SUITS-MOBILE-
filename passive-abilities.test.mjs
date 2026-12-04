import test from 'node:test';
import assert from 'node:assert/strict';
import {passiveAbilities,renderPassives} from './passive-abilities-v1041.mjs';
test('partial Career progress matches across Arsenal and Profile',()=>{
 const p={history:[{mode:'career',outcome:'draw'},{mode:'career',outcome:'loss'},{mode:'competitive',outcome:'win'}]};
 assert.deepEqual(passiveAbilities(p).map(a=>[a.id,a.completed,a.unlocked]),[['second-chance',2,false]]);
 const v=renderPassives(p);assert.match(v.profile,/2 \/ 3 Career matches/);assert.match(v.arsenal,/<progress max="3" value="2">/);
});
test('unlocked state does not depend on a faction or spendable XP',()=>{
 const v=renderPassives({preferredFaction:'Diamonds',spendable:0,secondChanceProgress:3,history:[]});
 assert.match(v.arsenal,/Unlocked · Always on/);
 assert.match(v.arsenal,/Solo · No CP/);
 assert.doesNotMatch(v.arsenal,/<progress/);
 assert.equal(v.profile,'Second Chance unlocked.');
});

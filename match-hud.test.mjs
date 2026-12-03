import test from 'node:test';
import assert from 'node:assert/strict';
import {teamClass,healthMeter,updateHealthMeter,healthPercent,isCriticalHp} from './match-hud-v1016.mjs';

test('perspective always determines the team color, not the faction or seat',()=>{
 assert.equal(teamClass(false),'suits-team-player');
 assert.equal(teamClass(true),'suits-team-enemy');
});

test('initial meter renders critical color at five life, but not six',()=>{
 assert.match(healthMeter(15,15,'hp-bar-0'),/id="hp-bar-0".*data-critical="false".*width:100%/);
 assert.match(healthMeter(6,15),/aria-valuenow="6".*data-critical="false".*width:40%/);
 assert.match(healthMeter(5,15),/aria-valuenow="5".*data-critical="true".*width:33/);
 assert.equal(isCriticalHp(0),true);
 assert.equal(healthPercent(-3,15),0);
 assert.equal(healthPercent(20,15),100);
});

test('live meter flips to critical at five then returns to its team color after healing',()=>{
 const attributes={};
 const fill={style:{},dataset:{},parentElement:{setAttribute:(key,value)=>{attributes[key]=value}}};
 updateHealthMeter(fill,5,10);
 assert.deepEqual(fill.dataset,{critical:'true'});
 assert.equal(fill.style.width,'50%');
 assert.equal(attributes['aria-valuenow'],'5');
 updateHealthMeter(fill,7,10);
 assert.deepEqual(fill.dataset,{critical:'false'});
 assert.equal(fill.style.width,'70%');
 assert.equal(attributes['aria-valuenow'],'7');
});

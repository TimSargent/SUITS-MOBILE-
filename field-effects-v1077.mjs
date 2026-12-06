import {factionColor} from './battle-ui-v1029.mjs';
import {fieldEffects} from './field-effect-rules-v1076.mjs';
const effectNames={'+4':'OVERCLOCK','+2':'MUTATION','2×':'SINGULARITY','SWAP':'INFILTRATION','GROW':'OVERGROWTH','MATCH':'HARMONY','RUN':'SMALL STRAIGHT','BLOOM':'SPORE BLOOM','PROTOCOL':'COUNTDOWN PROTOCOL','ALL IN':'ALL IN','QUEEN':'QUEEN','SWARM':'SWARM','HIVE':'HIVE','APEX':'APEX EVOLUTION','OFFENSIVE':'FULL OFFENSIVE'};
const numericEffects=new Set(['+4','+2','2×']);
export function decorateFieldCard(html,s,i,k,resolved=false){
 const tags=(s.fieldEffects?.[i]?.[k]??fieldEffects(s,i,k,resolved)).filter(t=>Object.hasOwn(effectNames,t));if(!tags.length)return html;
 const color=factionColor(s.players[i].faction);
 const modifiers=tags.flatMap(t=>numericEffects.has(t)?[t]:t==='APEX'?['+3']:[]);
 const names=tags.map(t=>effectNames[t]||t);
 const compact=names.length>1||names.some(n=>n.length>14);
 const label=names.join(' · ');
 const badge='<span class="field-effect-orbit" aria-hidden="true"></span>'+(modifiers.length?'<span class="field-effect-number">'+modifiers.join(' ')+'</span>':'')+'<span class="field-effect-tag'+(compact?' field-effect-compact':'')+'" title="'+label+'" aria-label="Active effects: '+label+'">'+label+'</span>';
 return html.replace('class="card ','style="--effect-color:'+color+'" class="card field-effect ').replace('</button>',badge+'</button>');
}

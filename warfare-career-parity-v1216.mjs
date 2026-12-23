// Presentation only. The online adapter remains authoritative for all choices and deadlines.
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const valid=(array,index)=>Array.isArray(array)&&Number.isInteger(index)&&index>=0&&index<array.length;
export function reconSelection(s,me,enemy,own){
 const r=s?.clock?.stage==='recon'?s.recon:null,hand=s?.players?.[me]?.hand;
 const enemyIndex=r&&valid(r.enemyHand,enemy)?enemy:null;
 const ownIndex=enemyIndex!==null&&valid(hand,own)?own:null;
 const ready=enemyIndex!==null&&ownIndex!==null;
 return {enemy:enemyIndex,own:ownIndex,ready,enemyRank:enemyIndex===null?null:r.enemyHand[enemyIndex],ownRank:ownIndex===null?null:hand[ownIndex],sabotage:!!(ready&&r.canSabotage&&hand[ownIndex]===2)};
}
export function reconPayload(s,me,enemy,own,sabotage=false){
 const x=reconSelection(s,me,enemy,own);
 if(!x.ready||sabotage&&!x.sabotage)return null;
 return {enemyRank:x.enemyRank,ownRank:x.ownRank,sabotage:!!sabotage};
}
export function roundReview(result,me,previousLife){
 const r=result??{},order=[me,1-me],n=x=>Number.isFinite(Number(x))?Number(x):0;
 const scores=order.map(i=>n(r.scores?.[i])),life=order.map(i=>n(r.life?.[i])),blocked=order.map(i=>n(r.blocked?.[i]));
 const before=order.map((i,k)=>Number.isFinite(previousLife?.[i])?previousLife[i]:null);
 const damage=order.map((i,k)=>before[k]===null?Math.min(Math.max(0,15-life[k]),Math.max(0,n(r.damage?.[i])+n(r.allIn?.forfeitHp?.[i]))):Math.max(0,before[k]-life[k]));
 const delta=(scores[0]-scores[1])*(r.warp?-1:1),title=life.every(x=>x===0)?'Double knockout':r.allIn?.failed?.[me]?'All In failed':delta===0?'Engagement tied':delta>0?'Engagement won':'Engagement lost';
 const rows=[['Cards','base'],['Faction','faction'],['CP ability','upgrade'],...(r.details?.some(d=>d.smallStraight)?[['Small Straight','smallStraight']]:[]),...(r.allIn?[['All In','allIn']]:[]),['Total','total']];
 const cells=rows.map(([label,key])=>'<tr><td>'+label+'</td>'+order.map(i=>{const v=n(r.details?.[i]?.[key]);return '<td>'+(['faction','upgrade','smallStraight','allIn'].includes(key)&&v>0?'+':'')+v+'</td>'}).join('')+'</tr>').join('');
 const known=before.map(x=>x!==null);
 const summary=(r.warp?'Warp World · lowest score wins · ':'')+(delta===0?'Equal scores':Math.abs(delta)+'-point margin')+' · '+(damage.every(x=>!x)?'No HP lost':damage.map((d,i)=>d?(i?'Enemy':'You')+(known[i]?' −'+d+' HP':' · '+d+' recorded damage'):'').filter(Boolean).join(' / '));
 return {scores,life,damage,blocked,known,title,markup(abilities,detail=''){
  return '<div class="quick-debrief"><h2>'+title+'</h2><table class="combat-math compact-math"><thead><tr><th>Score</th><th>You</th><th>Enemy</th></tr></thead><tbody>'+cells+'</tbody></table><div class="compact-abilities"><span>You: '+escape(abilities[0]||'—')+'</span><span>Enemy: '+escape(abilities[1]||'—')+'</span></div><div class="compact-damage"><b>'+escape(summary)+'</b><div class="compact-hp">'+life.map((hp,i)=>'<span>'+(i?'Enemy':'You')+' <strong>'+(before[i]===null?'':before[i]+' → ')+hp+' HP</strong></span>').join('')+'</div></div><details class="combat-explain"><summary>Why these scores?</summary>'+detail+'</details></div>';
 }};
}
export function damageMarkup(amount,blocked,draw,known=true){
 if(amount>0)return '<div class="damage-fx"><div data-resolve-damage="'+Number(amount)+'">−'+Number(amount)+'</div><small>'+(known?'HP LOST':'RECORDED DAMAGE')+(blocked?' · '+Number(blocked)+' BLOCKED':'')+'</small></div>';
 if(blocked>0||draw)return '<div class="damage-fx neutral"><div>0</div><small>'+(blocked?Number(blocked)+' DAMAGE BLOCKED':'NO DAMAGE')+'</small></div>';
 return '';
}

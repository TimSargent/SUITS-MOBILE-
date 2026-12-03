export function healthPercent(hp,maxHp){
 return Math.min(100,Math.max(0,Number(hp)/Math.max(1,Number(maxHp))*100));
}
export function isCriticalHp(hp){return Number(hp)<=5}
export function teamClass(enemy){return enemy?'suits-team-enemy':'suits-team-player'}
export function healthMeter(hp,maxHp,id=''){
 return '<div class="bar suits-team-meter" role="meter" aria-label="Life" aria-valuemin="0" aria-valuemax="'+maxHp+'" aria-valuenow="'+hp+'"><i'+(id?' id="'+id+'"':'')+' class="suits-team-fill" data-critical="'+isCriticalHp(hp)+'" style="width:'+healthPercent(hp,maxHp)+'%"></i></div>';
}
export function updateHealthMeter(el,hp,maxHp){
 if(!el)return;
 el.style.width=healthPercent(hp,maxHp)+'%';
 el.dataset.critical=String(isCriticalHp(hp));
 el.parentElement?.setAttribute('aria-valuenow',String(hp));
}

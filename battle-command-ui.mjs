// Shared in-match Command Center controls. Career, Warfare and Tables can supply their own authoritative state.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function commandChoice({id,name,cost,desc,baseCost,fogSurcharge,selected=false,disabled=false,action='buy:'+id}){
 return '<button type="button" class="'+(selected?'selected':'')+'" data-action="'+esc(action)+'" '+(disabled?'disabled':'')+' aria-pressed="'+selected+'"><span class="choice-row"><b>'+esc(name)+'</b><span class="price">'+(fogSurcharge?'<s class="fog-old-price">'+esc(baseCost)+'</s> ':'')+esc(cost)+' CP'+(selected?' ✓':'')+'</span></span><small>'+esc(desc)+'</small></button>';
}
export function commandFooter({cp,choice,disabled=false,error='',action='next'}){
 return '<div class="shop-footer">'+(error?'<p role="alert" class="command-error">'+esc(error)+'</p>':'')+'<small>Remaining after confirmation: '+esc(cp-(choice?.cost||0))+' CP</small><button type="button" class="primary" data-action="'+esc(action)+'" '+(disabled?'disabled':'')+'>'+(choice?'Confirm '+esc(choice.name)+' &amp; continue':'Save CP &amp; continue')+'</button></div>';
}

// Persistent accessible disclosure. CSS grid controls both expansion and collapse.
export function disclosureMarkup({kind,id,title,meta='',body,open=false}){
 return '<section class="'+kind+' release-disclosure'+(open?' expanded':'')+'"><button class="release-toggle" type="button" data-disclosure="'+kind+'" aria-expanded="'+open+'" aria-controls="'+id+'"><span class="release-arrow" aria-hidden="true">›</span><span class="release-title">'+title+'</span>'+(meta?'<span class="release-meta">'+meta+'</span>':'')+'</button><div class="release-drawer" id="'+id+'" aria-hidden="'+!open+'" '+(open?'':'inert')+'><div class="release-clip"><div class="release-content">'+body+'</div></div></div></section>';
}
export function setDisclosure(panel,open){
 if(!panel)return;
 const b=panel.querySelector('.release-toggle'),drawer=panel.querySelector('.release-drawer');
 if(!b||!drawer)return;
 // Prevent focus from becoming trapped in a closing drawer.
 if(!open&&drawer.contains?.(globalThis.document?.activeElement))b.focus({preventScroll:true});
 b.setAttribute('aria-expanded',String(open));drawer.setAttribute('aria-hidden',String(!open));drawer.inert=!open;panel.classList.toggle('expanded',open);
}

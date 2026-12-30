// Display preference only. Never changes game state, card identities, or collector assets.
export const CARD_PRINT_KEY='suits.card.print';
export const LARGE_PRINT_SCALE=1.75;
export function readCardPrint(storage){
 try{return storage?.getItem(CARD_PRINT_KEY)==='large'?'large':'standard'}catch{return 'standard'}
}
export function installCardPrintPreference({doc=document,win=window,storage,previewMarkup}={}){
 if(storage===undefined)try{storage=win.localStorage}catch{}
 const root=doc.documentElement,group=doc.getElementById('card-print-size'),preview=doc.getElementById('card-print-preview');
 if(preview&&previewMarkup)preview.innerHTML=previewMarkup();
 const options=group?[...group.querySelectorAll('input[type=radio]')]:[];
 let mode=readCardPrint(storage);
 const apply=next=>{
  mode=next==='large'?'large':'standard';
  root.dataset.cardPrint=mode;
  for(const option of options)option.checked=option.value===mode;
 };
 const set=next=>{
  apply(next);
  try{storage?.setItem(CARD_PRINT_KEY,mode)}catch{}
 };
 for(const option of options)option.addEventListener('change',()=>{if(option.checked)set(option.value)});
 win.addEventListener('storage',event=>{if(event.key===CARD_PRINT_KEY||event.key===null)apply(readCardPrint(storage))});
 win.addEventListener('pageshow',event=>{if(event.persisted&&storage)apply(readCardPrint(storage))});
 apply(mode);
 return {set,get:()=>mode};
}

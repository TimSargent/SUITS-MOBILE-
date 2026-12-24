/* Responsive presentation only. No game actions bypass the existing UI handlers. */
import {deckAbilityDescription} from './deck-ability-descriptions-v1164.mjs?v=1202';
const finite=n=>typeof n==='number'&&Number.isFinite(n);
export function platformLayout({width,height,touch=false,gamepad=false,handheld=false,tablet=false}){
 if(width<600||height<580)return 'compact';
 const landscape=width/height>=1.2;
 if(landscape&&width>=900&&width<=1440&&height<=900&&!tablet&&(gamepad||handheld))return 'handheld';
 if(landscape&&width>=1100&&!tablet&&(!touch||width>1440))return 'desktop';
 return 'tablet';
}
// Only public results and the local user's equipped/observed options enter this view.
export function engagementSummary(result,own=0,enemy=1){
 const round=result?.round,a=result?.scores?.[own],b=result?.scores?.[enemy];
 if(!Number.isInteger(round)||round<1||!finite(a)||!finite(b))return null;
 const delta=(a-b)*(result.warp?-1:1);
 return {round,own:a,enemy:b,outcome:delta===0?'DRAW':delta>0?'WIN':'LOSS',
  ownDamage:finite(result.damage?.[own])?result.damage[own]:null,enemyDamage:finite(result.damage?.[enemy])?result.damage[enemy]:null};
}
export function mergeEngagements(previous,results,own=0,enemy=1){
 const next=new Map(previous.map(r=>[r.round,r]));
 for(const r of results){const row=engagementSummary(r,own,enemy);if(row)next.set(row.round,row)}
 return [...next.values()].sort((a,b)=>a.round-b.round).slice(-20);
}
export function pressedEdges(previous,current){return current.map((v,i)=>!!v&&!previous[i])}
const states=new WeakMap();
const make=(tag,cls='',text='')=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=='')e.textContent=text;return e};
const show=e=>!!e&&e.isConnected&&e.getClientRects().length>0&&!e.closest('[hidden],[inert]')&&getComputedStyle(e).visibility!=='hidden';
const dialogOpen=()=>[...document.querySelectorAll('dialog[open]')].filter(show).at(-1);
const actionable=e=>show(e)&&!e.disabled&&e.getAttribute('aria-disabled')!=='true';
function connectedPads(){try{return Array.from(navigator.getGamepads?.()??[]).filter(p=>p?.connected)}catch{return []}}
function setLayout(){
 const value=platformLayout({width:innerWidth,height:innerHeight,touch:matchMedia('(pointer:coarse)').matches||matchMedia('(any-pointer:coarse)').matches,gamepad:connectedPads().length>0,handheld:/Steam Deck|SteamDeck/i.test(navigator.userAgent),tablet:/iPad/i.test(navigator.userAgent)||(/Mac/i.test(navigator.platform)&&navigator.maxTouchPoints>1)});
 document.body.dataset.suitsLayout=value;document.body.dataset.suitsOrientation=innerWidth>innerHeight?'landscape':'portrait';return value;
}
let installed=false;
function installEnvironment(){
 if(installed)return;installed=true;setLayout();
 addEventListener('resize',setLayout,{passive:true});
 addEventListener('orientationchange',setLayout,{passive:true});
 addEventListener('gamepadconnected',setLayout);
 addEventListener('gamepaddisconnected',setLayout);
 matchMedia('(pointer:coarse)').addEventListener?.('change',setLayout);
}
function ensureState(root){
 if(states.has(root))return states.get(root);installEnvironment();
 const st={root,key:null,history:[],abilities:[],selected:null,padPrevious:[],focusedKey:null,active:false,raf:0,inspect:null};
 // Select only visible, enabled existing UI controls. No engine or network access.
 const targets=()=>{const modal=dialogOpen(),scope=modal||root;return [...scope.querySelectorAll('button:not([disabled]),summary,select,input:not([disabled]),a[href]')].filter(actionable)};
 const identity=e=>e?.dataset.inspectKey||e?.dataset.action&&('action:'+e.dataset.action+':'+(e.dataset.value||''))||e?.dataset.rank&&('rank:'+e.dataset.rank)||e?.id||null;
 function choose(e){if(!e)return;root.querySelectorAll('.platform-controller-focus').forEach(x=>x.classList.remove('platform-controller-focus'));document.querySelectorAll('dialog .platform-controller-focus').forEach(x=>x.classList.remove('platform-controller-focus'));e.classList.add('platform-controller-focus');st.selected=e;st.focusedKey=identity(e);e.focus({preventScroll:true});e.scrollIntoView({block:'nearest',inline:'nearest'});}
 function current(){const t=targets();return t.includes(st.selected)?st.selected:t.find(e=>identity(e)&&identity(e)===st.focusedKey)||t.find(e=>e.matches('.hand button.card,.table-hand-fixed button.card'))||t[0]}
 function navigate(dx,dy){const nodes=targets(),from=current();if(!from)return;if(!st.selected?.isConnected){choose(from);return}
  const rect=from.getBoundingClientRect(),x=rect.x+rect.width/2,y=rect.y+rect.height/2;
  const candidates=nodes.filter(e=>e!==from).map(e=>{const r=e.getBoundingClientRect(),a=r.x+r.width/2-x,b=r.y+r.height/2-y,forward=dx?a*dx:b*dy,cross=dx?Math.abs(b):Math.abs(a);return {e,forward,d:Math.hypot(a,b)+cross*1.7}}).filter(v=>v.forward>3).sort((a,b)=>a.d-b.d);
  choose(candidates[0]?.e||from);
 }
 st.restore=()=>{if(st.active&&show(root)&&document.body.dataset.suitsLayout==='handheld'&&connectedPads().length&&!dialogOpen()&&(!st.selected?.isConnected||!actionable(st.selected)))choose(current())};
 function activate(){const e=current();if(e&&actionable(e)){choose(e);e.click()}}
 function back(){const inspector=document.querySelector('dialog.card-inspector[open]');if(inspector){inspector.dispatchEvent(new Event('cancel',{cancelable:true}));return}const d=dialogOpen();if(d){const close=d.querySelector('.card-inspect-close,[data-action="cancelprep"],[data-action="cancel-prep"],button[aria-label="Close"]');if(actionable(close))close.click();else if(typeof d.requestClose==='function')d.requestClose();else d.dispatchEvent(new Event('cancel',{cancelable:true}));return}
  st.selected?.classList.remove('platform-controller-focus');st.selected=null;st.focusedKey=null;
 }
 function inspect(){const e=current();if(e?.dataset.inspectKey&&typeof st.inspect==='function')st.inspect(e.dataset.inspectKey)}
 function onKey(e){
  if(!st.active||document.body.dataset.suitsLayout!=='handheld'||!show(root)||e.repeat||(e.target?.closest?.('input,textarea,select,[contenteditable="true"]')&&show(e.target)))return;
  if(dialogOpen()&&!dialogOpen().contains(e.target)&&e.key!=='Escape')return;
  const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(dirs[e.key]){e.preventDefault();navigate(...dirs[e.key])}else if(e.key==='Escape'&&dialogOpen()){e.preventDefault();back()}else if(e.key==='i'||e.key==='I'){e.preventDefault();inspect()}
 }
 function poll(){
  if(!root.isConnected){destroyPlatformBattle(root);return}
  const p=connectedPads()[0];if(p){const values=p.buttons.map(b=>b.pressed||b.value>.6);values.push(p.axes[0]<-.65,p.axes[0]>.65,p.axes[1]<-.65,p.axes[1]>.65);const edges=pressedEdges(st.padPrevious,values);st.padPrevious=values;
   // WebKit can report an unfocused document while a native modal owns focus.
   // Permit a visible modal's safe Back action, but never background deployment.
   const modal=document.querySelector('dialog.card-inspector[open]')||dialogOpen();
   if(st.active&&document.body.dataset.suitsLayout==='handheld'&&!document.hidden&&modal&&edges[1])back();
   else if(st.active&&show(root)&&document.body.dataset.suitsLayout==='handheld'&&document.hasFocus()){
    const n=p.buttons.length;if(edges[14]||edges[n])navigate(-1,0);else if(edges[15]||edges[n+1])navigate(1,0);else if(edges[12]||edges[n+2])navigate(0,-1);else if(edges[13]||edges[n+3])navigate(0,1);
    if(edges[0])activate();else if(edges[1])back();else if(edges[4])inspect();
   }
  }else st.padPrevious=[];
 }
 addEventListener('keydown',onKey,true);st.cleanup=()=>{removeEventListener('keydown',onKey,true);clearInterval(st.raf)};states.set(root,st);st.raf=setInterval(poll,40);return st;
}
export function destroyPlatformBattle(root){const st=states.get(root);if(st){st.cleanup();states.delete(root)}}
function panelHeading(panel,label,value){const head=make('div','platform-panel-heading');head.append(make('h2','',label));if(value)head.append(make('strong','',value));panel.append(head)}
function addAbilities(panel,st,info){
 panelHeading(panel,'Equipped abilities',finite(info.cp)?info.cp+' CP':'');
 if(!st.abilities.length){panel.append(make('p','platform-note','Ability list available at the next command phase.'));return}
 const group=(reaction,heading)=>{
  const opts=st.abilities.filter(x=>['ghost','reverse'].includes(x.id)===reaction);
  if(!opts.length)return;panel.append(make('div','platform-section-label',heading));
  for(const a of opts){const row=make('div','platform-ability'),line=make('div','platform-ability-line');line.append(make('b','',a.name),make('strong','',finite(a.cost)?a.cost+' CP':''));row.append(line);const desc=deckAbilityDescription(a.id)||a.desc||'';if(desc)row.append(make('p','',desc));panel.append(row)}
 };
 group(false,'COMMAND / PREPARATION');group(true,'COMBAT REACTIONS');
 panel.append(make('p','platform-note platform-reaction-note','Use abilities in their permitted phase. Reactions require a trigger.'));
}
function addHistory(panel,st,info){
 panelHeading(panel,'Engagements');
 for(let round=1;round<=Math.min(20,info.rounds||5);round++){
  const result=st.history.find(r=>r.round===round),current=round===info.round&&!result;
  const row=make('div','platform-match-row'+(current?' platform-current':round>info.round?' platform-future':''));
  row.append(make('span','',String(round).padStart(2,'0')));const detail=make('div');
  if(result){detail.append(make('b','',result.own+' — '+result.enemy));const damage=[finite(result.ownDamage)&&result.ownDamage>0?'You −'+result.ownDamage+' HP':'',finite(result.enemyDamage)&&result.enemyDamage>0?'Opponent −'+result.enemyDamage+' HP':''].filter(Boolean).join(' · ');if(damage)detail.append(make('small','',damage))}
  else detail.append(make('b','',current?'In progress':round<info.round?'Not observed':'Upcoming'));
  row.append(detail);if(result||current)row.append(make('em',result?'platform-'+result.outcome.toLowerCase():'',result?.outcome||'LIVE'));panel.append(row);
 }
 const score=make('div','platform-score');score.append(make('h2','','Current deployment'));
 for(const [label,v] of [['You',info.ownScore],['Opponent',info.enemyScore]])if(finite(v)){const row=make('div');row.append(make('span','',label),make('b','',String(v)));score.append(row)}
 score.append(make('small','','Final bonuses resolve after deployment.'));panel.append(score);
}
function updatePanel(layout,cls,fn,key){
 let n=layout.querySelector(':scope > .'+cls);if(!n){n=make('aside','panel '+cls);layout.append(n)}
 if(n.dataset.key!==key){const y=n.scrollTop;n.replaceChildren();fn(n);n.dataset.key=key;n.scrollTop=y}
}
function controllerBar(root,active){
 let b=root.querySelector(':scope > .platform-controller');if(!active){b?.remove();return}
 if(!b){b=make('div','platform-controller');root.append(b);for(const [key,label] of [['◀ ▶','Select'],['A','Confirm / deploy'],['LB','Inspect deployed card'],['B','Back / clear']]){const s=make('span');s.append(make('i','',key),make('span','',label));b.append(s)}}
}
/** Called after canonical render / public snapshot. Match history is in-memory, per match. */
export function syncPlatformBattle(root,info={}){
 if(!root)return;const st=ensureState(root);
 if(st.key!==info.key){st.key=info.key;st.history=[];st.abilities=[];st.focusedKey=null;st.selected=null}
 st.active=!!info.key;st.inspect=info.inspect||st.inspect;
 if(Array.isArray(info.results))st.history=mergeEngagements(st.history,info.results,info.own??0,info.enemy??1);
 if(Array.isArray(info.abilities)&&info.abilities.length)st.abilities=info.abilities.filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string'&&x.owned!==false).map(x=>({id:x.id,name:x.name,cost:x.cost,desc:x.desc}));
 const layout=root.querySelector(':scope > .table-layout');
 const statuses=layout?[...layout.querySelectorAll(':scope > .v11-stat')]:[];
 const arena=layout?.querySelector(':scope > .arena.v11-zoned'),hand=layout?.querySelector(':scope > .hand');
 const full=!!(st.active&&arena&&hand&&statuses.length===2&&!info.training&&!info.complex);
 root.classList.toggle('platform-active',full);root.classList.toggle('platform-training',!!info.training&&!!hand);root.classList.toggle('platform-controls',st.active);root.classList.toggle('platform-multiseat',!!info.complex);
 if(layout){
  layout.classList.toggle('platform-board',full);statuses[0]?.classList.toggle('platform-enemy',full);statuses[1]?.classList.toggle('platform-own',full);
  if(full){
   const label={...info,ownScore:Number(statuses[1].querySelector('.v11-deployed b')?.textContent),enemyScore:Number(statuses[0].querySelector('.v11-deployed b')?.textContent)};
   updatePanel(layout,'platform-arsenal',n=>addAbilities(n,st,label),JSON.stringify([label.cp,st.abilities]));
   updatePanel(layout,'platform-history',n=>addHistory(n,st,label),JSON.stringify([label.round,label.rounds,st.history,label.ownScore,label.enemyScore]));
  }else layout.querySelectorAll(':scope > .platform-arsenal,:scope > .platform-history').forEach(e=>e.remove());
 }
 controllerBar(root,st.active);st.restore?.();
}

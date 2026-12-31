const fmt=new Intl.NumberFormat('en-US');
const num=x=>fmt.format(Number(x)||0);
const labels={instagram:'Instagram',reddit:'Reddit',discord:'Discord',google:'Google',facebook:'Facebook',youtube:'YouTube',tiktok:'TikTok',x:'X',bing:'Bing',newsletter:'Newsletter',referral:'Referral',other_campaign:'Other campaign',other_referral:'Other referral',direct_unknown:'Direct / unknown',unavailable:'Not tracked',likely_human:'Likely human',suspected_automation:'Suspected automation',internal:'Internal / test',unknown:'Unknown'};
export const pct=(v,n)=>n>0?(100*v/n).toFixed(1)+'%':'—';
export function funnelRows(f={}){
 const n=Number(f.visitors)||0;
 return [['New eligible browsers',n],['Registered',Number(f.registrations)||0],['Verified',Number(f.verified)||0],['First completed match',Number(f.activated)||0]].map(([label,value])=>({label,value,percent:pct(value,n),ratio:n?Math.min(100,Math.max(0,100*value/n)):0}));
}
export function installAudience({getApi,isOpen,doc=document,win=window}){
 const $=id=>doc.getElementById(id), ids=['audience-unique','audience-new','audience-returning','audience-classified','audience-total-signups','audience-total-verified','audience-total-activated','audience-linked'];
 const tables=['audience-funnel','audience-classes','audience-sources','audience-geo','audience-retention'];
 let epoch=0,busy=false,last=null;
 const tr=values=>{const row=doc.createElement('tr');for(const v of values){const td=doc.createElement('td');td.textContent=String(v);row.append(td)}return row};
 const table=(id,rows,columns)=>{const target=$(id);if(rows.length)target.replaceChildren(...rows.map(tr));else{const row=tr(['No recorded data']);row.firstChild.colSpan=columns;target.replaceChildren(row)}};
 function reset(){epoch++;busy=false;last=null;$('audience-refresh').disabled=false;$('audience-window').disabled=false;for(const id of ids)$(id).textContent='—';for(const id of tables)$(id).replaceChildren();$('audience-status').textContent='Loading audience analytics…';$('audience-coverage').textContent=''}
 function paint(d){
  [d.uniqueBrowsers,d.newBrowsers,d.returningBrowsers,d.classifiedBrowsers,d.totalRegistrations,d.totalVerified,d.totalActivated,d.linkedAccounts].forEach((v,i)=>$(ids[i]).textContent=num(v));
  const f=funnelRows(d.funnel);$('audience-funnel').replaceChildren(...f.map((x,i)=>{
   const node=doc.createElement('div');node.className='audience-step';const row=doc.createElement('div');row.className='audience-step-label';const label=doc.createElement('span'),value=doc.createElement('strong');label.textContent=x.label;value.textContent=num(x.value)+' · '+x.percent;row.append(label,value);
   const bar=doc.createElement('progress');bar.max=100;bar.value=x.ratio;bar.setAttribute('aria-label',x.label+' percentage');node.append(row,bar);return node;
  }));
  table('audience-classes',(d.classification||[]).map(x=>[labels[x.classification]||'Unknown',num(x.visitors),num(x.new_visitors)]),3);
  table('audience-sources',(d.sources||[]).map(x=>[labels[x.source]||'Unknown',num(x.visitors),num(x.registrations),num(x.activated)]),4);
  table('audience-geo',(d.geography||[]).map(x=>[[x.city,x.region,x.country].filter(y=>y&&y!=='Unknown').join(', ')||'Unknown location',num(x.visitors)]),2);
  table('audience-retention',(d.retention||[]).map(x=>['Day '+x.horizon,num(x.eligible),num(x.returned),pct(x.returned,x.eligible)]),4);
  $('audience-status').textContent='Updated '+new Date(d.asOf).toLocaleTimeString('en-US',{timeZone:'America/Los_Angeles',hour:'numeric',minute:'2-digit'})+' PT';
  $('audience-coverage').textContent='New attribution tracking since '+new Date(d.trackingSince).toLocaleDateString('en-US',{timeZone:'America/Los_Angeles'})+' PT. Older visits and unavailable gateway geography remain unknown. The funnel covers linked first-seen eligible browsers; account totals include unlinked registrations. Browser IDs are not people.';
 }
 async function load(){
  if(busy||!isOpen()||doc.hidden)return;busy=true;const rev=epoch,days=Number($('audience-window').value);$('audience-refresh').disabled=true;$('audience-window').disabled=true;
  try{const d=await getApi().audienceStats(days);if(rev!==epoch||!isOpen())return;last=d;paint(d)}
  catch{if(rev===epoch)$('audience-status').textContent=last?'Unable to refresh · showing last successful window.':'Audience analytics unavailable · migration may not be installed yet.'}
  finally{if(rev===epoch){busy=false;$('audience-refresh').disabled=false;$('audience-window').disabled=false}}
 }
 $('audience-refresh').onclick=()=>void load();$('audience-window').onchange=()=>{reset();void load()};doc.addEventListener('visibilitychange',()=>{if(!doc.hidden&&isOpen())void load()});return {load,reset};
}

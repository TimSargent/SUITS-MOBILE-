export const versionOf=s=>s.match(/(?:\bv|\bSUITS\s+|\bCampaign\s+)(\d+\.\d+\.\d+)\b/i)?.[1]||null;
export const day=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(d));
const esc=s=>String(s).replace(/[\\|]/g,c=>'\\'+c).replace(/[\r\n]/g,' ');
export function generate(rows,authored){
 rows=rows.filter(r=>!r.subject.startsWith('chore(log):'));
 const seen=new Map();for(const r of rows){const v=versionOf(r.subject);if(v){if(!seen.has(v))seen.set(v,[]);seen.get(v).push(r)}}
 const md=['# SUITS development log','','Complete reachable main-branch development history, newest first. Dates use Pacific time. Commit messages are historical, not proof of live deployment. Unnumbered commits are retained without guessing their release version. Automatic log-maintenance commits are excluded.','','**Development commits: '+rows.length+'**','','## Version index','','| Version mentioned | Commit date (Pacific) | Recorded change | Commit |','|---|---|---|---|'];
 for(const [v,rs] of seen)for(const r of rs)md.push('| '+v+' | '+day(r.date)+' | '+esc(r.subject)+' | ['+r.sha.slice(0,8)+'](https://github.com/TimSargent/SUITS-MOBILE-/commit/'+r.sha+') |');
 md.push('','## Complete commit history','');let prev='';for(const r of rows){const d=day(r.date);if(d!==prev){md.push('','### '+d,'');prev=d}md.push('- ['+r.sha.slice(0,8)+'](https://github.com/TimSargent/SUITS-MOBILE-/commit/'+r.sha+') — '+r.subject)}
 const all=new Map(authored.map(n=>[n.version,n]));for(const [v,rs] of seen)if(!all.has(v))all.set(v,{version:v,title:'Development update',date:day(rs.at(-1).date),changes:['A versioned development update was recorded. Detailed player-facing notes were not archived.']});
 const compare=(a,b)=>{const x=a.version.split('.').map(Number),y=b.version.split('.').map(Number);return y[0]-x[0]||y[1]-x[1]||y[2]-x[2]};
 const publicNotes=[...all.values()].sort(compare);
 const changelog=['# SUITS changelog','','Player-facing release notes. Historical entries are reconstructed from commit descriptions; they do not certify deployment.','','Detailed technical history: [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md).',''];
 for(const n of publicNotes){changelog.push('## v'+n.version+' — '+n.title+(n.date?' ('+n.date+')':''),'',...n.changes.map(x=>'- '+x),'')}
 return {log:md.join('\n')+'\n',changelog:changelog.join('\n')+'\n',json:JSON.stringify(publicNotes,null,2)+'\n'}
}

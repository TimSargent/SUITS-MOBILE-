const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function attemptInput(body){
 if(typeof body?.match!=='string'||!uuid.test(body.match)||!['career','competitive','practice'].includes(body.mode)||
    typeof body.build!=='string'||!/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(body.build)||
    typeof body.started!=='string'||body.started.length>32||!Number.isFinite(Date.parse(body.started))||
    !Number.isInteger(body.stage)||body.stage<0||body.stage>3||typeof body.left!=='boolean')return null;
 return {p_match:body.match,p_mode:body.mode,p_build:body.build,p_started:new Date(body.started).toISOString(),
  p_stage:body.stage,p_left:body.left};
}
export function engagementQuestion(q){
 return /\b(?:match length|match duration|average (?:match|game) (?:time|length|duration)|how long.*(?:matches|games|match|game)|drop.?off|first.match|player engagement|new players.*(?:finish|complete|start|left|quit|leave)|(?:finish|complete|start|left|quit|leave).*new players|(?:don’t|don't|didn’t|didn't|not) (?:complete|finish) a match)\b/i.test(q);
}
const labels={career:'Career',competitive:'Solo Competitive',practice:'Solo Practice',social:'Social PvP',ranked:'Ranked PvP'};
export function formatMatchTime(s){
 return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
}
export function engagementAnswer(d){
 const x=d.firstSolo;
 return 'Past '+d.cohortDays+' days: '+d.newFinished+' of '+d.newPlayers+' newly claimed players have a recorded finish. A missing finish doesn’t tell us whether they played before tracking began.\n\n'+
 'First tracked solo attempts in that group: '+x.starts+' started, '+x.firstCard+' played a card, '+x.firstRound+' reached a round result and '+x.finished+' finished. '+x.left+' explicitly left, '+x.inactive+' had no new checkpoint for 30 minutes, and '+x.recent+' are recent or unresolved.\n\n'+
 (d.timed.length?'Completed match times (mean / median):\n'+d.timed.map(t=>labels[t.mode]+': '+formatMatchTime(t.mean)+' / '+formatMatchTime(t.median)+' ('+t.samples+' timed)').join('\n'):'No completed match timings recorded yet.');
}

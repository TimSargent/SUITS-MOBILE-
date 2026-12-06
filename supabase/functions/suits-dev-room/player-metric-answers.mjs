export function parsePlayerMetric(question){
 const q=question.trim();
 const settings=/\b(?:music|sfx|sound(?:\s+(?:effects?|fx))?|(?:debriefs?|recaps?)|(?:gameplay |game |player )?settings|(?:player )?snapshots?)\b/i.test(q);
 const profile=/\b(?:matches|games|favorite faction|most.played|career xp|progression)\b/i.test(q);
 if(!settings&&!profile)return null;
 // Match explicit player phrasing; ordinary game/rules questions stay with Ask SUITS.
 const raw=q.match(/["“]([^"”]{1,40})["”]/)?.[1]
  ??q.match(/\b(?:show(?: me)?\s+)?([\w -]{1,40})['’]s\s+(?:game settings|settings|music|sound|sfx|debrief|favorite faction|most.played faction|career xp|stats)/i)?.[1]?.replace(/^(?:what are|what is|tell me|how many|show me)\s+/i,'')
  ??q.match(/\b(?:settings|snapshots?|favorite faction|most.played faction|career xp|stats)\s+(?:for|of)\s+([\w -]{1,40})[?.!]*$/i)?.[1]
  ??q.match(/\bhow many\s+(?:solo\s+|pvp\s+)?(?:matches|games)\s+has\s+([\w -]{1,40})\s+played\b/i)?.[1]
  ??q.match(/\b(?:does|did)\s+([\w -]{1,40})\s+(?:use|have|keep)\s+(?:the\s+)?(?:music|sound|sfx|debrief)/i)?.[1];
 const name=raw?.trim()||null;
 if(!settings&&!name)return null;
 return {name};
}
export function answerPlayerMetric(data,name){
 if(name){
  const row=data.player;
  if(!row)return 'No claimed SUITS screen name matched “'+name+'”. Try the exact screen name in quotes.';
  const s=row.settings;
  const choice=v=>v?'on':'off';
  const play=row.name+' has '+row.solo+' recorded solo matches ('+row.wins+' wins, '+row.losses+' losses, '+row.draws+' draws) and '+row.pvp+' finished PvP matches ('+row.pvpWins+' wins). Most-played solo faction: '+(row.favorite||'not recorded')+'. Career XP: '+(row.xp??'not recorded')+'.';
  return play+'\n\n'+(s?'Latest reported settings: music '+choice(s.music)+', sound effects '+choice(s.sfx)+', '+(s.debrief==='auto'?'automatic':'manual')+' debriefs (v'+s.build+', '+new Date(s.reportedAt).toISOString().slice(0,16).replace('T',' ')+' UTC).':'No settings report yet.');
 }
 const unknown=Math.max(0,data.total-data.reported);
 return 'Across '+data.total+' claimed players, '+data.reported+' have reported gameplay settings and '+unknown+' haven’t yet.\n\nMusic: '+data.musicOff+' off, '+data.musicOn+' on.\nSound effects: '+data.sfxOff+' off, '+data.sfxOn+' on.\nEngagement debriefs: '+data.autoDebrief+' automatic, '+data.manualDebrief+' manual.\n\nThese are the latest reported browser settings, not live readings.';
}

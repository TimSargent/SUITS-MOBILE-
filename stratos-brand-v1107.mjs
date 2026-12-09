export const AI_NAME='STRATOS';
export const aiMark='<span class="stratos-brand">'+AI_NAME+'</span>';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Only call on application-generated display strings, not usernames.
export function brandText(text){return String(text??'').split(/(\bSTRATOS\b)/g).map(part=>part===AI_NAME?aiMark:esc(part)).join('')}
export function rewardLabel(text){return brandText(text==='Difficulty victory · overpowered'?'Difficulty victory · '+AI_NAME:text)}

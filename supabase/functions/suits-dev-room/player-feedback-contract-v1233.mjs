// Shared form / server validation. Identity is supplied by the verified session, never by a player.
export const FEEDBACK_CATEGORIES=Object.freeze({bug:'Bug or glitch',balance:'Game balance',mechanics:'Confusing mechanic',idea:'Idea or suggestion',other:'Other feedback'});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const version=/^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$/;
export function feedbackInput(body){
 if(!body||typeof body.category!=='string'||!Object.hasOwn(FEEDBACK_CATEGORIES,body.category)
 ||typeof body.clientId!=='string'||!uuid.test(body.clientId)
 ||typeof body.title!=='string'||body.title.length>100||body.title.trim().length<3
 ||typeof body.description!=='string'||body.description.length>2400||body.description.trim().length<10
 ||typeof body.build!=='string'||!version.test(body.build))return null;
 return {clientId:body.clientId,category:body.category,title:body.title.trim(),description:body.description.trim(),build:body.build};
}
export function feedbackOffset(body){const offset=body?.offset??0;return Number.isSafeInteger(offset)&&offset>=0&&offset<=1000000?offset:null}

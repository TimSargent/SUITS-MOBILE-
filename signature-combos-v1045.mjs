const signatures=Object.freeze({
 'Verd':Object.freeze({id:'spore-bloom',name:'Spore Bloom',ranks:Object.freeze([3,5,7]),nextDraw:1,shield:0}),
 'Boffin':Object.freeze({id:'countdown-protocol',name:'Countdown Protocol',ranks:Object.freeze([6,4,2]),nextDraw:0,shield:3})
});
export function signatureFor(faction){
 return Object.hasOwn(signatures,faction)?signatures[faction]:null;
}
export function earnedSignature(faction,ranks){
 const pattern=signatureFor(faction);
 return pattern&&ranks.length===pattern.ranks.length&&pattern.ranks.every((r,i)=>ranks[i]===r)?pattern:null;
}
export function recordSignaturePlay(p,rank,cfg){
 if(cfg.signatureCombos&&signatureFor(p.faction))(p.signatureRanks??=[]).push(rank);
}

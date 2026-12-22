// Experimental reaction-only abilities. Never purchasable in Command.
export const REACTIONS=Object.freeze([
 Object.freeze({id:'ghost',name:'Ghost',cost:2,desc:'Combat reaction: when an enemy removes your deployed card, gain +2 score this engagement and the next two. Cannot stack.'}),
 Object.freeze({id:'reverse',name:'Reverse',cost:4,desc:'On enemy battlefield removal: reduce an enemy card by the lost attack (discard at 0), or deal half (round up) to HP at resolution. Once per round.'})
]);

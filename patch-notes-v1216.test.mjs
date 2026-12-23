import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {latestPatch,fallbackNotes,mergePatchNotes,filterPatchNotes} from './patch-notes-v1115.mjs';
const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
test('Current patch notes agree with authored and generated release notes',()=>{
 const authored=json('./release-notes-authored.json'),generated=json('./patch-notes.json');
 assert.deepEqual(latestPatch,authored[0]);assert.deepEqual(latestPatch,generated[0]);
 assert.deepEqual(fallbackNotes[0],latestPatch);
 assert.match(latestPatch.changes.join(' '),/chat is temporarily disabled in Warfare and Tables/);
});
test('History merges valid versions, preserves curated text, and orders newest first',()=>{
 const old={version:'1.2.9',title:'Earlier release',changes:['Older change']};
 const dup={version:'1.2.16',title:'Generated',changes:['Generated change']};
 const notes=mergePatchNotes([old,dup,null,{...old,changes:[]}],fallbackNotes,json('./release-notes-authored.json'));
 assert.deepEqual(notes[0],latestPatch);assert.equal(notes.filter(n=>n.version===latestPatch.version).length,1);
 assert.ok(notes.some(n=>n.version==='1.2.9'));assert.ok(notes.findIndex(n=>n.version==='1.2.15')<notes.findIndex(n=>n.version==='1.2.9'));
});
test('Search matches versions, names and changes without losing the fallback history',()=>{
 const notes=mergePatchNotes(fallbackNotes);
 assert.equal(filterPatchNotes(notes,'v1.2.16')[0].version,'1.2.16');
 assert.ok(filterPatchNotes(notes,'boomerang 6 CP').some(n=>n.version==='1.2.15'));
 assert.ok(filterPatchNotes(notes,'player chat').some(n=>n.version==='1.2.16'));
 assert.equal(filterPatchNotes(notes,'undiscoverable-q9-z3').length,0);
 assert.deepEqual(filterPatchNotes(notes,'  '),notes);
});

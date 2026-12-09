import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {generate} from './history-core.mjs';
const raw=execFileSync('git',['log','HEAD','--format=%H%x1f%cI%x1f%s%x1e'],{encoding:'utf8',maxBuffer:64*1024*1024});
const rows=raw.split('\x1e').map(s=>s.trim()).filter(Boolean).map(s=>{const [sha,date,subject]=s.split('\x1f');return {sha,date,subject}});
const notes=JSON.parse(readFileSync('release-notes-authored.json','utf8'));
const out=generate(rows,notes);
writeFileSync('DEVELOPMENT_LOG.md',out.log);writeFileSync('CHANGELOG.md',out.changelog);writeFileSync('patch-notes.json',out.json);

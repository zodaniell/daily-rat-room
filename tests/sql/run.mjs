import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runScenarios } from './harness.mjs';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'supabase');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const sql = files.map((f) => ({ name: f.slice(0, 3), sql: fs.readFileSync(path.join(dir, f), 'utf8') }));
const results = await runScenarios(sql);
const failed = results.filter((r) => !r.ok);
for (const r of results) console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.extra ? '  -> ' + r.extra : ''));
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);

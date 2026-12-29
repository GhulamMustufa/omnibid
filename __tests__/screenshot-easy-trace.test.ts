import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');

test('trace page uses easy words and hides tech details',()=>{
  const s=read('src/app/(dashboard)/traces/[id]/page.tsx');
  assert.match(s,/Check details/);
  assert.match(s,/Maybe — 85% sure|% sure/);
  assert.match(s,/Some proof missing/);
  assert.match(s,/Advanced details/);
  assert.match(s,/What we could not prove yet/);
  assert.match(s,/What matches your profile/);
  assert.doesNotMatch(s,/4-Tier Evidence Taxonomy/);
  assert.doesNotMatch(s,/Evidence: \{/);
  assert.doesNotMatch(s,/Opportunity ID:/);
  assert.doesNotMatch(s,/% Conf/);
});

test('analyzer speed words and mobile tabs fit',()=>{
  const s=read('src/app/(dashboard)/analyzer/page.tsx');
  assert.match(s,/Check this job — verdict in a few seconds/);
  assert.doesNotMatch(s,/10–30 seconds/);
  assert.match(s,/grid grid-cols-3/);
  assert.match(s,/'3\. How'/);
  assert.doesNotMatch(s,/3\. How we checked/);
});

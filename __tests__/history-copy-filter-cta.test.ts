import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkStatusLabel } from '../src/lib/checkLabel';
const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');

test('APPLY filter matches stored verdict case and spaces',()=>{
  assert.equal(checkStatusLabel({decision:{recommendation:'Apply'}}),'APPLY');
  assert.equal(checkStatusLabel({decision:{recommendation:' apply '}}),'APPLY');
  assert.equal(checkStatusLabel({decision:{recommendation:'Maybe'}}),'MAYBE');
  assert.equal(checkStatusLabel({decision:{recommendation:'skip'}}),'SKIP');
  assert.equal(checkStatusLabel({status:'FAILED'}),'Failed — try again');
});

test('expanded My checks proposal has Copy button',()=>{
  const s=read('src/app/(dashboard)/history/HistoryClient.tsx');
  assert.match(s,/navigator\.clipboard\.writeText\(opp\.proposal\.content\)/);
  assert.match(s,/Copy proposal/);
  assert.match(s,/Copied!/);
  assert.match(s,/e\.stopPropagation\(\)/);
});

test('signed-in analyzer sample CTA is Check a job, guest keeps Sign In Now',()=>{
  const s=read('src/app/(dashboard)/analyzer/page.tsx');
  assert.match(s,/isSignedIn \? \(/);
  assert.match(s,/Check a job/);
  assert.match(s,/Sign In Now/);
  assert.doesNotMatch(s,/Sample only\. Not a result for your job\.<\/strong> Sample profile\. Not saved — sign in to save/);
});

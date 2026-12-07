import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../admin_browser/build/novnc/',import.meta.url);
const digest=file=>createHash('sha256').update(fs.readFileSync(new URL(file,root))).digest('hex');

test('reviewed noVNC sources, patches and licenses match their published hashes',()=>{
  const manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',root)));
  for(const [file,hashes] of Object.entries(manifest)) {
    assert.equal(digest(file),hashes.after,file);
    assert.match(hashes.before,/^[a-f0-9]{64}$/);
  }
  for(const line of fs.readFileSync(new URL('SHA256SUMS',root),'utf8').trim().split('\n')) {
    const [expected,file]=line.split('  ');
    assert.equal(digest(file),expected,file);
  }
});

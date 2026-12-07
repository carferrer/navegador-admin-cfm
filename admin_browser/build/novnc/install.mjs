import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const source=path.dirname(fileURLToPath(import.meta.url));
const target='/opt/noVNC';
const files=['core/rfb.js','core/display.js','core/decoders/h264.js'];
const manifest=JSON.parse(fs.readFileSync(path.join(source,'manifest.json'),'utf8'));
const digest=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
// Validate every input before replacing any file. A base image change needs review.
for(const file of files) {
  if(digest(path.join(target,file))!==manifest[file].before)
    throw Error('Unexpected inherited noVNC source: '+file);
  if(digest(path.join(source,file))!==manifest[file].after)
    throw Error('Invalid reviewed noVNC source: '+file);
}
for(const file of files)fs.copyFileSync(path.join(source,file),path.join(target,file));
fs.mkdirSync(path.join(target,'licenses'),{recursive:true});
for(const file of ['LICENSE.txt','LICENSE.jlesage','AUTHORS','docs/LICENSE.MPL-2.0'])
  fs.copyFileSync(path.join(source,file),path.join(target,'licenses',path.basename(file)));
console.log('Installed reviewed noVNC 1.7.0 recovery fixes from baseimage-gui v4.15.2');

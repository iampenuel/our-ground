import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {startAgeGateServer} from './support/age-gate-server.mjs';
test('anonymous installation assets return real bytes while adjacent application content remains age-gated',async()=>{
 const assets=new Map([['/manifest.webmanifest','application/manifest+json'],['/icon-192.png','image/png'],['/icon-512.png','image/png'],['/apple-touch-icon.png','image/png'],['/favicon.ico','image/x-icon']]);
 const server=await startAgeGateServer({signInOnly:true,productionHeaders:true,app:async req=>{
  const path=new URL(req.url).pathname,mime=assets.get(path);assert(mime,'Only exact public installation assets may reach static delivery');
  return new Response(await readFile(new URL('../public'+path,import.meta.url)),{headers:{'Content-Type':mime}});
 }});
 try{
  for(const [path,mime] of assets){const r=await fetch(server.origin+path);assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),mime);const bytes=Buffer.from(await r.arrayBuffer());assert.deepEqual(bytes,await readFile(new URL('../public'+path,import.meta.url)));if(path.endsWith('.png'))assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a');}
  const manifest=await (await fetch(server.origin+'/manifest.webmanifest')).json();assert.equal(manifest.display,'standalone');assert.equal(manifest.scope,'/');assert(manifest.icons.every(i=>i.purpose==='any'));
  for(const path of ['/account','/assets/private.js','/icon-192.png?path=account']){const r=await fetch(server.origin+path);assert.match(await r.text(),/<h1>Age confirmation<\/h1>/);}
  assert.equal((await fetch(server.origin+'/api/v1/org/personal')).status,403);
 }finally{await server.close();}
});

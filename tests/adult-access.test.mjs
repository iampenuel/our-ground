import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {adultGate} from '../backend/adult-access.ts';
const config={ADULT_SESSION_SECRET: randomBytes(32).toString('base64url')};
const origin='https://protected.example';
const req=(path,init={})=>new Request(origin+path,init);
test('anonymous and fabricated visitors cannot load a directory, reach a provider, or post a correction',async()=>{
 const page=await adultGate(req('/support?resource=listed'),config);
 assert.match(await page.text(),/<h1>Age confirmation<\/h1>/);
 for(const endpoint of ['status','session','speech','live/token','live/tool']){
   const res=await adultGate(req('/api/v1/eden/'+endpoint,{method:'POST',headers:{cookie:'__Host-og-adult=true'}}),config);
   assert.equal(res.status,403);
 }
 const report=req('/api/index?path=correction-reports',{method:'POST',body:'private'});
 assert.equal((await adultGate(report,config)).status,403);assert.equal(report.bodyUsed,false);
});
test('the session remembers age decisions, rejects forgeries and preserves a deep link',async()=>{
 const post=(age,from=origin,cookie='')=>req('/eligibility',{method:'POST',headers:{origin:from,cookie},body:new URLSearchParams({age,return:'/support?resource=listed'})});
 assert.equal((await adultGate(post('19plus','https://other.example'),config)).status,403);
 const declined=await adultGate(post('under19'),config);
 assert.equal(declined.status,403);const deniedCookie=declined.headers.get('set-cookie').split(';')[0];
 assert.equal((await adultGate(post('19plus',origin,deniedCookie),config)).status,403);
 assert.equal((await adultGate(req('/api/v1/eden/live/token',{headers:{cookie:deniedCookie}}),config)).status,403);
 const pass=await adultGate(post('19plus'),config);assert.equal(pass.status,303);
 assert.equal(pass.headers.get('location'),origin+'/support?resource=listed');
 const header=pass.headers.get('set-cookie');assert.match(header,/HttpOnly; Secure; SameSite=Strict/);
 assert.doesNotMatch(header,/Max-Age|Expires=/);const cookie=header.split(';')[0],path='/api/v1/eden/live/token';
 assert.equal(await adultGate(req(path,{headers:{cookie}}),config),null);
 assert.equal((await adultGate(new Request('https://other.example'+path,{headers:{cookie}}),config)).status,403);
 assert.equal((await adultGate(req(path,{headers:{cookie:cookie.replace(/19plus\.\d+/, '19plus.1')}}),config)).status,403);
});
test('protected staging serves discovery and OAuth independently of Eden; private intake and every Eden transport still require signed age',async()=>{
 const stage={STAGING_RATE_LIMIT_SECRET:randomBytes(32).toString('hex'),VERCEL_ENV:'preview',VERCEL_PROJECT_ID:'prj_eU9xRSetSQYTbkAce2cYIR5zx8c2'};
 for(const path of ['/','/support','/give','/organizations','/about','/auth/callback','/account','/api/index?path=resources/search'])assert.equal(await adultGate(req(path),stage),null,path);
 for(const path of ['/api/v1/eden/hosted/session','/api/index?path=eden/hosted/result','/api/index?path=correction-reports'])assert.equal((await adultGate(req(path,{method:'POST'}),stage)).status,403,path);
 const headers={Accept:'application/json',Origin:origin};
 assert.deepEqual(await (await adultGate(req('/eligibility',{headers}),stage)).json(),{eligible:false,denied:false});
 const pass=await adultGate(req('/eligibility',{headers,method:'POST',body:new URLSearchParams({age:'19plus'})}),stage);
 assert.deepEqual(await pass.json(),{eligible:true,denied:false});
 const cookie=pass.headers.get('set-cookie').split(';')[0];
 assert.deepEqual(await (await adultGate(req('/eligibility',{headers:{...headers,cookie}}),stage)).json(),{eligible:true,denied:false});
 assert.equal(await adultGate(req('/api/index?path=eden/hosted/session',{headers:{cookie}}),stage),null);
 for(const cfg of [{...stage,VERCEL_ENV:'production'},{...stage,VERCEL_PROJECT_ID:'unknown'}])assert.match(await (await adultGate(req('/support'),cfg)).text(),/<h1>Age confirmation<\/h1>/);
});
test('a conflicting path parameter cannot disguise a private API route',async()=>{
 const {publicApiRoute}=await import('../backend/api-route.ts');
 for(const path of ['/api/v1/correction-reports?path=resources/search','/api/index?path=/correction-reports/']) {
  assert.equal(publicApiRoute(new URL(origin+path)),'correction-reports');
  assert.equal((await adultGate(req(path,{method:'POST'}),{...config,localDirectory:true})).status,403);
 }
 assert.equal(publicApiRoute(new URL(origin+'/api/v1/resources/search?path=correction-reports')),'resources/search');
});
test('production sign-in preserves an OAuth deep link behind the age gate without opening staff or other account pages',async()=>{
 const prod={...config,VERCEL_ENV:'production',VERCEL_PROJECT_ID:'prj_4li6QnqulPgPbJpxMW2L9hczDNrS',ACCOUNT_RELEASE_MODE:'signin_only'};
 const path='/auth/callback?code=synthetic-one-time-code';
 const gate=await adultGate(req(path),prod);
 assert.equal(gate.headers.get('referrer-policy'),'strict-origin');assert.match(await gate.text(),/return" value="\/auth\/callback\?code=synthetic-one-time-code"/);
 const decide=age=>adultGate(req('/eligibility',{method:'POST',headers:{origin},body:new URLSearchParams({age,return:path})}),prod);
 const accepted=await decide('19plus');assert.equal(accepted.headers.get('location'),origin+path);
 const cookie=accepted.headers.get('set-cookie').split(';')[0],get=p=>req(p,{headers:{cookie}});
 for(const p of [path,'/account'])assert.equal(await adultGate(get(p),prod),null);
 for(const p of ['/account/admin','/auth/anything','/staff'])assert.equal((await adultGate(get(p),prod)).status,404);
 for(const c of [{...prod,ACCOUNT_RELEASE_MODE:undefined},{...prod,VERCEL_PROJECT_ID:'wrong'}])assert.equal((await adultGate(get(path),c)).status,404);
 const denied=(await decide('under19')).headers.get('set-cookie').split(';')[0];
 assert.equal((await adultGate(req(path,{headers:{cookie:denied}}),prod)).status,403);
});

test('the pre-entry photo exemption is exact, read-only, and never opens adjacent assets',async()=>{
 for(const name of ['desktop','mobile']){
   const path='/images/our-ground/entry-courtyard-'+name+'-v1.webp';
   for(const method of ['GET','HEAD'])assert.equal(await adultGate(req(path,{method}),config),null);
   for(const extra of ['?path=eden','/suffix','.js'])assert.match(await (await adultGate(req(path+extra),config)).text(),/<h1>Age confirmation<\/h1>/);
   assert.equal((await adultGate(req(path,{method:'POST'}),config)).status,403);
 }
 for(const path of ['/assets/application.js','/images/our-ground/flowers-search.webp','/images/our-ground/hero-courtyard-realistic-desktop.webp','/images/our-ground/hero-courtyard-realistic-800.webp','/images/our-ground/home-courtyard-phone-720.webp','/images/our-ground/home-courtyard-phone-1200.webp','/images/our-ground/entry-courtyard-phone-group.webp','/account','/ourground-build-evidence.json']){
   const denied=await adultGate(req(path),config);
   assert.match(denied.headers.get('Cache-Control'),/no-store/);
   assert.match(await denied.text(),/<h1>Age confirmation<\/h1>/);
 }
});

test('malformed or oversized input cannot sign a session and unsafe returns stay on site',async()=>{
 const post=(body,headers={})=>adultGate(req('/eligibility',{method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded',...headers},body}),config);
 for(const res of [await post('age=19'),await post('age=19plus&padding='+'x'.repeat(2048)),await post('age=19plus',{'content-type':'text/plain'})]){
   assert.equal(res.status,403);assert(!res.headers.has('Set-Cookie'));
 }
 for(const target of ['//outside.example','https://outside.example','/\\outside.example','/\n/outside.example']){
   assert.equal((await post(new URLSearchParams({age:'19plus',return:target}))).headers.get('Location'),origin+'/');
 }
});

test('a correctly signed acknowledgment no longer opens the application after eight hours',async t=>{
 t.mock.timers.enable({apis:['Date'],now:new Date('2026-01-01T12:00:00Z')});
 const pass=await adultGate(req('/eligibility',{method:'POST',headers:{origin},body:new URLSearchParams({age:'19plus'})}),config);
 const cookie=pass.headers.get('Set-Cookie').split(';')[0];
 assert.equal(await adultGate(req('/',{headers:{cookie}}),config),null);
 t.mock.timers.tick(8*3600*1000+1000);
 assert.match(await (await adultGate(req('/',{headers:{cookie}}),config)).text(),/<h1>Age confirmation<\/h1>/);
});

test('entrance policies are readable before entry without rewriting an age decision',async()=>{
 const post=age=>adultGate(req('/eligibility',{method:'POST',headers:{origin},body:new URLSearchParams({age})}),config);
 const denied=await post('under19'),eligible=await post('19plus');
 assert.equal(denied.status,403);
 const deniedHtml=await denied.text();
 assert.match(deniedHtml,/<main class="entrance"><div class="panel">/);
 assert.match(deniedHtml,/<h1>Our Ground is for adults 19 and older<\/h1>/);
 assert.doesNotMatch(deniedHtml,/<form\b/);
 const deniedCookie=denied.headers.get('set-cookie').split(';')[0];
 const eligibleCookie=eligible.headers.get('set-cookie').split(';')[0];
 for(const cookie of ['',deniedCookie]){
  for(const path of ['/terms','/privacy']){
   const response=await adultGate(req(path,{headers:{cookie}}),config);
   assert.equal(response.status,200);
   assert.equal(response.headers.get('cache-control'),'private, no-store');
   assert.equal(response.headers.get('referrer-policy'),'strict-origin');
   assert(!response.headers.has('set-cookie'));
   const html=await response.text();
   assert.match(html,/<div class="preview" inert aria-hidden="true">/);
   assert.match(html,/<main class="entrance"><div class="panel panel--policy">/);
   assert.match(html,/<a href="\/">Return to Our Ground<\/a>/);
   assert.doesNotMatch(html,/<form\b/);
  }
 }
 const revisit=await adultGate(req('/',{headers:{cookie:deniedCookie}}),config);
 assert.equal(revisit.status,403);
 assert.equal(await revisit.text(),deniedHtml);
 const authorized={headers:{cookie:eligibleCookie}};
 assert.equal(await adultGate(req('/privacy',authorized),config),null);
 assert.match(await (await adultGate(req('/terms',authorized),config)).text(),/<main class="policy">/);
 const stage={...config,VERCEL_ENV:'preview',VERCEL_PROJECT_ID:'prj_eU9xRSetSQYTbkAce2cYIR5zx8c2'};
 assert.equal(await adultGate(req('/privacy'),stage),null);
 assert.match(await (await adultGate(req('/terms'),stage)).text(),/The public directory is available without an Eden session\./);
});

test('installation metadata exemption is exact and never opens scripts, private routes or queried asset variants',async()=>{
 for(const path of ['/manifest.webmanifest','/icon-192.png','/icon-512.png','/apple-touch-icon.png','/favicon.ico']){
  for(const method of ['GET','HEAD'])assert.equal(await adultGate(req(path,{method}),config),null);
  assert.equal((await adultGate(req(path,{method:'POST'}),config)).status,403);
  for(const suffix of ['/account','.js','?path=eden/session'])assert.match(await (await adultGate(req(path+suffix),config)).text(),/<h1>Age confirmation<\/h1>/);
 }
 for(const path of ['/service-worker.js','/assets/main.js','/api/v1/org/personal'])assert(await adultGate(req(path),config));
 const html=await (await adultGate(req('/'),config)).text();assert.match(html,/rel="manifest" href="\/manifest.webmanifest"/);assert.doesNotMatch(html,/<script/);
});

test('V2 protected candidate retains production age enforcement while legacy preview is unchanged',async()=>{
 const stage={STAGING_RATE_LIMIT_SECRET:randomBytes(32).toString('hex'),VERCEL_ENV:'preview',VERCEL_PROJECT_ID:'prj_eU9xRSetSQYTbkAce2cYIR5zx8c2',V2_RELEASE_MODE:'protected_candidate',V2_CANDIDATE_ORIGIN:origin,VERCEL_URL:'immutable.vercel.app',VERCEL_BRANCH_URL:'protected.example',V2_PERSONAL_ACCOUNTS:'true'};
 assert.match(await (await adultGate(req('/give'),stage)).text(),/<h1>Age confirmation<\/h1>/);
 assert.equal((await adultGate(req('/api/v1/opportunities'),stage)).status,403);
 assert.equal(await adultGate(req('/manifest.webmanifest'),stage),null);
 const pass=await adultGate(req('/eligibility',{method:'POST',headers:{origin},body:new URLSearchParams({age:'19plus'})}),stage);
 const cookie=pass.headers.get('set-cookie').split(';')[0];
 assert.equal(await adultGate(req('/account',{headers:{cookie}}),stage),null);
 assert.equal((await adultGate(req('/account/administration',{headers:{cookie}}),stage)).status,404);
});

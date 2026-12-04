// Real hosted widget, mocked admission only. Never contacts Google.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {EDEN_NOTICE_VERSION} from '../shared/eden-assistant.ts';

let server,browser;
try{
  let base=process.env.RELEASE_BROWSER_BASE;
  if(!base){
    process.env.VITE_EDEN_HOSTED_LIVE='true';
    server=await createServer({server:{host:'127.0.0.1',port:0,strictPort:false}});
    await server.listen();
    base='http://127.0.0.1:'+server.httpServer.address().port;
  }
  browser=await chromium.launch({channel:'chrome',headless:true});
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
    const page=await browser.newPage({viewport});
    page.setDefaultTimeout(10000);
    const requests=[];
    let gate,allow=true;
    const resetAt=new Date(Date.now()+60000).toISOString();
    await page.route('**/*',route=>{
      if(new URL(route.request().url()).origin===new URL(base).origin)return route.fallback();
      return route.abort();
    });
    await page.route('**/eligibility',route=>route.fulfill({json:{eligible:true,denied:false}}));
    await page.route('**/api/v1/**',async route=>{
      const path=new URL(route.request().url()).pathname.split('/hosted/').at(-1);
      if(path==='/api/v1/org/status')return route.fulfill({json:{configured:false,features:{personal:false}}});
      requests.push(path);
      if(path==='session')return route.fulfill({json:{sessionToken:'s'.repeat(43),expiresAt:new Date(Date.now()+600000).toISOString()}});
      if(path==='end')return route.fulfill({json:{ended:true}});
      if(path==='live/availability'){
        assert.deepEqual(route.request().postDataJSON(),{noticeVersion:EDEN_NOTICE_VERSION});
        if(gate)await gate.promise;
        return route.fulfill(allow?{json:{available:true,scope:'application'}}:{
          status:429,headers:{'retry-after':'60',date:new Date().toUTCString()},
          json:{error:{code:'EDEN_LIVE_CAPACITY',retryAt:resetAt,message:'Private fixture details'}},
        }).catch(()=>{});
      }
      assert.fail('Unexpected provider/credential endpoint '+path);
    });
    await page.addInitScript(version=>{
      sessionStorage.setItem('og.eden.notice',version);
      window.microphoneRequests=0;
      navigator.mediaDevices.getUserMedia=async()=>{window.microphoneRequests++;throw new DOMException('Fixture denied','NotAllowedError');};
    },EDEN_NOTICE_VERSION);
    await page.goto(base);
    await page.locator('.eden-launch').click();
    await page.waitForFunction(()=>document.querySelector('[data-age-row]')?.hidden);
    const start=page.locator('[data-live-start]'),confirm=page.locator('[data-live-confirm]');
    const state=page.locator('[data-live-state]');
    gate=Promise.withResolvers();
    const checking=page.waitForRequest(request=>request.url().endsWith('/live/availability'));
    await start.click();
    await checking;
    assert(await confirm.isDisabled());
    assert.equal(await page.evaluate(()=>window.microphoneRequests),0);
    await page.locator('[data-live-cancel]').click();
    gate.resolve();
    await page.waitForFunction(()=>document.querySelector('[data-live-consent]').hidden);
    await page.waitForFunction(()=>!document.querySelector('#eden-command').disabled);
    assert.equal(await page.evaluate(()=>window.microphoneRequests),0);

    gate=undefined;allow=false;
    await start.click();
    await page.waitForFunction(()=>document.querySelector('[data-live-state]').textContent.includes('capacity'));
    assert.match(await state.innerText(),/around .*text/);
    assert.doesNotMatch(await state.innerText(),/Private fixture/);
    assert.equal(await page.evaluate(()=>window.microphoneRequests),0);
    const checks=requests.filter(path=>path==='live/availability').length;
    await start.click();
    await start.click();
    assert.equal(requests.filter(path=>path==='live/availability').length,checks,'Cooldown avoids repeated admission requests');
    await page.waitForFunction(()=>!document.querySelector('#eden-command').disabled);
    assert(!requests.includes('live/token'));
    allow=true;
    await page.reload();
    await page.locator('.eden-launch').click();
    await page.waitForFunction(()=>document.querySelector('[data-age-row]')?.hidden);
    await start.click();
    await confirm.waitFor({state:'visible'});
    await page.waitForFunction(()=>!document.querySelector('[data-live-confirm]').disabled);
    assert.equal(await page.evaluate(()=>window.microphoneRequests),0);
    assert(await confirm.evaluate(button=>button===document.activeElement));
    await confirm.click();
    await page.waitForFunction(()=>document.querySelector('[data-live-phase]')?.dataset.livePhase==='permission-required');
    assert.equal(await page.evaluate(()=>window.microphoneRequests),1);
    assert(!requests.includes('live/token'));
    await page.waitForFunction(()=>!document.querySelector('#eden-command').disabled);
    await page.close();
  }
  console.log('PASS: desktop/mobile availability preflight, cancellation, safe messages, cooldown, text controls and no microphone or token attempt while blocked');
}finally{await browser?.close();await server?.close();}

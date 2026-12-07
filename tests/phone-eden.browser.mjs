import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {EDEN_NOTICE_VERSION} from '../shared/eden-assistant.ts';

const origin=process.env.RELEASE_BROWSER_BASE??'http://127.0.0.1:4199';
const browser=await chromium.launch({channel:'chrome'});
const output=process.env.MOBILE_EVIDENCE;
try {
  if(output)await mkdir(output,{recursive:true});
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  const gate=Promise.withResolvers(),entered=Promise.withResolvers(),errors=[];
  let sessions=0,requests=0,offline=false;
  page.on('pageerror',e=>errors.push(e.name));
  await page.route('**/eligibility',r=>r.fulfill({json:{eligible:true,denied:false}}));
  await page.route('**/api/v1/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith('/hosted/session')){
      sessions++;
      return route.fulfill(offline?{status:403,json:{error:{code:'EDEN_DISABLED'}}}:{json:{sessionToken:'t'.repeat(43),expiresAt:new Date(Date.now()+60000).toISOString()}});
    }
    if(path.endsWith('/hosted/understand')){
      requests++;entered.resolve();await gate.promise;
      return route.fulfill({headers:{'x-eden-correlation-id':route.request().headers()['x-eden-correlation-id']},json:{engine:'gemini',choice:{kind:'message',key:'thanks'},reply:"You're very welcome!",speechTicket:'s'.repeat(43)}});
    }
    return route.fulfill({json:{}});
  });
  await page.addInitScript(v=>sessionStorage.setItem('og.eden.notice',v),EDEN_NOTICE_VERSION);
  await page.goto(origin);
  const launch=page.locator('.eden-launch'),panel=page.locator('#eden-panel'),input=page.locator('#eden-command');
  await launch.click();await page.waitForFunction(()=>document.querySelector('[data-age-row]')?.hidden);
  await input.fill('Thank you');await input.press('Enter');await entered.promise;
  await page.locator('[data-pending]').waitFor();
  await input.fill('Keep this draft');if(output)await page.screenshot({path:join(output,'pending-draft.png')});
  await page.locator('[data-minimize]').click();assert(await panel.isHidden());
  gate.resolve();await page.waitForFunction(()=>document.querySelector('.eden-message[aria-label="Eden"]'));
  assert(await panel.isHidden());await launch.click();assert.equal(await input.inputValue(),'Keep this draft');
  assert(await page.locator('[data-pending]').isHidden());assert.equal(sessions,1);assert.equal(requests,1);
  const reaction=page.getByRole('button',{name:'Mark this reply helpful'});await reaction.click();assert.equal(await reaction.getAttribute('aria-pressed'),'true');
  await page.locator('[data-minimize]').click();await launch.click();assert.equal(await reaction.getAttribute('aria-pressed'),'true');
  await input.focus();await page.setViewportSize({width:390,height:460});await page.waitForFunction(()=>{const box=document.querySelector('#eden-command').getBoundingClientRect();return box.top>=0&&box.bottom<=visualViewport.height+visualViewport.offsetTop+1;},null,{timeout:5000});
  if(output)await page.screenshot({path:join(output,'short-composer.png')});
  await page.setViewportSize({width:390,height:844});await page.locator('[data-reset]').click();offline=true;
  await page.evaluate(()=>{window.actionVisibility=[];document.addEventListener('eden:visible-action',e=>{if(e.detail.phase==='execute')window.actionVisibility.push(document.querySelector('#eden-panel').hidden);});});
  await input.fill('Take me to Give Support');await input.press('Enter');
  await page.waitForURL(origin+'/give');assert(await panel.isHidden());
  assert.deepEqual(await page.evaluate(()=>window.actionVisibility.every(Boolean)&&window.actionVisibility.length>0),true);
  assert.deepEqual(errors,[]);console.log('PASS: pending reply and draft survive minimization, feedback remains tied to the reply, short composer stays visible, and real navigation executes with Eden collapsed.');
}finally{await browser.close();}


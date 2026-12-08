// Real UI and Eden action adapter; every API record is a local synthetic fixture.
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
const origin='http://127.0.0.1:4272';
const server=await createServer({server:{host:'127.0.0.1',port:4272,strictPort:true},logLevel:'error'});
const axe=process.env.V2_AXE?await readFile(process.env.V2_AXE,'utf8'):null;
async function accessibility(page,selector){if(!axe)return;await page.evaluate(axe);assert.deepEqual(await page.evaluate(async selector=>(await window.axe.run(document.querySelector(selector),{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa']})).violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)})),selector),[]);}
let browser;
try {
 await server.listen(); browser=await chromium.launch({channel:'chrome',headless:true});
 const context=await browser.newContext({reducedMotion:'reduce'}),page=await context.newPage();
 const evidence=process.env.V2_BROWSER_EVIDENCE;
 const record={id:'11111111-1111-4111-8111-111111111111',service_id:'22222222-2222-4222-8222-222222222222',organization_id:'33333333-3333-4333-8333-333333333333',organization_name:'Synthetic browser fixture — not a real organization',city:'Harrisburg',state:'PA',contribution_type:'food',category:'nonperishable_food',title:'Synthetic reviewed food collection',description:'Isolated browser fixture. Never a genuine published need.',instructions:'Confirm the synthetic acceptance instructions before bringing supplies.',requirements:'Unopened packages only.',restrictions:'No expired items.',contribution_url:'https://community.org/give',reviewed_at:new Date().toISOString(),expires_at:new Date(Date.now()+86400000).toISOString(),match_reasons:['Matches the food category.','Within your selected 10-mile distance.'],distance_miles:2};
 let directory=false,active=false,fail=false,reports=0,requests=[];
 await context.route(origin+'/api/v1/**',async route=>{
  const u=new URL(route.request().url()),path=u.pathname;
  requests.push(path);
  if(path.endsWith('/org/status'))return route.fulfill({json:{configured:false,features:{personal:true}}});
  if(path.endsWith('/opportunities/status'))return route.fulfill({json:{enabled:!directory,directory}});
  if(path.endsWith('/opportunities')||path.endsWith('/opportunities/directory')){
   if(fail)return route.fulfill({status:503,json:{error:{code:'UNAVAILABLE',message:'Community needs are temporarily unavailable.'}}});
   return route.fulfill({json:{items:active?[record]:[],total:active?1:0,page:Number(u.searchParams.get('page')||1)}});
  }
  if(path.endsWith('/report')){assert.equal(route.request().postDataJSON().reason,'outdated');reports++;return route.fulfill({status:202,json:{received:true}});}
  if(path.endsWith('/opportunities/'+record.id))return active?route.fulfill({json:record}):route.fulfill({status:404,json:{error:{code:'NOT_FOUND',message:'This opportunity is no longer available.'}}});
  return route.fulfill({json:{enabled:false}});
 });
 await page.goto(origin+'/give',{waitUntil:'domcontentloaded',timeout:60000});
 await page.getByText(/No reviewed opportunities match/).waitFor();
 assert.equal(await page.locator('.giving-result').count(),0);await accessibility(page,'.giving-discovery');
 assert(await page.getByRole('heading',{name:'Put your generosity to work.'}).isVisible());
 const snapshot=async(name)=>{if(evidence){await mkdir(evidence,{recursive:true});await page.screenshot({path:join(evidence,name+'.png')});}};
 for(const width of [390,768,1440]){await page.setViewportSize({width,height:900});await page.locator('#community-needs').evaluate(e=>e.scrollIntoView({block:'start'}));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await snapshot('v2-giving-empty-'+width);}
 active=true;
 await page.getByLabel('City and state or ZIP code').fill('Harrisburg, PA');
 await page.locator('form[data-search] select[name=type]').selectOption('food');
 await page.locator('form[data-search] select[name=category]').selectOption('nonperishable_food');
 await page.getByRole('button',{name:'Find opportunities',exact:true}).click();
 await page.getByRole('heading',{name:record.title}).waitFor();
 assert.equal(await page.evaluate(async()=> (await import('/src/eden/giving-bridge.ts')).edenGivingContext()),undefined,'Manual searches are not exported to the AI context');
 await page.getByRole('button',{name:'View contribution instructions'}).click();
 await page.getByRole('heading',{name:'How to contribute'}).waitFor();await accessibility(page,'.giving-discovery');
 assert.equal(await page.locator('#opportunity-title').evaluate(e=>e===document.activeElement),true);
 await page.getByText('Report an issue with this opportunity',{exact:true}).click();
 await page.getByLabel('Public information to review').fill('Synthetic public report for browser verification.');
 await page.getByRole('button',{name:'Send report'}).click();
 await page.getByText('Report received for human review. Thank you.').waitFor();assert.equal(reports,1);
 await page.getByRole('button',{name:'Close opportunity',exact:true}).click();
 const action=async value=>page.evaluate(async a=>(await import('/src/eden/giving-bridge.ts')).executeEdenGiving(a,new AbortController().signal),value);
 const result=await action({type:'giving-search',city:'harrisburg-pa',contributionType:'food',radius:10});assert.equal(result.status,'done');assert.equal(result.resultCount,1);
 assert.deepEqual((await page.evaluate(async()=>(await import('/src/eden/giving-bridge.ts')).edenGivingContext())).ids,[record.id]);
 assert.equal((await action({type:'giving-open',index:1})).status,'done');
 assert.equal(await page.locator('#opportunity-title').textContent(),record.title);
 await page.setViewportSize({width:390,height:844});await page.locator('#opportunity-title').scrollIntoViewIfNeeded();await snapshot('v2-giving-synthetic-detail-phone');
 active=false;
 assert.equal((await action({type:'giving-open',index:1})).status,'unavailable','A withdrawn result cannot be claimed as opened');
 const empty=await action({type:'giving-search',city:'harrisburg-pa',contributionType:'food',radius:10});assert.equal(empty.resultCount,0);
 fail=true;await page.getByRole('button',{name:'Find opportunities',exact:true}).click();await page.getByText('Community needs are temporarily unavailable.',{exact:true}).waitFor();
 assert.equal(await page.evaluate(async()=>(await import('/src/eden/giving-bridge.ts')).edenGivingContext()),undefined);
 assert(!requests.some(p=>/eden\/(agent|live|speech)/.test(p)),'Manual giving makes no Gemini request');
 await page.goto(origin+'/about');assert.equal(await page.evaluate(async()=>(await import('/src/eden/giving-bridge.ts')).edenGivingContext()),undefined);
 assert.equal((await context.serviceWorkers()).length,0,'No offline worker caches protected content');
 directory=true;active=true;fail=false;
 await page.goto(origin+'/give');await page.getByLabel('City and state or ZIP code').fill('Harrisburg, PA');
 await page.locator('select[name=type]').selectOption('food');await page.locator('#givingSubmit').click();
 await page.getByRole('heading',{name:record.title}).waitFor();
 assert.equal(await page.evaluate(async()=>(await import('/src/eden/giving-bridge.ts')).edenGivingContext()),undefined,'Private donor filters are shared only after an explicit Eden giving action');
 console.log('PASS V2 synthetic browser: guest empty/results/detail/report, responsive widths, manual privacy, actual Eden adapter search/open/withdrawal, navigation cleanup, no provider use or service worker.');
} finally {await browser?.close();await server.close();}

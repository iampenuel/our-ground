// Exercise the shipped widget with a real browser audio graph and an entirely local provider transport.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {EDEN_NOTICE_VERSION} from '../shared/eden-assistant.ts';
import {EDEN_LIVE_MODEL, buildEdenLiveConfig} from '../shared/eden-live.ts';

const output=process.env.EDEN_CONTROL_IMAGES;
const tone=Buffer.alloc(24000);
for(let i=0;i<tone.length/2;i++)tone.writeInt16LE(Math.round(3600*Math.sin(i/10)),2*i);
let server,browser;
try {
  process.env.VITE_EDEN_HOSTED_LIVE='true';
  server=await createServer({server:{host:'127.0.0.1',port:0}});
  await server.listen();
  const origin='http://127.0.0.1:'+server.httpServer.address().port;
  browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']});
  if(output)await mkdir(output,{recursive:true});
  for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
    const context=await browser.newContext({viewport,serviceWorkers:'block'});
    const page=await context.newPage();
    page.setDefaultTimeout(12000);
    const callId='a'.repeat(43),toolToken='b'.repeat(43);
    let sockets=0,tokens=0,ended=0,packets=0,wire;
    let reconciliation,allowResult;
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.fallback():r.abort());
    await context.route('**/eligibility',r=>r.fulfill({json:{eligible:true,denied:false}}));
    await context.route('**/api/v1/**',async route=>{
      const path=new URL(route.request().url()).pathname.split('/hosted/').at(-1);
      let value;
      switch(path){
        case '/api/v1/org/status': value={configured:false,features:{personal:false}};break;
        case 'session': value={sessionToken:'s'.repeat(43),expiresAt:new Date(Date.now()+600000).toISOString()};break;
        case 'understand': return route.fulfill({headers:{'x-eden-correlation-id':route.request().headers()['x-eden-correlation-id']},json:{engine:'gemini',choice:{kind:'message',key:'thanks'},reply:'You are welcome!'}});
        case 'end': value={ended:true};break;
        case 'live/availability': value={available:true,scope:'application'};break;
        case 'live/token':
          tokens++;
          value={token:'auth_tokens/fixture-only',model:EDEN_LIVE_MODEL,voiceName:'Aoede',callId,maxCallSeconds:295,
            expiresAt:new Date(Date.now()+295000).toISOString(),newSessionExpiresAt:new Date(Date.now()+55000).toISOString(),config:buildEdenLiveConfig({directory:true})};break;
        case 'live/connected': value={connected:true};break;
        case 'live/end': ended++;value={ended:true};break;
        case 'live/tool': value={authorized:true,toolToken,action:route.request().postDataJSON().args};break;
        case 'live/result': {
          const result=route.request().postDataJSON();
          reconciliation.resolve(result);
          await allowResult.promise;
          value={context:result.context,facts:[],outcome:result.outcome};break;
        }
        default:return route.fulfill({status:503,json:{}});
      }
      return route.fulfill({headers:{date:new Date().toUTCString()},json:value});
    });
    await context.routeWebSocket(/wss:\/\/generativelanguage\.googleapis\.com\//,ws=>{
      sockets++;wire=ws;
      ws.onMessage(data=>{
        const message=JSON.parse(String(data));
        if(message.setup)ws.send(JSON.stringify({setupComplete:{}}));
        if(message.realtimeInput?.text){
          ws.send(JSON.stringify({serverContent:{modelTurn:{parts:[{inlineData:{data:tone.toString('base64'),mimeType:'audio/pcm;rate=24000'}}]}}}));
          ws.send(JSON.stringify({serverContent:{generationComplete:true,turnComplete:true}}));
        }
        if(message.realtimeInput?.audio)packets++;
      });
    });
    await page.addInitScript(version=>{
      sessionStorage.setItem('og.eden.notice',version);
      window.testTracks=[];
      navigator.mediaDevices.getUserMedia=async()=>{
        const ctx=new AudioContext();await ctx.resume();
        const dest=ctx.createMediaStreamDestination();window.testTracks.push(...dest.stream.getTracks());
        window.sendTestTone=(duration=.4,gainValue=.2)=>{
          const oscillator=ctx.createOscillator(),gain=ctx.createGain();
          gain.gain.value=gainValue;oscillator.connect(gain);gain.connect(dest);oscillator.start();oscillator.stop(ctx.currentTime+duration);
        };
        return dest.stream;
      };
    },EDEN_NOTICE_VERSION);
    await page.goto(origin);
    await page.locator('.eden-launch').click();
    await page.waitForFunction(()=>document.querySelector('[data-age-row]')?.hidden);
    const draft=page.locator('#eden-command');
    await draft.fill('Thank you');
    await page.locator('[data-send]').click();
    const reply=page.getByText('You are welcome!',{exact:true});
    await reply.waitFor();await draft.fill('Keep this draft');
    await page.locator('[data-live-start]').click();
    const confirm=page.locator('[data-live-confirm]'),panel=page.locator('#eden-panel');
    await confirm.waitFor();
    const defaultHeight=(await panel.boundingBox()).height;
    const consentCopy=page.locator('[data-live-consent] p');
    const oldSize=await consentCopy.evaluate(copy=>{const previous=copy.style.fontSize;copy.style.fontSize='1.65rem';return previous;});
    const largerHeight=(await panel.boundingBox()).height;
    assert(largerHeight>defaultHeight+20,'Call consent expands when text is enlarged');
    await consentCopy.evaluate((copy,previous)=>copy.style.fontSize=previous,oldSize);
    await confirm.click();
    await page.waitForFunction(()=>document.querySelector('[data-live-phase]')?.dataset.livePhase==='listening');
    const controls=page.getByRole('group',{name:'Call controls'}),mute=controls.locator('[data-live-mute]');
    assert.deepEqual(await controls.locator('button').allInnerTexts(),['Mute','Back to chat','End call']);
    const discs=await controls.locator('.call-disc').evaluateAll(nodes=>nodes.map(el=>{
      const box=el.getBoundingClientRect(),icon=el.querySelector('svg').getBoundingClientRect();
      return {x:box.x,y:box.y,w:box.width,h:box.height,icon:icon.width};
    }));
    assert(discs.every(d=>d.w===56&&d.h===56&&d.icon===24&&d.y===discs[0].y));
    assert(Math.abs((discs[1].x-discs[0].x)-(discs[2].x-discs[1].x))<1);
    const box=await panel.boundingBox();
    assert(box.x>=0&&box.x+box.width<=viewport.width+1);
    if(viewport.width>767)assert(box.x>viewport.width/2);
    // Resize the same connected call and measure the visible distance below its timer.
    const sizes=viewport.width<768?[viewport]:[{width:1280,height:800},{width:1920,height:1080},viewport];
    for(const size of sizes){
      await page.setViewportSize(size);
      await page.waitForFunction(()=>document.querySelector('[data-live-clock]')?.textContent.includes('remaining'));
      const geometry=await panel.evaluate(panel=>{
        const rect=panel.getBoundingClientRect(),timer=panel.querySelector('[data-live-clock]').getBoundingClientRect();
        const header=panel.querySelector('.eden-header'),portrait=header.querySelector('.eden-portrait').getBoundingClientRect();
        const padding=Number.parseFloat(getComputedStyle(panel).paddingBottom)||0;
        return {width:innerWidth,height:rect.height,bottom:innerHeight-rect.bottom,right:innerWidth-rect.right,
          timerInset:Math.round(rect.bottom-timer.bottom-padding),portrait:portrait.width,divider:getComputedStyle(header).borderBottomWidth};
      });
      assert(geometry.timerInset>=24&&geometry.timerInset<=32,JSON.stringify(geometry));
      assert.equal(geometry.portrait,size.width<768?80:88);assert.equal(geometry.divider,'0px');
      assert(Math.abs(geometry.bottom-(size.width<768?0:20))<2);
      assert(Math.abs(geometry.right-(size.width<768?0:20))<2);
      assert.match(await page.locator('[data-live-clock]').innerText(),/^\d+:\d{2} remaining$/);
      console.log('Call layout',JSON.stringify(geometry));
      if(output)await page.screenshot({path:output+'/layout-'+size.width+'.png'});
    }
    const wave=page.locator('[data-call-wave]');
    const heights=()=>[...document.querySelectorAll('[data-call-wave] span')].map(bar=>bar.getBoundingClientRect().height);
    const quiet=()=>[...document.querySelectorAll('[data-call-wave] span')].every(bar=>Math.abs(bar.getBoundingClientRect().height-3)<.1);
    const moving=()=>[...document.querySelectorAll('[data-call-wave] span')].some(bar=>bar.getBoundingClientRect().height>5);
    assert.equal(await wave.locator('span').count(),9);
    await page.waitForFunction(quiet);
    // A measured microphone tone animates the bars; the same stream then supplies silence.
    await page.evaluate(()=>window.sendTestTone(.65));
    await page.waitForFunction(moving);
    const micPeak=Math.max(...await page.evaluate(heights));
    if(output)await page.screenshot({path:output+'/'+(viewport.width<768?'mobile':'desktop')+'.png'});
    await page.waitForFunction(quiet);
    await page.emulateMedia({reducedMotion:'reduce'});assert(!await wave.isVisible());
    await page.emulateMedia({reducedMotion:'no-preference'});
    // Muting capture must leave an already scheduled assistant reply playing.
    // Alternate audible PCM and digital silence inside a single assistant reply.
    const silence=Buffer.alloc(tone.length);
    const replyPCM=Buffer.concat([tone,tone,tone,silence,silence,tone,tone,tone]).toString('base64');
    wire.send(JSON.stringify({serverContent:{modelTurn:{parts:[{inlineData:{data:replyPCM,mimeType:'audio/pcm;rate=24000'}}]}}}));
    wire.send(JSON.stringify({serverContent:{generationComplete:true,turnComplete:true}}));
    await page.waitForFunction(()=>document.querySelector('[data-eden-state=speaking]'));
    assert(await page.locator('[data-live-interrupt]').isVisible());
    assert((await panel.boundingBox()).height>box.height+25,'The contextual interrupt control expands the panel');
    await mute.click();assert.equal(await mute.getAttribute('aria-pressed'),'true');
    await page.waitForFunction(moving);
    const playbackPeak=Math.max(...await page.evaluate(heights));
    await page.waitForFunction(quiet);
    await page.waitForFunction(moving);
    await page.waitForFunction(quiet);
    await page.evaluate(()=>window.sendTestTone(.35));
    await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,200)));
    assert(await page.evaluate(quiet),'A muted microphone cannot move the bars');
    assert.equal(await mute.innerText(),'Unmute');
    await controls.getByRole('button',{name:'Back to chat'}).click();
    const back=page.getByRole('button',{name:/Return to call.*Mic muted/});
    assert(await back.isVisible());assert(!await controls.isVisible());
    assert.equal(await draft.inputValue(),'Keep this draft');assert(await reply.isVisible());
    const mutedPackets=packets;
    await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,220)));
    assert.equal(packets,mutedPackets);
    await back.click();await mute.click();assert.equal(await mute.getAttribute('aria-pressed'),'false');
    // Navigation runs through the real action adapter. Pause reconciliation to inspect minimization.
    for(const target of ['about','give']){
      reconciliation=Promise.withResolvers();allowResult=Promise.withResolvers();
      wire.send(JSON.stringify({toolCall:{functionCalls:[{id:'open-'+target,name:'perform_public_resource_action',args:{type:'navigate-public',page:target}}]}}));
      await page.waitForURL('**/'+target,{timeout:12000});
      const result=await Promise.race([reconciliation.promise,new Promise((_,reject)=>{const timer=setTimeout(()=>reject(Error('No reconciled result')),10000);timer.unref();})]);
      assert.equal(result.outcome,'done');assert(!await panel.isVisible());
      allowResult.resolve();
      if(target==='about')await panel.waitFor({state:'visible'});
      else await page.locator('[data-dock-call]').click();
    }
    const release=page.waitForResponse(r=>r.url().endsWith('/live/end'));
    await controls.getByRole('button',{name:'End call'}).click();await release;
    assert.equal(await draft.inputValue(),'Keep this draft');assert(await reply.isVisible());
    assert(await page.evaluate(()=>window.testTracks.length===1&&window.testTracks.every(t=>t.readyState==='ended')));
    assert.deepEqual({tokens,sockets,ended},{tokens:1,sockets:1,ended:1});
    assert.match(await page.locator('[data-live-state]').innerText(),/ended/i);
    assert(!await wave.isVisible());
    assert(await wave.locator('span').evaluateAll(bars=>bars.every(bar=>!bar.style.transform)));
    console.log('Measured bars',JSON.stringify({width:viewport.width,micPeak,playbackPeak,restHeight:3,mutedInputStill:true,hiddenOnEnd:true}));
    console.log('PASS',viewport.width,'three aligned controls, real levels, mute, call continuity, action navigation and microphone release');
    const chatEnded=page.waitForResponse(r=>r.url().endsWith('/hosted/end'));
    await page.locator('[data-reset]').click();await chatEnded;
    await context.close();
  }
} finally {await browser?.close();await server?.close();}

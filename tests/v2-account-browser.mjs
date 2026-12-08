// The UI, browser storage and Supabase SDK are real. The provider HTTP responses
// and org/account API data below are synthetic and never reach a remote service.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const origin = 'http://127.0.0.1:4271';
const provider = 'https://abcdefghijklmnopqrst.supabase.co';
Object.assign(process.env, {
  VITE_SUPABASE_URL: provider, SUPABASE_URL: provider,
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abcdefghijklmnopqrstuvwxyz0123456789',
  VITE_GOOGLE_AUTH_ENABLED: 'true', VITE_ACCOUNT_ALLOWED_ORIGINS: origin,
});
const server = await createServer({ server: { host:'127.0.0.1', port:4271, strictPort:true }, logLevel:'error' });
const axe=process.env.V2_AXE?await readFile(process.env.V2_AXE,'utf8'):null;
async function accessibility(page,selector){if(!axe)return;await page.evaluate(axe);assert.deepEqual(await page.evaluate(async selector=>(await window.axe.run(document.querySelector(selector),{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa']})).violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)})),selector),[]);}
let browser;
try {
  await server.listen();
  browser = await chromium.launch({channel:'chrome',headless:true});
  const context = await browser.newContext();
  await context.addInitScript(() => {
    const seen = new Set();
    const observer = new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches('.account-entry')) seen.add(node);
        for (const shell of node.querySelectorAll('.account-entry')) seen.add(shell);
      }
    });
    observer.observe(document,{childList:true,subtree:true});
    window.entryShells = seen;
  });
  const page = await context.newPage();
  const evidence = process.env.V2_BROWSER_EVIDENCE;
  async function screenshot(name) {
    if (!evidence) return;
    await mkdir(evidence,{recursive:true});
    await page.screenshot({path:join(evidence,name+'.png')});
  }
  async function captureViewports(name) {
    if (!evidence) return;
    const original=page.viewportSize();
    for (const [width,height] of [[320,568],[390,844],[768,1024],[1440,900]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(async()=>{await document.fonts.ready; await Promise.all([...document.images].filter(i=>i.loading!=='lazy').map(i=>i.decode().catch(()=>{})));});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await screenshot(name+'-'+width);
    }
    await page.setViewportSize(original);
  }
  const user = {id:'aaaa0000-0000-4000-8000-000000000001',email:'reviewer@example.invalid',
    email_confirmed_at:'2026-01-02T00:00:00Z',created_at:'2026-01-02T00:00:00Z',aud:'authenticated'};
  const enc = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const outsider = {...user,id:'bbbb0000-0000-4000-8000-000000000002',email:'outsider@example.invalid'};
  const issued = new Map(), accountReads = new Set();
  function issue(principal,lifetime) {
    const payload={sub:principal.id,role:'authenticated',jti:String(issued.size+1),exp:Math.floor(Date.now()/1000)+lifetime};
    const jwt=enc({alg:'HS256',typ:'JWT'})+'.'+enc(payload)+'.c2ln';
    issued.set(jwt,principal);
    return jwt;
  }
  function bearer(route) {
    const match=/^Bearer (\S+)$/.exec(route.request().headers().authorization??'');
    const jwt=match?.[1], principal=issued.get(jwt);
    assert(principal,'The request must carry a token issued by the fixture provider');
    return {jwt,principal};
  }
  const initialToken=issue(user,3600);
  let refreshedToken;
  const resourceFixture={id:'11111111-1111-4111-8111-111111111111',title:'Synthetic local directory resource',summary:'Isolated browser fixture.',description:'Isolated browser fixture.',category_slugs:['food'],organization:{id:'22222222-2222-4222-8222-222222222222',name:'Synthetic local organization'},location:{city:'Harrisburg',state:'PA',address_label:'',latitude:40.27,longitude:-76.88},contact:{phone:null,website_url:null,directions_url:null},hours:[],eligibility_text:null,cost_summary:null,data_kind:'sourced_unverified',source_recorded_at:null,source:{url:null,recorded_at:null},distance_miles:0};
  const claims = [];
  const personal = new Map();
  const empty = () => ({preferences:null,saved:[],notifications:[]});
  const personalFor = principal => {if(!personal.has(principal.id))personal.set(principal.id,empty());return personal.get(principal.id);};
  let administrator = false, cancelGoogle = false, failPreferences = false, assigned = false;
  let providerUnavailable = false;
  let challenge, exchanges = 0, refreshes = 0, loads = 0, appLogout = 0, providerLogout = 0;
  await context.route(provider+'/**',async route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/auth/v1/settings') return route.fulfill(providerUnavailable ? {status:503,json:{}} : {json:{external:{google:true}}});
    if (url.pathname === '/auth/v1/authorize') {
      assert.equal(url.searchParams.get('provider'),'google');
      assert.equal(url.searchParams.get('code_challenge_method'),'s256');
      assert.equal(url.searchParams.get('redirect_to'),origin+'/auth/callback');
      if (cancelGoogle) {
        cancelGoogle = false;
        return route.fulfill({status:302,headers:{location:origin+'/auth/callback?error=access_denied'}});
      }
      challenge = url.searchParams.get('code_challenge');
      return route.fulfill({status:302,headers:{location:origin+'/auth/callback?code=synthetic_single_use_code'}});
    }
    if (url.pathname === '/auth/v1/token') {
      const data = route.request().postDataJSON();
      let accessToken;
      if (url.searchParams.get('grant_type') === 'refresh_token') {
        assert.equal(data.refresh_token,'local-test-refresh');
        refreshes++;
        accessToken=refreshedToken=issue(user,7200);
      } else {
        assert.equal(url.searchParams.get('grant_type'),'pkce');
        assert.equal(data.auth_code,'synthetic_single_use_code');
        assert.equal(createHash('sha256').update(data.code_verifier).digest('base64url'),challenge);
        exchanges++;accessToken=initialToken;
      }
      return route.fulfill({json:{user,access_token:accessToken,refresh_token:'local-test-refresh',expires_in:3600,
        token_type:'bearer',provider_token:'provider-token-never-store'}});
    }
    if (url.pathname === '/auth/v1/logout') {
      assert.equal(bearer(route).principal.id,providerLogout===0?outsider.id:user.id);
      providerLogout++;
      assert.equal(url.searchParams.get('scope'),'local');
      return route.fulfill({json:{}});
    }
    if (url.pathname === '/auth/v1/user') return route.fulfill({json:bearer(route).principal});
    throw new Error('Unexpected synthetic provider path '+url.pathname);
  });
  await context.route(origin+'/api/v1/**',async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/org/status')) return route.fulfill({json:{configured:true,email_enabled:false,management_enabled:false,features:{personal:true,claims:true,management:true,opportunities:true,review:true}}});
    if(path.endsWith('/locations/status'))return route.fulfill({json:{configured:false,referenceConfigured:true}});
    if(path.endsWith('/geoapify/status'))return route.fulfill({json:{enabled:false}});
    if(path.endsWith('/resources/'+resourceFixture.id))return route.fulfill({json:resourceFixture});
    if(path.endsWith('/resources/search')||path.endsWith('/resources'))return route.fulfill({json:{items:[resourceFixture],total:1,page:1,page_size:20,has_next:false,search_center:{latitude:40.27,longitude:-76.88}}});
    if(path.endsWith('/opportunities/status'))return route.fulfill({json:{enabled:true}});
    if(path.includes('/org/personal')){
      const {principal}=bearer(route),data=personalFor(principal),body=route.request().method==='GET'?{}:route.request().postDataJSON();
      if(path.endsWith('/preferences')){
        if (failPreferences) {
          failPreferences=false;
          return route.fulfill({status:503,json:{error:{code:'UNAVAILABLE',message:'Preferences temporarily unavailable.'}}});
        }
        data.preferences=body;return route.fulfill({json:{ok:true}});}
      if(path.endsWith('/save')){if(!data.saved.some(x=>x.id===body.id&&x.kind===body.kind))data.saved.push({...body,title:'Synthetic saved reference',available:true,href:'/give'});return route.fulfill({json:{ok:true}});}
      if(path.endsWith('/remove')){data.saved=data.saved.filter(x=>x.id!==body.id||x.kind!==body.kind);return route.fulfill({json:{ok:true}});}
      if(path.endsWith('/read'))return route.fulfill({json:{ok:true}});
      return route.fulfill({json:data});
    }
    if(path.endsWith('/org/opportunities'))return route.fulfill({json:{items:[]}});
    if(path.endsWith('/org/admin/opportunities'))return route.fulfill({json:{items:[],reports:[]}});
    if (path.endsWith('/org/account')) {
      // A read already in flight can arrive after refresh or a cross-tab sign-in.
      // Its own issued credential determines which principal and data it sees.
      const {jwt,principal}=bearer(route);
      accountReads.add(jwt);loads++;
      return route.fulfill({json:{id:principal.id,role:administrator&&principal===user?'admin':'user',organizations:[],
        claims:principal===user?claims:[],listings:assigned&&principal===user?[{
          id:resourceFixture.id, organization_name:'Synthetic local organization', title:'Synthetic resource',
          site_name:'Local fixture site', city:'Harrisburg', state:'PA', status:'active', version:1
        }]:[],revisions:[]}});
    }
    if (path.endsWith('/org/claims')) {
      assert.equal(route.request().method(),'POST');
      const {jwt,principal}=bearer(route);
      assert(principal===user&&jwt===refreshedToken,'Claim submission must use the refreshed first identity');
      claims.push({...route.request().postDataJSON(),id:'fixture-claim',status:'pending',created_at:'2026-11-08T12:00:00Z'});
      return route.fulfill({status:202,json:{status:'pending'}});
    }
    if (path.endsWith('/org/session/logout')) {
      assert.equal(bearer(route).principal.id,appLogout===0?outsider.id:user.id);
      appLogout++; return route.fulfill({json:{signed_out:true}});
    }
    if (path.endsWith('/org/admin')) {
      const {principal}=bearer(route);
      if (administrator && principal===user) return route.fulfill({json:{claims:[],revisions:[],listings:[],memberships:[],audit:[]}});
      return route.fulfill({status:403,json:{error:{code:'ACCESS_DENIED',message:'Administrator access is required.'}}});
    }
    return route.fulfill({json:{}});
  });
  // A slow or failed status response cannot displace the parser-created foreground.
  let deliverStatus;
  const pendingStatus = new Promise(resolve => { deliverStatus = resolve; });
  const statusPath = origin+'/api/v1/org/status';
  await page.route(statusPath,async route => { await pendingStatus; await route.fulfill({status:503,json:{}}); });
  await page.route('**/entry-courtyard-*.webp',route=>route.abort('failed'));
  const documentResponse = await page.goto(origin+'/account',{waitUntil:'domcontentloaded'});
  const initialHtml = await documentResponse.text();
  assert(initialHtml.includes('class="account-entry"') && initialHtml.includes('id="app" hidden'));
  await page.locator('dialog:modal').waitFor();
  assert(await page.locator('#dialogGoogle').isDisabled());
  assert(await page.locator('dialog [data-guest]').isVisible());
  assert(await page.locator('#app').isHidden());
  await page.locator('.preview').evaluate(el=>window.firstEntryBackground=el);
  deliverStatus();
  const tryAgain=page.getByRole('button',{name:'Try again',exact:true});
  await tryAgain.waitFor();
  await page.unroute(statusPath);
  await tryAgain.click();
  await page.locator('#dialogGoogle:enabled').waitFor();
  assert(await page.locator('.preview').evaluate(el=>el===window.firstEntryBackground));
  assert.equal(await page.evaluate(()=>window.entryShells.size),1);
  await page.unroute('**/entry-courtyard-*.webp');
  await page.goto(origin+'/give');
  await page.goto(origin+'/account',{referer:origin+'/give'});
  await page.locator('dialog:modal [data-guest]').click();
  await page.waitForURL(origin+'/give');
  await page.goto(origin+'/account?intent=request');
  await page.locator('dialog:modal [data-guest]').waitFor();
  await page.keyboard.press('Escape');
  await page.waitForURL(origin+'/organizations');
  await page.goto(origin+'/account?intent=request');
  await page.getByRole('button',{name:'Continue with Google'}).waitFor();
  await accessibility(page,'.og-focused-dialog');
  await captureViewports('signin');
  await screenshot('local-synthetic-organization-sign-in');
  const preview=page.locator('.account-entry .preview');
  assert(await preview.evaluate(e=>e.inert && e.getAttribute('aria-hidden')==='true' && getComputedStyle(e).filter==='blur(15px)'));
  assert.equal(await preview.locator('a,button,input,iframe,script').count(),0);
  assert(await page.locator('#app').isHidden());
  assert.equal(await page.locator('.eden-launch').count(),0);
  await page.setViewportSize({width:640,height:450});
  await page.evaluate(()=>document.documentElement.style.zoom='2');
  const bounds=await page.locator('dialog').boundingBox();
  assert(bounds.x>=0 && bounds.x+bounds.width<=641);
  await page.evaluate(()=>document.documentElement.style.zoom='1');
  await page.setViewportSize({width:1280,height:900});
  const media=await context.newCDPSession(page);
  await media.send('Emulation.setEmulatedMedia',{features:[
    {name:'prefers-reduced-transparency',value:'reduce'},
    {name:'prefers-reduced-motion',value:'reduce'},
    {name:'prefers-contrast',value:'more'}
  ]});
  assert(await page.locator('dialog').evaluate(d=>getComputedStyle(d).boxShadow==='none'));
  await accessibility(page,'.og-focused-dialog');
  await media.send('Emulation.setEmulatedMedia',{features:[]});
  await media.detach();
  await preview.evaluate(node=>window.originalPreview=node);
  providerUnavailable=true;
  await page.getByRole('button',{name:'Continue with Google'}).click();
  await page.getByRole('status').filter({hasText:'Sign-in is temporarily unavailable'}).waitFor();
  assert(await preview.evaluate(node=>window.originalPreview===node));
  assert(await page.getByRole('link',{name:'Continue as guest'}).isVisible());
  providerUnavailable=false;
  // Simulate session storage becoming unavailable during OAuth initiation.
  await page.evaluate(()=>{
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key==='ourground.google.pkce.pending'){
        Storage.prototype.setItem=original;
        throw new Error('Storage unavailable');
      }
      return original.call(this,key,value);
    };
    const button=document.querySelector('#dialogGoogle');
    button.click();button.click();
  });
  await page.locator('#dialogSignInStatus').filter({hasText:/could not be started/}).waitFor();
  assert(await page.getByRole('button',{name:'Continue with Google'}).isEnabled());
  assert.equal(await page.locator('dialog[open]').count(),1);
  cancelGoogle=true;
  await page.getByRole('button',{name:'Continue with Google'}).click();
  await page.locator('#dialogSignInStatus').filter({hasText:/canceled/}).waitFor();
  assert.equal(page.url(),origin+'/account?intent=request');
  assert.equal(await page.locator('dialog[open]').count(),1);
  await page.getByRole('button',{name:'Continue with Google'}).click();
  await page.locator('#accountWorkspace').waitFor();
  assert.equal(exchanges,1);
  await page.getByRole('heading',{name:'Saved resources',exact:true}).waitFor();
  assert.equal(await page.getByRole('dialog').count(),0,'Specific organization sign-in skips optional onboarding');
  await page.locator('#personalPreferences input[value=find]').check();
  await page.locator('#personalPreferences input[value=give]').check();
  await page.locator('#personalPreferences input[value=represent]').check();
  const savedPreferences = page.waitForResponse(r=>r.url().endsWith('/org/personal/preferences') && r.request().method()==='PUT');
  await page.getByRole('button',{name:'Save preferences',exact:true}).click();
  await savedPreferences;
  await page.getByRole('button',{name:'Save preferences',exact:true}).waitFor();
  assert.deepEqual(personalFor(user).preferences.interests,['find','give','represent']);
  assert.equal(await page.locator('#serviceList a').count(),0,'Preferences grant no authority');
  await page.goto(origin+'/support?resource='+resourceFixture.id);
  await page.getByRole('button',{name:'Save resource',exact:true}).click();
  await page.getByRole('button',{name:'Saved to My Account',exact:true}).waitFor();
  assert.equal(personalFor(user).saved.length,1,'Inline directory details save the current actual record');
  await page.goto(origin+'/account?intent=request'); await page.getByRole('link',{name:'Synthetic saved reference',exact:true}).waitFor();
  await page.getByRole('button',{name:'Remove Synthetic saved reference'}).click();
  await page.getByText('No saved resources yet.',{exact:false}).waitFor();
  assert.equal(personalFor(user).saved.length,0);
  await accessibility(page,'#personalWorkspace');
  await page.evaluate(()=>window.scrollTo(0,0));
  await captureViewports('my-account');
  await screenshot('v2-personal-workspace');
  for(const width of [390,768,1280]){await page.setViewportSize({width,height:900});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await screenshot('v2-account-'+width);}
  await page.setViewportSize({width:1280,height:900});
  assert.equal(new URL(page.url()).search,'?intent=request');
  assert(await page.locator('#claimTitle').isVisible());
  assert(await page.locator('#adminLink').isHidden());
  assert(!await page.evaluate(()=>JSON.stringify(localStorage).includes('provider-token-never-store')));
  await page.evaluate(()=>{
    const key = Object.keys(localStorage).find(name=>name.endsWith('-auth-token'));
    const session = JSON.parse(localStorage.getItem(key));
    session.expires_at = Math.floor(Date.now()/1000)-1;
    localStorage.setItem(key,JSON.stringify(session));
  });
  await page.reload(); await page.locator('#accountWorkspace').waitFor();
  assert.equal(refreshes,1);
  assert(accountReads.has(initialToken)&&accountReads.has(refreshedToken),'Account reads must use both initial and refreshed credentials');
  assert(loads >= 2,'session survives reload with a fresh server authorization check');
  await page.locator('[name=organization_name]').fill('Fictional verification organization');
  await page.locator('[name=location]').fill('Synthetic location, Harrisburg, PA');
  await page.locator('[name=applicant_role]').fill('Listing representative');
  await page.locator('[name=contact_email]').fill(user.email);
  await page.getByRole('button',{name:'Submit access request'}).click();
  await page.locator('#claimList').getByText('Pending review').waitFor();
  await page.locator('#accountStatus').filter({hasText:/pending review/}).waitFor();
  assert(await page.locator('#adminLink').isHidden());
  assert.equal(await page.locator('#serviceList a').count(),0);
  await page.locator('#requestsTitle').evaluate(el=>el.scrollIntoView());
  await captureViewports('organization-access');
  await screenshot('local-synthetic-organization-pending');
  await page.goto(origin+'/account/administration');
  await page.getByText('Administrator access is required.').waitFor();
  // Establish a second verified fixture identity through the SDK in another tab,
  // exercising its real auth broadcast with no intervening SIGNED_OUT event.
  administrator = true;
  const adminView = await context.newPage();
  await adminView.goto(origin+'/account/administration');
  await adminView.locator('#adminWorkspace').waitFor();
  await page.goto(origin+'/account');
  await page.locator('#accountWorkspace').waitFor();
  await page.locator('#adminLink').waitFor();
  await page.locator('#claimList').getByText('Pending review').waitFor();
  // Keep the first user's admin grant active: only the second user's session
  // can explain why this previously authorized workspace becomes inaccessible.
  const outsiderToken=issue(outsider,3600);
  await page.evaluate(async (access_token)=>{
    const {authClient} = await import('/src/backend-client.ts');
    const {error} = await authClient().auth.setSession({access_token,refresh_token:'second-test-refresh'});
    if (error) throw error;
  },outsiderToken);
  await adminView.getByText('Administrator access is required.').waitFor();
  assert(await adminView.locator('#adminWorkspace').isHidden());
  await page.locator('#accountStatus[data-state=success]').filter({hasText:/Request organization access below/}).waitFor();
  assert.equal(await page.locator('#personalPreferences input[value=give]').isChecked(),false,'Account switching clears prior private interests');
  assert(accountReads.has(outsiderToken),'Current workspace must be fetched under the second identity');
  assert(await page.locator('#adminLink').isHidden());
  assert.equal(await page.locator('#claimList').getByText('Pending review').count(),0,'Prior user claim must leave the current workspace');
  await page.getByRole('button',{name:'Sign out'}).click();
  await page.getByRole('button',{name:'Continue with Google'}).waitFor();
  assert(await page.locator('#accountWorkspace').isHidden());
  assert.equal(appLogout,1); assert.equal(providerLogout,1);
  await page.goto(origin+'/auth/callback?code=synthetic_replay_code&next=https://example.invalid');
  await page.locator('#dialogSignInStatus').filter({hasText:/invalid|expired/}).waitFor();
  assert.equal(page.url(),origin+'/account');
  assert.equal(exchanges,1,'rejected callback never exchanges a code');
  personal.delete(user.id);
  await page.reload();
  await page.getByRole('button',{name:'Continue with Google'}).click();
  await page.getByRole('dialog',{name:'Make Our Ground yours.'}).waitFor();
  await accessibility(page,'.og-focused-dialog');
  assert.equal(await page.evaluate(()=>window.entryShells.size),1,'Callback and optional onboarding share one background');
  await captureViewports('preferences');
  assert.equal(await page.getByRole('dialog').locator('input:checked').count(),0,'No onboarding interest is preselected');
  await page.keyboard.press('Tab');
  assert(await page.getByRole('dialog').evaluate(e=>e.contains(document.activeElement)),'Keyboard focus stays in the modal');
  assert(await page.locator('#app').isHidden());
  failPreferences=true;
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').getByRole('status').filter({hasText:/temporarily unavailable/}).waitFor();
  assert.equal(await page.locator('dialog[open]').count(),1);
  await page.getByRole('button',{name:'Not now',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'detached'});
  assert.equal(personalFor(user).preferences.onboarding,'dismissed');
  await page.reload();await page.locator('#personalPreferences').waitFor();
  assert.equal(await page.getByRole('dialog').count(),0,'Skipped onboarding stays skipped');
  await page.getByRole('button',{name:'Request account deletion',exact:true}).click();
  await page.getByRole('dialog',{name:'Request account deletion.'}).waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog').count(),0);
  assert.equal(await page.getByRole('button',{name:'Request account deletion',exact:true}).evaluate(e=>e===document.activeElement),true,'Dismissal restores focus');
  await page.setViewportSize({width:640,height:450});await page.evaluate(()=>document.documentElement.style.zoom='2');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Account reflows at 200% zoom');
  await page.evaluate(()=>document.documentElement.style.zoom='1');
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await page.getByRole('button',{name:'Continue with Google'}).waitFor();
  const resourceId='11111111-1111-4111-8111-111111111111';
  await page.evaluate(async id=>{const {savePublicItem}=await import('/src/personal-saves.ts');await savePublicItem('resource',id,'/resources/'+id);},resourceId);
  await page.waitForURL(origin+'/account');
  await page.getByRole('button',{name:'Continue with Google'}).click();
  // Resource bookmarks immediately replace their URL with the inline support detail.
  await page.waitForURL(url=>url.origin===origin && url.pathname==='/support' && url.searchParams.get('resource')===resourceId);
  await page.getByRole('button',{name:'Save resource',exact:true}).waitFor();
  assert.equal(personalFor(user).saved.filter(item=>item.id===resourceId).length,1,'Anonymous save completes once after PKCE sign-in');
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('ourground.account.intent')),null,'Consumed save intent cannot replay');
  assert.equal(await page.getByRole('dialog',{name:'Make Our Ground yours.'}).count(),0,'Specific save task is not interrupted by onboarding');
  assigned=true;
  await page.goto(origin+'/account');
  await page.locator('#serviceList a').waitFor();
  await page.locator('#opportunityWorkspace').scrollIntoViewIfNeeded();
  assert.equal(await page.locator('.account-entry').count(),0);
  await captureViewports('organization-workspace');

  personal.delete(user.id);
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await page.getByRole('button',{name:'Continue with Google'}).click();
  const onboarding=page.getByRole('dialog',{name:'Make Our Ground yours.'});
  await onboarding.getByRole('checkbox',{name:/Find support/}).check();
  await onboarding.getByRole('checkbox',{name:/Give support/}).check();
  await onboarding.getByRole('button',{name:'Continue',exact:true}).click();
  await onboarding.waitFor({state:'detached'});
  assert.deepEqual(personalFor(user).preferences.interests,['find','give']);
  assert.equal(personalFor(user).preferences.onboarding,'completed');
  await page.locator('.account-entry').waitFor({state:'detached'});
  assert.equal(await page.locator('.account-entry').count(),0);
  assert.notEqual(await page.evaluate(()=>getComputedStyle(document.documentElement).overflow),'hidden');
  // The phone email path uses the installed SDK, a confirmed fixture identity and
  // real PKCE challenge verification. These requests stay on the fixture provider.
  await page.evaluate(()=>{localStorage.clear();sessionStorage.clear();});
  await page.setViewportSize({width:1440,height:900});
  await page.goto(origin+'/account');
  const desktopEmail=page.getByRole('button',{name:'Sign in with email'});
  await desktopEmail.click();
  await page.getByLabel('Email address',{exact:true}).filter({visible:true}).waitFor();
  assert(await page.getByRole('button',{name:'Forgot password?'}).isVisible());
  assert(await page.getByRole('button',{name:'Create account'}).isVisible());
  await page.getByRole('button',{name:'Back to sign-in'}).click();
  assert(await desktopEmail.isVisible());
  assert(await page.getByRole('button',{name:'Continue with Google'}).isVisible());
  assert(await page.getByRole('link',{name:'Continue as guest'}).isVisible());
  await page.setViewportSize({width:390,height:844});
  let passwordAttempts=0,emailChallenge='',updated=false;
  await page.route(provider+'/**',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/auth/v1/token'&&url.searchParams.get('grant_type')==='password'){
      const body=route.request().postDataJSON();assert.equal(body.email,user.email);passwordAttempts++;
      if(passwordAttempts===1)return route.fulfill({status:400,json:{error_code:'invalid_credentials',msg:'Invalid login credentials'}});
      return route.fulfill({json:{user,access_token:issue(user,3600),refresh_token:'local-test-refresh',expires_in:3600,token_type:'bearer'}});
    }
    if(url.pathname==='/auth/v1/recover'||url.pathname==='/auth/v1/signup'){
      const body=route.request().postDataJSON();assert.equal(url.searchParams.get('redirect_to'),origin+'/auth/callback');
      assert.equal(body.code_challenge_method,'s256');emailChallenge=body.code_challenge;
      return route.fulfill({json:url.pathname.endsWith('signup')?user:{}});
    }
    if(url.pathname==='/auth/v1/token'&&emailChallenge){
      assert.equal(createHash('sha256').update(route.request().postDataJSON().code_verifier).digest('base64url'),emailChallenge);
      return route.fulfill({json:{user,access_token:issue(user,3600),refresh_token:'local-test-refresh',expires_in:3600,token_type:'bearer'}});
    }
    if(url.pathname==='/auth/v1/user'&&route.request().method()==='PUT'){
      updated=Boolean(route.request().postDataJSON().password);return route.fulfill({json:user});
    }
    return route.fallback();
  });
  const phoneForm=page.locator('[data-password-form]');
  await page.goto(origin+'/support');
  await page.evaluate(async id=>{const {savePublicItem}=await import('/src/personal-saves.ts');await savePublicItem('resource',id,'/resources/'+id);},resourceId);
  await page.waitForURL(origin+'/account');
  await page.getByRole('button',{name:'Sign in with email'}).click();
  await phoneForm.getByLabel('Email address').fill(user.email);await phoneForm.getByLabel('Password',{exact:true}).fill('Local fixture only 1');
  await phoneForm.locator('[data-show-password]').click();assert.equal(await phoneForm.locator('[name=password]').getAttribute('type'),'text');
  await phoneForm.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByText(/Sign-in failed/).waitFor();
  assert(await page.locator('[data-guest]').isVisible());
  await page.route('**/api/v1/org/personal/save',route=>route.fulfill({status:503,json:{error:{code:'UNAVAILABLE'}}}),{times:1});
  await phoneForm.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByText(/You are signed in. Your item could not be saved/).waitFor();
  await page.getByRole('button',{name:'Try again',exact:true}).click();
  await page.waitForURL(url=>url.pathname==='/support'&&url.searchParams.get('resource')===resourceId);
  assert.equal(personalFor(user).saved.filter(item=>item.id===resourceId).length,1);
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('ourground.account.intent')),null);
  await page.goto(origin+'/account');await page.locator('#savedResources').waitFor();
  await page.evaluate(()=>{localStorage.clear();sessionStorage.clear();});await page.reload();
  await page.getByRole('button',{name:'Sign in with email'}).click();await phoneForm.getByRole('button',{name:'Create account'}).click();
  await phoneForm.getByLabel('Email address').fill(user.email);await phoneForm.getByLabel('Password',{exact:true}).fill('Local fixture only 2');
  await phoneForm.getByRole('button',{name:'Create account'}).click();await page.getByText(/Check your email for a confirmation code/).waitFor();
  await phoneForm.getByRole('button',{name:'Back to sign-in'}).click();await page.getByRole('button',{name:'Sign in with email'}).click();
  await phoneForm.getByRole('button',{name:'Forgot password?'}).click();await phoneForm.getByLabel('Email address').fill(user.email);
  await phoneForm.getByRole('button',{name:'Send recovery email'}).click();await page.getByText(/If the address is eligible/).waitFor();
  await page.route('**/auth/v1/verify',async route=>{
    const {email,token,type}=route.request().postDataJSON();assert.equal(email,user.email);assert.equal(type,'recovery');
    if(token!=='12345678')return route.fulfill({status:403,json:{code:'otp_expired',message:'Code rejected'}});
    return route.fulfill({json:{user,access_token:issue(user,3600),refresh_token:'local-test-refresh',expires_in:3600,token_type:'bearer'}});
  });
  await phoneForm.getByLabel('Verification code').fill('00000000');await phoneForm.getByRole('button',{name:'Verify code'}).click();await page.getByText(/That code could not be verified/).waitFor();
  await phoneForm.getByLabel('Verification code').fill('12345678');await phoneForm.getByRole('button',{name:'Verify code'}).click();await page.getByRole('heading',{name:'Choose a new password'}).waitFor();
  await phoneForm.getByLabel('Password',{exact:true}).fill('Local fixture only 3');await phoneForm.getByRole('button',{name:'Save password'}).click();
  await page.locator('#savedResources').waitFor();assert(updated);
  console.log('PASS phone email: password sign-in, signup code entry, recovery code rejection and acceptance, replacement password and guest access.');
  console.log('PASS V2: synthetic provider, real SDK/browser: exact PKCE challenge, callback scrub, request return, session refresh, pending request without listing access, admin denial, cross-tab account change, logout and replay denial.');
} finally {
  await browser?.close();
  await server.close();
}

import assert from 'node:assert/strict';
import test from 'node:test';
import { accountMessage, handler, mailKiteDelivery } from '../supabase/functions/auth-email/index.ts';

const project = 'https://hrmocmvdmshoghclxyjs.supabase.co';
const site = 'https://ourground-staging-git-eden10-penuels-projects-aa802b06.vercel.app';
const event = {
  user: {email:'tester@example.invalid',user_metadata:{display_name:'ignored'}},
  email_data: {site_url:project+'/auth/v1', redirect_to:site+'/auth/callback', email_action_type:'signup', token:'12345678', token_hash:'fixture-hash'},
};
const request = () => new Request('https://example.invalid', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(event)});

test('approved account events contain a code in text and HTML and no account URL', () => {
  for (const action of ['signup','recovery']) {
    const message = accountMessage({...event,email_data:{...event.email_data,email_action_type:action}},project);
    assert.equal(message.from.address,'noreply@ourground-staging.mailk.us');
    for (const body of [message.text,message.html]) {
      assert(body.includes(event.email_data.token));
      for (const value of ['href=', 'src=', 'https:', event.user.email, event.email_data.token_hash]) assert(!body.includes(value));
    }
  }
});
test('the hook rejects unsupported events and mismatched environments before delivery', () => {
  for (const change of [{email_action_type:'invite'},{redirect_to:'https://example.invalid/auth/callback'}, {redirect_to:'https://ourground.vercel.app/auth/callback'},{token:'1234<script>'}]) {
    assert.equal(accountMessage({...event,email_data:{...event.email_data,...change}},project),undefined);
  }
  assert.equal(accountMessage(event,'https://amcqkonluwavilekgjww.supabase.co'),undefined);
});
test('signature or transport errors return a redacted failure without a second delivery path', async () => {
  let sends=0;
  const deliver=async()=>{sends++;throw Error('Private transport details');};
  const rejected=await handler({project,verify:()=>{throw Error('Private signature details');},deliver})(request());
  assert.equal(rejected.status,401);assert.equal(sends,0);
  const unavailable=await handler({project,verify:()=>event,deliver})(request());
  assert.equal(unavailable.status,503);assert.equal(sends,1);
  for (const result of [rejected,unavailable]) assert(!/Private|tester|12345678/.test(await result.text()));
});

test('HTTPS handoff uses the isolated sender, disables tracking and waits for provider acceptance', async () => {
  const message = accountMessage(event, project);
  const accept = async (url, request) => {
    assert.equal(url, 'https://api.mailkite.dev/v1/send');
    assert.equal(request.redirect, 'error');
    assert.equal(request.headers.Authorization, 'Bearer fixture');
    const body = JSON.parse(request.body);
    assert.equal(body.from, 'Our Ground <' + message.from.address + '>');
    assert.equal(body.to, event.user.email);
    assert.equal(body.headers, undefined);
    assert.equal(body.trackClicks, false);
    assert.equal(body.trackOpens, false);
    return Response.json({status:'sent', id:'msg_fixture'}, {status:202});
  };
  await mailKiteDelivery('fixture', accept)(message);
  for (const [status, body] of [[503, {}], [200, {}], [202, {status:'sent'}], [202, {id:'msg_fixture', status:'failed'}]]) {
    await assert.rejects(mailKiteDelivery('fixture', async () => Response.json(body, {status}))(message));
  }
});

test('the presentation deployment verifies signatures and refuses every email without a transport', async () => {
  for (const action of ['signup','recovery','magiclink','invite','email_change']) {
    const hook = handler({project, verify: () => ({...event, email_data: {...event.email_data, email_action_type: action}})});
    const result = await hook(request());
    assert.equal(result.status, 403);
    assert.equal((await result.json()).error.http_code, 403);
  }
  const unsigned = handler({project, verify: () => { throw Error(); }});
  assert.equal((await unsigned(request())).status, 401);
});

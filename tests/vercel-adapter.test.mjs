import assert from 'node:assert/strict';
import {fixtureRequest} from './eligible-fixture.mjs';
import { test } from 'node:test';

test('existing Vercel exports serve rewritten demo routes and reject anonymous edits', async () => {
  // This test file has its own Node test process. No database or external auth is used.
  process.env.BACKEND_DATA_MODE = 'demo';
  process.env.ALLOW_DEMO_DATA = 'true';
  const { GET, PATCH, PUT } = await import('../api/index.ts');
  const id = '11111111-1111-4111-8111-111111111111';
  const eligibleRequest=await fixtureRequest('http://local');
  const search = await GET(eligibleRequest('http://local/api/index?path=resources&lat=40.2732&lng=-76.8867&category=food'));
  assert.equal(search.status, 200);
  assert.equal((await search.json()).items[0].id, id);
  const detail = await GET(eligibleRequest('http://local/api/index?path=resources/' + id));
  const resource = await detail.json();
  assert.equal(resource.data_kind, 'fictional_demo');
  assert.equal(resource.contact.directions_url, null);
  // The shared dispatcher must not reinterpret a v1 query parameter as a different endpoint.
  const disguised=await GET(eligibleRequest('http://local/api/v1/unknown?path=resources/'+id));
  assert.equal(disguised.status,404);
  const missing = await GET(eligibleRequest('http://local/api/index?path=unknown'));
  assert.equal(missing.status, 404);
  assert.match(missing.headers.get('content-type'), /application\/json/);
  const denied = await PATCH(eligibleRequest('http://local/api/index?path=services/' + id, { method: 'PATCH', body: JSON.stringify({ expected_version: 1, title: 'Must not save' }) }));
  assert.equal(denied.status, 401);
  const preferences=await PUT(eligibleRequest('http://local/api/index?path=org/personal/preferences',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({interests:[],community:'',giving_types:[],onboarding:'dismissed',notifications:false})}));
  assert.match(preferences.headers.get('content-type'),/application\/json/);
  assert.equal(preferences.status,503,'PUT reaches the fail-closed account dispatcher when Auth is not configured');
  process.env.VERCEL_ENV='preview';process.env.VERCEL_PROJECT_ID='prj_eU9xRSetSQYTbkAce2cYIR5zx8c2';process.env.V2_RELEASE_MODE='protected_candidate';
  const ageDenied=await GET(new Request('https://candidate.vercel.app/api/index?path=opportunities'));
  assert.equal(ageDenied.status,403,'The function itself enforces candidate age admission without relying on middleware');

});

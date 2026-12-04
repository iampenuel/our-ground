import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
const connection = process.env.V2_TEST_DATABASE_URL;
if (!connection) throw Error('Set a disposable loopback V2_TEST_DATABASE_URL.');
const url = new URL(connection);
if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.startsWith('/ourground_v2')) throw Error('Only disposable loopback V2 databases allowed.');
const db = postgres(connection, { max: 1, prepare: false, ssl: false, onnotice() {} });
const rollback = Error('ROLLBACK_SYNTHETIC_V2');
test('real database: reviewed lifecycle, scoped authority, deterministic search and publication withdrawal', async t => {
  try { await db.begin(async tx => {
    const rep = randomUUID(), admin = randomUUID(), outsider = randomUUID(), org = randomUUID(), loc = randomUUID(), service = randomUUID(), otherService = randomUUID();
    for (const id of [rep, admin, outsider]) await tx`insert into app_private.app_users(id) values(${id})`;
    await tx`update app_private.app_users set role='admin' where id=${admin}`;
    // Synthetic fixtures exist only inside this rolled-back, loopback transaction.
    await tx`insert into app_private.organizations(id,name,status,is_demo,website_url) values(${org},'Synthetic isolated V2 organization','published',false,'https://community.org')`;
    await tx`insert into app_private.service_locations(id,organization_id,site_name,city,state,point,status,is_demo) values(${loc},${org},'Synthetic local site','Harrisburg','PA',extensions.st_setsrid(extensions.st_makepoint(-76.88,40.27),4326)::extensions.geography,'published',false)`;
    for (const id of [service, otherService]) await tx`insert into app_private.services(id,organization_id,location_id,title,source_url,status,is_demo) values(${id},${org},${loc},'Synthetic isolated service','https://community.org/services','published',false)`;
    await tx`set local role our_ground_api`;
    const orgCall = async (actor, action, input = {}) => (await tx`select app_private.organization_request(${actor}::uuid,${action},${tx.json(input)},${randomUUID()}::uuid,${'a'.repeat(64)}) result`)[0].result;
    const claim = await orgCall(rep, 'claims.create', { organization_name: 'Synthetic isolated V2 organization', website_url: 'https://community.org', location: 'Synthetic site, Harrisburg, PA', applicant_role: 'Synthetic coordinator', contact_email: 'fixture@example.invalid', contact_phone: null, explanation: 'Synthetic isolated authority test.' });
    await orgCall(admin, 'admin.claim.decide', { claim_id: claim.id, decision: 'approved', service_id: service, review_note: 'Synthetic authority independently reviewed.', source_url: 'https://community.org/staff' });
    const call = async (actor, action, input = {}) => (await tx`select app_private.opportunity_request(${actor}::uuid,${action},${tx.json(input)},${randomUUID()}::uuid,${'a'.repeat(64)}) result`)[0].result;
    const deny = (fn, code) => assert.rejects(tx.savepoint(fn), e => e.code === 'P0001' && e.message === code);
    const search = async (type = null, lat = 40.27, lng = -76.88) => (await tx`select app_private.public_opportunity_search(${lat},${lng},10,${type},null,1) result`)[0].result;
    const doc = { type: 'food', category: 'nonperishable_food', title: 'Synthetic food collection', description: 'Isolated test content, never a real opportunity.', instructions: 'Contact the synthetic coordinator before giving.', restrictions: '', requirements: '', contribution_url: 'https://community.org/give', starts_at: null, expires_at: new Date(Date.now() + 7 * 86400000).toISOString() };
    let item;
    await t.test('no role, membership, or cross-listing authority can be forged', async () => {
      await deny(() => call(outsider, 'opportunity.create', { service_id: service, document: doc }), 'OG_NOT_FOUND');
      await deny(() => call(rep, 'opportunity.create', { service_id: otherService, document: doc }), 'OG_NOT_FOUND');
      await deny(() => call(rep, 'opportunity.admin.queue'), 'OG_ACCESS_DENIED');
      await assert.rejects(tx.savepoint(sp => sp`select * from app_private.community_opportunities`));
      item = await call(rep, 'opportunity.create', { service_id: service, document: doc });
      assert.equal(item.status, 'draft'); assert.equal((await search()).total, 0);
      assert.equal((await call(outsider, 'opportunity.list')).items.length, 0);
      assert.equal((await call(rep, 'opportunity.list')).items.length, 1);
    });
    await t.test('submission needs independent review of the exact official link', async () => {
      item = await call(rep, 'opportunity.submit', { id: item.id, expected_version: item.version });
      assert.equal((await search()).total, 0);
      await tx`reset role`; await tx`update app_private.app_users set role='admin' where id=${rep}`; await tx`set local role our_ground_api`;
      const decision = { id: item.id, expected_version: item.version, decision: 'approved', review_note: 'Synthetic independent review.', evidence_url: 'https://community.org/needs', reviewed_url: doc.contribution_url };
      await deny(() => call(rep, 'opportunity.admin.decide', decision), 'OG_SELF_REVIEW');
      await deny(() => call(admin, 'opportunity.admin.decide', { ...decision, reviewed_url: 'https://community.org/elsewhere' }), 'OG_VALIDATION_ERROR');
      item = await call(admin, 'opportunity.admin.decide', decision);
      const result = await search('food'); assert.equal(result.total, 1); assert.equal(result.items[0].id, item.id); assert(result.items[0].distance_miles < 0.01);
      for (const privateKey of ['author_id','review_note','reviewer_id','point','document']) assert(!Object.hasOwn(result.items[0], privateKey));
      assert.equal((await search('volunteer')).total, 0); assert.equal((await search(null, 39.95, -75.16)).total, 0);
      assert.deepEqual(await search('food'), await search('food'));
    });
    await t.test('edits remove publication and reject stale versions', async () => {
      item = await call(rep, 'opportunity.edit', { id: item.id, expected_version: item.version, document: { ...doc, title: 'Revised synthetic food collection' } });
      assert.equal(item.version, 2); assert.equal(item.status, 'draft'); assert.equal((await search()).total, 0);
      await deny(() => call(rep, 'opportunity.submit', { id: item.id, expected_version: 1 }), 'OG_CONFLICT');
      item = await call(rep, 'opportunity.submit', { id: item.id, expected_version: item.version });
      item = await call(admin, 'opportunity.admin.decide', { id: item.id, expected_version: item.version, decision: 'rejected', review_note: 'Synthetic evidence requires correction.' });
      assert.equal((await search()).total, 0);
      item = await call(rep, 'opportunity.submit', { id: item.id, expected_version: item.version });
      item = await call(admin, 'opportunity.admin.decide', { id: item.id, expected_version: item.version, decision: 'approved', review_note: 'Synthetic evidence confirmed.', evidence_url: 'https://community.org/needs', reviewed_url: doc.contribution_url });
    });
    await t.test('expiry, demo marking, hidden listings, suspension and revoked assignment immediately hide publication', async () => {
      for (const mutation of [
        sp => sp`update app_private.community_opportunities set document=jsonb_set(document,'{expires_at}',to_jsonb((now()-interval '1 minute')::text)) where id=${item.id}`,
        sp => sp`update app_private.community_opportunities set is_demo=true where id=${item.id}`,
        sp => sp`update app_private.service_locations set status='hidden' where id=${loc}`,
        sp => sp`update app_private.organizations set suspended_at=now() where id=${org}`,
        sp => sp`delete from app_private.organization_listing_access where service_id=${service} and user_id=${rep}`,
        sp => sp`update app_private.app_users set account_status='suspended' where id=${rep}`,
      ]) {
        const marker = Error('ROLLBACK_VISIBILITY');
        try { await tx.savepoint(async sp => { await sp`reset role`; await mutation(sp); await sp`set local role our_ground_api`; assert.equal((await search()).total, 0); throw marker; }); } catch (e) { if (e !== marker) throw e; }
        assert.equal((await search()).total, 1);
      }
    });
    await t.test('reports are private and withdrawal removes discovery and bookmarking', async () => {
      const report = (await tx`select app_private.public_opportunity_report(${item.id}::uuid,'outdated','Synthetic outdated test report.') id`)[0].id;
      const queue = await call(admin, 'opportunity.admin.queue'); assert(queue.reports.some(r => r.id === report));
      await call(admin, 'opportunity.admin.report', { id: report, review_note: 'Synthetic issue investigated.' });
      await call(admin, 'opportunity.admin.withdraw', { id: item.id, expected_version: item.version, review_note: 'Synthetic publication withdrawn.' });
      assert.equal((await search()).total, 0);
      await deny(() => tx`select app_private.personal_request(${outsider}::uuid,'personal.save',${tx.json({kind:'opportunity',id:item.id})},${randomUUID()}::uuid,${'b'.repeat(64)})`, 'OG_NOT_FOUND');
      await deny(() => tx`select app_private.public_opportunity_report(${item.id}::uuid,'outdated','Synthetic')`, 'OG_NOT_FOUND');
    });
    throw rollback;
  }); } catch (e) { if (e !== rollback) throw e; } finally { await db.end(); }
});

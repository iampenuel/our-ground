import assert from 'node:assert/strict';
import {test} from 'node:test';
import {validateAccountIntent} from '../shared/account-intent.ts';
import {validPreferences} from '../shared/personal-account.ts';
import {v2Features,v2RequestAllowed} from '../shared/v2-release.ts';
import {handleOrganization} from '../backend/organization-api.ts';
const id='a7000000-0000-4000-8000-000000000008';
test('sign-in intent permits only exact same-origin application paths and bound save actions',()=>{
 assert.deepEqual(validateAccountIntent({destination:'/resources/'+id,save:{kind:'resource',id}}),{destination:'/resources/'+id,save:{kind:'resource',id}});
 for(const destination of ['https://evil.invalid','//evil.invalid','/\\evil.invalid','/account?next=https://evil.invalid','/auth/callback','/account/administration','/resources/not-a-uuid','/give?opportunity='+id+'&next=/staff'])assert.equal(validateAccountIntent({destination}),null);
 assert.equal(validateAccountIntent({destination:'/give',save:{kind:'resource',id}}),null);
 assert.equal(validateAccountIntent({destination:'/account',role:'admin'}),null);
});
test('optional interests are multiple and never accept authority or identifying extras',()=>{
 const p={interests:['find','give'],community:'Harrisburg, PA',giving_types:['food'],onboarding:'completed',notifications:false};
 assert(validPreferences(p));assert(validPreferences({...p,interests:[],onboarding:'dismissed'}));
 for(const bad of [{role:'admin'},{user_id:id},{interests:['admin']},{interests:['give','give']},{community:'x'.repeat(81)},{giving_types:['cash_app']},{notifications:'true'}])assert.equal(validPreferences({...p,...bad}),false);
});
test('V2 switches are independent and cannot enable the public competition hostname',()=>{
 const env={VERCEL:'1',VERCEL_ENV:'production',VERCEL_URL:'candidate.vercel.app',V2_RELEASE_MODE:'protected_candidate',V2_CANDIDATE_ORIGIN:'https://candidate.vercel.app',V2_PERSONAL_ACCOUNTS:'true',V2_OPPORTUNITIES:'true'};
 assert.deepEqual(v2Features(env),{personal:true,claims:false,management:false,opportunities:true,review:false});
 assert(v2RequestAllowed(env,new URL('https://candidate.vercel.app/account')));
 assert(!v2RequestAllowed(env,new URL('https://ourground.vercel.app/account')));
 assert(!v2Features({...env,VERCEL_URL:'ourground.vercel.app',V2_CANDIDATE_ORIGIN:'https://ourground.vercel.app'}).personal);
 assert(!v2Features({...env,V2_RELEASE_MODE:'local'}).personal);
 assert(!v2Features({}).personal);
 const preview={...env,VERCEL_ENV:'preview',VERCEL_URL:'immutable.vercel.app',VERCEL_PROJECT_ID:'prj_eU9xRSetSQYTbkAce2cYIR5zx8c2',VERCEL_BRANCH_URL:'candidate.vercel.app'};
 assert(v2Features(preview).personal);
 assert(v2RequestAllowed(preview,new URL('https://candidate.vercel.app/account')));
 assert(!v2Features({...preview,VERCEL_PROJECT_ID:'wrong'}).personal);
 assert(!v2Features({...preview,VERCEL_ENV:'production'}).personal);
 assert(!v2Features({...preview,VERCEL_PROJECT_PRODUCTION_URL:'candidate.vercel.app'}).personal);
 const reviewer={...preview,VERCEL_BRANCH_URL:undefined,V2_CANDIDATE_ORIGIN:'https://ourground-staging-git-eden10-penuels-projects-aa802b06.vercel.app'};
 assert(v2Features(reviewer).personal);
 assert(v2RequestAllowed(reviewer,new URL(reviewer.V2_CANDIDATE_ORIGIN+'/account')));
 assert(!v2Features({...reviewer,VERCEL_PROJECT_ID:'prj_4li6QnqulPgPbJpxMW2L9hczDNrS'}).personal);
 assert(!v2Features({...reviewer,VERCEL_ENV:'production'}).personal);
 assert(!v2RequestAllowed(reviewer,new URL('https://other.vercel.app/account')));
});
test('personal API binds the verified actor and keeps organization routes closed independently',async()=>{
 const calls=[];const deps={configured:true,managementDisabled:true,features:{personal:true,claims:false,management:false,opportunities:false,review:false},candidateOrigin:'https://candidate.vercel.app',allowedOrigins:new Set(['https://candidate.vercel.app']),rateSalt:'fixture',verify:async()=>({id,email:'synthetic@example.invalid',sessionId:id,expiresAt:2000000000}),revokeProvider:async()=>{},startEmail:async()=>{},store:{command:async(actor,action,input)=>{calls.push({actor,action,input});return action==='session.check'?{active:true}:{};},consumeAccountLimit:async()=>true}};
 const send=(path,method='GET',body)=>handleOrganization(new Request('https://candidate.vercel.app/api/v1'+path,{method,headers:{authorization:'Bearer fixture',origin:'https://candidate.vercel.app','content-type':'application/json'},body:body?JSON.stringify(body):undefined}),path,deps);
 assert.equal((await send('/org/personal')).status,200);
 assert.equal(calls.at(-1).actor,id);assert.equal(calls.at(-1).action,'personal.get');
 assert.equal((await send('/org/claims','POST',{})).status,403);
 assert.equal((await send('/org/admin')).status,403);
 assert.equal((await send('/org/personal/save','POST',{id,kind:'resource',user_id:'someone-else'})).status,422);
 assert.equal((await handleOrganization(new Request('https://ourground.vercel.app/api/v1/org/personal'),'/org/personal',deps)).status,404);
 deps.features.management=true;deps.features.opportunities=true;
 const hosted=await handleOrganization(new Request('https://candidate.vercel.app/api/index?path=org/opportunities&page=2',{headers:{authorization:'Bearer fixture'}}),'/org/opportunities',deps);
 assert.equal(hosted.status,200);assert.equal(calls.at(-1).action,'opportunity.list');assert.deepEqual(calls.at(-1).input,{page:2});
});
test('personal phase requires the designated project, environment and exact origin and always closes privileged features',()=>{
 const canonical='https://ourground.vercel.app';
 const review='https://ourground-staging-git-eden10-penuels-projects-aa802b06.vercel.app';
 const prod={VERCEL_ENV:'production',VERCEL_PROJECT_ID:'prj_4li6QnqulPgPbJpxMW2L9hczDNrS',V2_CANDIDATE_ORIGIN:canonical,
   V2_RELEASE_MODE:'personal_only',V2_PERSONAL_ACCOUNTS:'true',V2_ORGANIZATION_CLAIMS:'true',V2_ORGANIZATION_MANAGEMENT:'true',V2_OPPORTUNITIES:'true',V2_ADMIN_REVIEW:'true'};
 const wanted={personal:true,claims:false,management:false,opportunities:false,review:false};
 const stage={...prod,VERCEL_ENV:'preview',VERCEL_PROJECT_ID:'prj_eU9xRSetSQYTbkAce2cYIR5zx8c2',V2_CANDIDATE_ORIGIN:review};
 for(const env of [prod,stage]){
   assert.deepEqual(v2Features(env),wanted);
   assert(v2RequestAllowed(env,new URL(env.V2_CANDIDATE_ORIGIN+'/account')));
   assert(!v2RequestAllowed(env,new URL('https://other.vercel.app/account')));
   assert(!v2Features({...env,V2_PERSONAL_ACCOUNTS:'false'}).personal);
 }
 for(const broken of [{...prod,V2_CANDIDATE_ORIGIN:review},{...stage,V2_CANDIDATE_ORIGIN:canonical},
   {...prod,VERCEL_PROJECT_ID:'other'},{...prod,V2_CANDIDATE_ORIGIN:canonical+',https://other.vercel.app'}]){
   assert(!v2Features(broken).personal);
   assert(!v2RequestAllowed(broken,new URL(canonical+'/account')));
 }
});

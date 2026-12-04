// A trusted preview credential must never follow a redirect to another service.
export async function protectRecoveryOrigin(target, origin, token, onFailure=()=>{}) {
  const staging=/^https:\/\/ourground-staging-(?:[a-z0-9]+|git-eden10)-penuels-projects-aa802b06\.vercel\.app$/.test(origin);
  const productionCandidate=process.env.EDEN_QA_PRODUCTION_CANDIDATE==='1'
    && /^https:\/\/ourground-[a-z0-9]+-penuels-projects-aa802b06\.vercel\.app$/.test(origin);
  if(!token || !(staging||productionCandidate)) throw Error('Use the protected Our Ground candidate origin and its scoped credential.');
  await target.route(origin+'/**',async route=>{
    if(new URL(route.request().url()).origin!==origin)throw Error('Unexpected recovery origin.');
    try {
      const response=await route.fetch({maxRedirects:0,headers:{...await route.request().allHeaders(),'x-vercel-trusted-oidc-idp-token':token}});
      await route.fulfill({response});
    } catch(error) {
      // Playwright includes request headers in transport errors. Never emit
      // them, including when the test closes a tab with a fetch outstanding.
      if(!/disposed|closed|already handled/i.test(error?.message??'')){
        const request=route.request(),path=new URL(request.url()).pathname;
        const known=['/','/eligibility','/ourground-build-evidence.json','/api/v1/eden/hosted/session','/api/v1/eden/hosted/live/availability','/api/v1/eden/hosted/live/token','/api/v1/eden/hosted/live/connected','/api/v1/eden/hosted/live/end'];
        onFailure({method:request.method(),resource:request.resourceType(),endpoint:known.includes(path)?path:'other-first-party'});
        await route.abort('failed').catch(()=>{});
        // The browser observes a failed request. Throwing from this asynchronous
        // route listener would bypass the harness's finally/lease cleanup.
      }
    }
  });
}

import { exactAuthOrigins, loopbackUrl, productionRuntime } from './auth-security.ts';
export type V2Features = { personal: boolean; claims: boolean; management: boolean; opportunities: boolean; review: boolean };
export type V2Environment = Record<string, string | undefined>;
function candidateHost(env:V2Environment,hostname:string){
  if(hostname==='ourground.vercel.app'||hostname===env.VERCEL_PROJECT_PRODUCTION_URL)return false;
  return hostname===env.VERCEL_URL || env.VERCEL_ENV==='preview'
    && env.VERCEL_PROJECT_ID==='prj_eU9xRSetSQYTbkAce2cYIR5zx8c2'
    && (hostname===env.VERCEL_BRANCH_URL
      || hostname==='ourground-staging-git-eden10-penuels-projects-aa802b06.vercel.app');
}
const productionOrigin = 'https://ourground.vercel.app';
const stagingOrigin = 'https://ourground-staging-git-eden10-penuels-projects-aa802b06.vercel.app';

function personalPhaseOrigin(env: V2Environment) {
  if (env.V2_RELEASE_MODE !== 'personal_only') return undefined;
  const production = env.VERCEL_ENV === 'production' && env.VERCEL_PROJECT_ID === 'prj_4li6QnqulPgPbJpxMW2L9hczDNrS';
  const staging = env.VERCEL_ENV === 'preview' && env.VERCEL_PROJECT_ID === 'prj_eU9xRSetSQYTbkAce2cYIR5zx8c2';
  const origin = production ? productionOrigin : staging ? stagingOrigin : undefined;
  return origin && env.V2_CANDIDATE_ORIGIN === origin ? origin : undefined;
}

export function v2Features(env: V2Environment): V2Features {
  if (env.V2_RELEASE_MODE === 'personal_only') {
    return { personal: Boolean(personalPhaseOrigin(env)) && env.V2_PERSONAL_ACCOUNTS === 'true',
      claims: false, management: false, opportunities: false, review: false };
  }
  const hosted = productionRuntime(env);
  const origin = exactAuthOrigins(env.V2_CANDIDATE_ORIGIN)[0];
  const candidate = env.V2_RELEASE_MODE === 'protected_candidate' && !!origin
    && !loopbackUrl(origin) && new URL(origin).hostname !== 'ourground.vercel.app'
    && candidateHost(env,new URL(origin).hostname);
  const enabled = hosted ? candidate : env.V2_RELEASE_MODE === 'local';
  const personal = enabled && env.V2_PERSONAL_ACCOUNTS === 'true';
  return { personal, claims: personal && env.V2_ORGANIZATION_CLAIMS === 'true',
    management: personal && env.V2_ORGANIZATION_MANAGEMENT === 'true',
    opportunities: enabled && env.V2_OPPORTUNITIES === 'true', review: personal && env.V2_ADMIN_REVIEW === 'true' };
}
export function v2RequestAllowed(env: V2Environment, url: URL): boolean {
  if (env.V2_RELEASE_MODE === 'personal_only') return url.origin === personalPhaseOrigin(env);
  return productionRuntime(env) ? exactAuthOrigins(env.V2_CANDIDATE_ORIGIN).includes(url.origin)
    && candidateHost(env,url.hostname)
    : loopbackUrl(url.origin);
}

import type { SaveKind } from './account-intent.ts';
export const accountInterests = ['find','give','represent'] as const;
export type AccountInterest = typeof accountInterests[number];
export type PersonalPreferences = { interests: AccountInterest[]; community: string; giving_types: string[]; onboarding: 'completed' | 'dismissed'; notifications: boolean };
export type PersonalAccount = { preferences: PersonalPreferences | null; saved: Array<{ id:string; kind:SaveKind; title:string; href:string|null; available:boolean }>; notifications:Array<{id:string;message:string;created_at:string;read_at:string|null}> };
export function validPreferences(v: Record<string, unknown>): v is Record<string, unknown> & PersonalPreferences {
  return Object.keys(v).every(k=>['interests','community','giving_types','onboarding','notifications'].includes(k))
    && Array.isArray(v.interests) && v.interests.length<=3 && new Set(v.interests).size===v.interests.length && v.interests.every(i=>accountInterests.includes(i))
    && typeof v.community==='string' && v.community.length<=80 && !/[\u0000-\u001f\u007f]/.test(v.community)
    && Array.isArray(v.giving_types) && v.giving_types.length<=4 && new Set(v.giving_types).size===v.giving_types.length
    && v.giving_types.every(t=>['food','goods','volunteer','financial'].includes(t))
    && ['completed','dismissed'].includes(String(v.onboarding)) && typeof v.notifications==='boolean';
}

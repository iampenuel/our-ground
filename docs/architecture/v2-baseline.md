# Our Ground V2 verified baseline — December 3, 2026

Main is `ef238f5428927d036d543d41dcb6900809146391`, verified through GitHub and a clean clone. The public alias still resolves to deployment `dpl_2zvCzJnyvAV5wqs5LvQGXk2pG86y`. Main has an active repository ruleset; no protections or public deployment settings were changed. Vercel reports SSO protection `all_except_custom_domains` on project `prj_4li6QnqulPgPbJpxMW2L9hczDNrS`.

The initial internal-drive checkout contains unrelated release evidence and was preserved. Development moved to `/Volumes/Penuel Back/OurGround-Work/v2-candidate-20261203/`, preserving an existing separate V2 draft. Package cache, temporary files, local PostgreSQL data, evidence, and builds are on that drive. The branch is `codex/our-ground-v2-candidate-20261203`.

## Existing boundaries

Twenty existing migrations define a private schema, restricted `our_ground_api` role, server-verified identities, session revocation, claims, location assignments, reviewed revisions, immutable auditing, source withdrawals and privacy holds. V2 reuses these. `campaigns` is a historical fictional monetary-demo table (`check(is_demo)`, required `goal_cents`); it cannot represent real reviewed needs. It remains untouched. Community needs will use a separate versioned model with no payment processing or transaction history.

Existing production organization restrictions in runtime and age middleware remain the default. V2 features require independent switches and an explicit candidate origin tied to its deployment hostname; the public competition hostname cannot enable them. A release remains a separate owner decision.

## Live observations

The age confirmation uses an inert photographic preview and opaque foreground panel. The homepage composition and photography load. Guest support search for Harrisburg returns six healthcare directory records and mapped leads; MapLibre attribution and straight-line distance disclosures appear. Address suggestions were unavailable during this check; the city/ZIP reference fallback worked. No live Gemini requests were used for the baseline.

## Decisions

Keep Google PKCE, token verification and credential stripping. Store optional preferences and bookmarks privately. Save intent is tab-local, expiring, consumed once, and limited to exact application routes. Organization preferences never grant permissions. No public email registration is enabled. Personal deletion immediately removes preferences/saves/notifications and revokes access; retained organization history and provider identity deletion require documented operator completion.

Manual matching uses bounded PostgreSQL/PostGIS queries. Public opportunities must remain current, approved, nonsynthetic, and attached to visible source records and active organizations. Unpaid Gemini receives no private profile or saved history. Do not mount Eden in private workspaces.

Online-first installation uses existing icons. No offline page or authenticated-response caching. External Web Push is deferred until zero-cost delivery, key custody and operational maintenance are qualified; in-app workflow notices need no fan-out or paid service.

## References reviewed

- [Gemini terms](https://ai.google.dev/gemini-api/terms): unpaid inputs/outputs may be used for improvement and human review; sensitive/confidential/personal information must not be submitted. EEA/UK/Swiss client availability requires paid services, so unpaid availability must remain bounded.
- [Supabase pricing](https://supabase.com/pricing), [Auth](https://supabase.com/docs/guides/auth), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).
- [Vercel Hobby](https://vercel.com/docs/plans/hobby): current account usage and pilot eligibility still require authenticated verification, not inference from this public page.
- [WAI modal dialogs](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), Apple [modality](https://developer.apple.com/design/human-interface-guidelines/modality), [onboarding](https://developer.apple.com/design/human-interface-guidelines/onboarding), [materials](https://developer.apple.com/design/human-interface-guidelines/materials).
- [WebKit Home Screen push](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) and [MDN PWA](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps).

Provider account eligibility, protected deployment, physical-device acceptance and real human review staffing are release gates, not claimed complete by local tests.

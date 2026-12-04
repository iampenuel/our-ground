# V2 qualification — December 4, 2026

Status: integrated candidate under qualification; no production cutover authorized or performed.

## Verified baseline and external development

Production remains anchored to deployment `dpl_2zvCzJnyvAV5wqs5LvQGXk2pG86y`; remote main was rechecked at `ef238f5428927d036d543d41dcb6900809146391`. The V2 branch is `codex/our-ground-v2-candidate-20261203`.

Development uses `/Volumes/Penuel Back/OurGround-Work/v2-candidate-20261203/source`. The drive was mounted, writable and had approximately 1.8 TB free. Existing internal files and the separate external V2 draft were preserved. Dependencies, npm/tool cache, build outputs, PostgreSQL/PostGIS data, browser profiles, screenshots and temporary files are on the external drive. The local cluster is loopback-only on port 55484; test databases have isolated `ourground_v2_*`/`ourground_7b_security_v2_*` names. Use `scripts/external-dev.sh` for subsequent commands.

## Evidence recorded so far

Evidence lives in the sibling `../evidence/` directory, outside Git. Only synthetic data is used in database/browser mutation tests; provider fixture results are not real Google/Gemini acceptance.

- Full unit suite after the security patch and final release gates: 846 passed, one existing skip, zero failures.
- Frontend/backend typechecks, production build and build secret scan passed. Build secret scan covered 1,191 files.
- Clean additive migrations 001–022 (without demo seed), local PostgreSQL backup/restore, seven new real database tests and 57 existing organization/API/security/retention tests passed. Existing V1 organization behavior was exercised against restored V2 schema.
- Real Chromium with fixture Auth responses exercised PKCE, callback scrubbing, refresh, preferences, save/remove, organization request, administrator denial, cross-tab identity changes, logout and replay rejection. Optional onboarding skip persisted; modal Escape restored focus; account reflow passed at 200% CSS zoom. Physical browser zoom and screen-reader acceptance remain separate checks.
- Real Chromium giving tests used synthetic API records and the actual Eden action adapter: honest empty state, manual filters, detail/report, current result selection, withdrawn-result failure, navigation cleanup, no manual provider request and no service worker. Screenshots cover phone, tablet and desktop widths.
- The original production homepage, age confirmation, guest directory/map/details, official giving pathways, organization entry, Google provider entry, Privacy/Terms, Eden controls and responsive layouts were inspected without a baseline Gemini request. A Google provider entry page is not proof of a completed login.
- One high-severity transitive `ws` advisory was found and patched from 8.22.1 to 8.23.1; npm audit then reported zero vulnerabilities. [Upstream advisory](https://github.com/advisories/GHSA-37g9-w4hg-h9qr).

## Infrastructure and $0 constraint

Authenticated checks confirmed Vercel Hobby; Supabase Free; Our Ground–EDEN Gemini Free tier. Supabase organization usage showed 0.01/5 GB egress, 127/500 MB database, 4/50,000 monthly active users and 0/1 GB storage. Staging's database measured about 124 MB. These are observed snapshots, not future capacity guarantees.

The owner explicitly authorized resuming only `ourground-staging` on Free. It resumed without a paid upgrade or another project change. Existing stage ref is `hrmocmvdmshoghclxyjs`; production ref `amcqkonluwavilekgjww` was not migrated. A private 12.6 MB staging application-schema backup was saved before migration. The first staging preflight disconnected and rolled back; the batched retry committed only 021/022 and preserved existing records. No organization membership was added.

Production Live limits were rechecked: 24 sitewide starts/day, four/browser, 32 credential attempts/day, six/browser, two slots. Gemini 3.8 Live, Aoede and five-minute call policy remain unchanged. AI Studio showed Free-tier model limits; no billing, credits, paid fallback or quota increase was enabled. Provider eligibility for a wider institutional/commercial service remains an owner release gate. [Vercel Hobby terms](https://vercel.com/docs/plans/hobby) and [Gemini terms](https://ai.google.dev/gemini-api/terms) must be applied to the actual pilot use, not inferred from free account labels.

## Candidate and release gates

The existing staging Vercel project is protected with `all_except_custom_domains`. The external checkout is linked only to `ourground-staging`, never production. The draft PR is https://github.com/iampenuel/our-ground/pull/14. The first prebuilt upload is `dpl_A8TSXB14CNm8PHxr5qGXRDJ5Pa3Q`, with Vercel authentication verified in project metadata. The stable reviewer origin reuses `https://ourground-staging-git-eden10-penuels-projects-aa802b06.vercel.app`, already authorized by staging Google OAuth and mapping configuration. Its prior deployment is `dpl_B4StNFc6YvNF1bkR6n6CK8gfDrLM` (staging rollback target). The origin is permitted only for this staging project in Preview; production remains excluded. Final deployment, commit and CI results follow hosted qualification. Exact OAuth origin and Auth CSP must match the candidate. No public alias, main branch protection or production configuration is changed by candidate preparation.

Remaining acceptance must explicitly distinguish fixture tests from real OAuth/Gemini calls. Complete hosted asset bytes/MIME/CSP checks, denial cases, actual callback/session and a bounded synthetic Gemini text/voice exercise. Owner physical-device checks and review staffing remain required. Do not label the candidate ready for broad organization participation before those gates pass.

## Physical iPhone and assistive-technology checklist

Use the final protected candidate on an actual iPhone in Safari. Confirm approved icon and Add to Home Screen; standalone launch and age confirmation; notched safe areas and menu; Google callback, refresh, account switch and logout; guest directory/map; giving filters/detail/save; Eden microphone permission, one synthetic nonsensitive request, End Call cleanup; background/return; offline notice and recovery. Confirm no private state after logout or expired age session. Exercise VoiceOver reading/focus, native 200% browser zoom and reduced motion/transparency. Record device/OS/browser and actual outcomes. Desktop emulation does not satisfy this checklist.

## Release and rollback

1. Recheck production alias/deployment, remote main, required CI and the approved candidate SHA. Keep the current production deployment as the rollback target. Obtain one explicit final release decision after the evidence is complete.
2. Back up production application schemas through the authorized owner path. Verify all historical migration hashes and perform additive 021/022 in a controlled window only after the release decision. V1 remains compatible with these additions. Do not copy local fixtures or staging Auth users.
3. Review exact production Auth origins, generated CSP, age policy, runtime role, provider eligibility/caps and the deliberate production release-policy change. Build a protected unaliased production-configured candidate using the existing prebuilt/skip-domain workflow. Verify actual JavaScript and icon bytes/MIME before public domain assignment.
4. Promote only the approved production candidate with owner authorization. Verify age, guest discovery, real OAuth, private denial and visibility withdrawal immediately.
5. If a code regression occurs, restore the recorded V1 deployment alias. A code rollback does not undo the additive database migrations: disable V2 flags, preserve tables/audit data, and use the verified V1 compatibility path. Do not drop tables to roll back code. For database corruption, stop writes and have the owner restore the scoped backup only after reconciling post-backup records and required evidence. Restore provider/OAuth settings separately if they changed.

## Walkthrough

A resident accepts the age requirement and uses Find Support and the map without an account. A donor browses Give Support, chooses type/community/distance, opens a real reviewed need and optionally signs in to save it. A representative signs in with the same personal identity, requests scoped listing access, then creates a private need after approval. A different administrator verifies evidence and the exact link, publishes the current version or rejects it, and handles reports. An iPhone visitor uses the optional footer installation explanation and Safari's Home Screen action; current online access remains required.

Deferred: external Web Push, third-party fundraising-platform destinations, AI narration of organization-submitted prose, native apps and SMS/telephone integrations. These are not silently simulated.

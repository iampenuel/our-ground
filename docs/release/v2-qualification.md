# Our Ground V2 release qualification

## December 7 final acceptance

The approved visual baseline is `6a71c9e0aa11e0a8a4b9cfd4621416de131ab4a6`. It passed four GitHub checks and 71 protected Chromium/WebKit launcher measurements. During final qualification, Back returned mobile Home to the top after leaving it at 430px. The correction saves a public page’s vertical scroll position with its browser history entry and restores it after content mounts. Desktop keeps its native document scroll. The final immutable production and staging IDs, matching source SHA, current CI and hosted checks belong to the [PR #14 qualification record](https://github.com/iampenuel/our-ground/pull/14) and the external `evidence/cutover-qualification/` folder. Earlier dated deployment IDs below identify historical runs.

The owner completed the seven December 6 acceptance steps covering mobile visual entry, Safari, Home Screen, enlargement and VoiceOver, Google, save/reload/remove and sign-out, guest discovery and the voice consent boundary. On December 7 the owner accepted a release exception for the three untested physical checks below. Complete them together on protected staging when available. The exception covers only these device behaviors. Genuine mailbox delivery remains mandatory before reopening email registration and recovery.

1. In Safari and from the Home Screen, scroll Home, rotate, and follow a link and Back. Check Eden’s safe-area corner and an unobstructed primary action. Dismiss the introduction, reopen chat and confirm it stays dismissed.
2. With the native keyboard and dedicated staging identity, complete confirmation if needed, open a real recovery email in the browser that initiated the request, choose a password, sign out and sign in with it. Record the result and hostname only.
3. In one consented call using the iPhone microphone and speaker, ask for healthcare in Harrisburg and open the first result. Hear the reply, check the result, minimize, mute and unmute, reopen and end. Confirm playback stops and the iOS microphone indicator clears.

Record device, iOS version, browser mode and pass/fail/untested for each. Keep mailbox addresses, codes, passwords, callback links and recordings with personal speech private. Earlier genuine Google/save and Gemini text/Live receipts remain evidence for their actual environments. Automated SDK responses, input recordings and WebKit are independently labeled in the external report.

The owner accepted the Gmail delivery limitation and three physical-only exceptions. Staging demonstrated genuine confirmation, recovery, replacement-password sign-in and saved-resource persistence. The initial signup session and original registration password were not independently demonstrated in that run. The non-team recipient has only an outbound submission event. Reopening full email self-service requires an isolated domain credential, TLS, required confirmation, secure callbacks and the signed code-only mail hook. Verify the actual signup and recovery codes, normal password access and all delivered URLs before reopening those operations. Gmail functional delivery and the physical-device exceptions retain their documented limits.

The encrypted post-migration production checkpoint restored 38 application tables and 17,518 public provenance rows in isolation. All application table fingerprints matched the snapshot. The 22 recorded migration hashes matched the repository, including 021–023. Restricted grants, the V1 session wrapper, and the prior encrypted archive were checked. Provider-managed identities remain outside this application checkpoint.

The owner authorized the protected merge and production promotion once all mandatory gates pass. The owner subsequently authorized a limited presentation release with email registration and recovery closed. Verify the production hook refuses outgoing authentication mail, existing password sign-in remains available, and Google and guest access remain enabled. Verify the canonical V2 deployment immediately after promotion and roll back an essential failure. Record exact artifacts, status and sender receipts on the PR and under `evidence/dec7-public-release/` on Penuel Back. Keep protected staging active through the December 8 presentation.


## Historical qualification, December 4

The [December 6 personal-account update](#personal-account-phase-december-6) records the production database changes and the restricted Phase 1 scope.

**December 4 decision: qualified for protected owner/pilot review; hold public cutover.** Production was unchanged on December 4. Physical iPhone/assistive-technology acceptance, actual organization onboarding, review staffing and provider eligibility for the intended pilot remain release gates. This is a working integrated candidate, not evidence of broad operational readiness.

## Candidate and source

- Branch: `codex/our-ground-v2-candidate-20261203`; [draft PR #14](https://github.com/iampenuel/our-ground/pull/14).
- Protected reviewer URL: https://ourground-staging-git-eden10-penuels-projects-aa802b06.vercel.app. It requires Vercel authentication and the application's age confirmation.
- Real Gemini text/Live acceptance ran on source `b57066a4384758d0a52abf2e7f90c0ff85e9a901`. Subsequent changes bound saved-reference database reads, align button styling, improve the test harness and update this handoff; they do not change provider execution logic.
- The final deployed SHA is recorded by `/ourground-build-evidence.json`, final PR checks and the external `evidence/v2-final-release.json` receipt. Use that receipt for the exact final deployment ID and immutable URL.
- Production remains deployment `dpl_2zvCzJnyvAV5wqs5LvQGXk2pG86y`; main remains `ef238f5428927d036d543d41dcb6900809146391`. No merge, public domain assignment or production migration occurred.

## Implemented milestones

| Milestone | Delivered behavior |
| --- | --- |
| A — accounts | Google PKCE sign-in, universal navigation, optional multiple interests/skip, private preferences, saved resources/organizations/needs, export, application closure and documented operator identity deletion. Focused decisions use native dialogs with opaque content and frosted background. |
| B — organizations | Existing scoped access claims, independent claim review, assigned-location workspaces, listing revision history, revocation and suspension. Ordinary accounts and preferences grant no authority. |
| C — needs | Four contribution types, private drafts, independent current-version review, official-host contribution links, expiry, withdrawal, private reports and immutable history. |
| D — discovery/Eden | Guest filters, deterministic distance/expiry ordering, optional private preference prefill, honest empty results and official alternatives. Bounded text and Live giving actions reconcile actual database outcomes. |
| E — mobile/notices | Approved existing icons, standalone manifest, optional Home Screen instructions, safe areas, offline notice and opt-in generic in-app review notices. No service worker or private offline cache. |
| F — qualification | Local and hosted functional/security checks, real OAuth and Gemini acceptance, accessibility checks, dependency patch, protected preview, CI and release/rollback guidance. |

## External workspace check

Development is at `/Volumes/Penuel Back/OurGround-Work/v2-candidate-20261203/source`. The drive was mounted, writable and had about 1.8 TB available. Internal files and other external project directories were preserved. Dependencies, package/tool caches, builds, local PostgreSQL/PostGIS, browser profiles/video/screenshots and temporary files are external. Use `scripts/external-dev.sh`; Node 24.22.1 is selected. Local PostgreSQL is loopback-only on port 55484. No personal files were deleted or drive formatted.

## Test evidence: real versus fixture

Evidence is in the workspace's `evidence/` directory beside `source/`, outside Git. Private backups and secret environment files are not release artifacts.

- **Offline code:** 848 unit tests passed, one existing skip, no failures. Frontend/backend typechecks, production build, repository/staged/build secret scans and dependency audit passed. The build scan covered 1,194 files before the final documentation additions. A transitive `ws` advisory was patched to 8.23.1; audit reported zero vulnerabilities. [Advisory](https://github.com/advisories/GHSA-37g9-w4hg-h9qr).
- **Real local PostgreSQL:** clean additive schema replay, backup/restore, seven V2 tests and 57 existing organization/API/security/retention tests passed. The 57 original tests also passed against the restored V2 database after migration 023. Synthetic mutations were isolated locally and rolled back.
- **Fixture provider/browser:** real Chromium and Supabase SDK with synthetic HTTP responses verified PKCE/state/callback scrubbing, refresh, optional onboarding, multiple preferences, inline save/remove, anonymous save → OAuth → original resource → one save, session/account switching, logout/replay denial, pending claims without authority and administrator denial. Giving fixtures used the actual action adapter for current/withdrawn results, detail/report, manual privacy and navigation cleanup. Account/giving axe WCAG checks found zero violations; layouts include 390/768/1280–1440px. CSS zoom is not physical-device or native-browser-zoom acceptance.
- **Existing browser regressions:** homepage/navigation, age decisions across seven sizes and no-JavaScript behavior, manual location/search/map/details, Eden shell/conversation/cursor, capacity behavior and organization entry passed their relevant regression checks.
- **Real hosted HTTP/data:** authentication protection, signed age boundary, private API 401/no-store, exact Auth CSP, manifest/icons and all 54 JavaScript assets' real SHA-256 bytes and MIME passed. Staging's actual food/Harrisburg query returned zero eligible opportunities. No service worker was registered. See `v2-hosted-check.json`.
- **Real Google account:** existing owner identity completed Google → staging Supabase → exact callback; optional Not now persisted. A real directory resource and its organization were saved, shown in My Account, removed, and logout cleared private content. No privileged role, claim, published need or fictional remote record was created. Real account deletion was not performed; closure/privacy boundaries were tested in the disposable database.
- **Real Gemini text:** one successful hosted `gemini-3.5-flash-lite` giving turn returned HTTP 200 for plan/result and accurately explained zero published matches. Only public synthetic criteria were supplied. See `v2-genuine-giving-text.json`.
- **Real Gemini Live:** one successful `gemini-3.8-live`/Aoede call supplied locally generated public speech through the browser audio pipeline. Introduction, identity, healthcare search (six real records), first listing inspection and food giving (zero published needs) passed. Server action authorization/outcome verification preceded speech; PCM output and browser playback were measured. Mute/unmute and End Call passed; end HTTP 200, socket closed and microphone tracks ended. See `v2-live-consent-corrected/live.json`, `call-audio.webm` and `call-screen.webm`. This is synthetic audio through a real provider, not a physical microphone/iPhone test. A separately labeled admission-denial fixture used no provider credential. Initial harness attempts stopped before provider connection.

Hosted qualification found and repaired missing PUT export, Vercel rewrite-query validation, absent inline saving, a masked secret-export placeholder, extra model fields (rejected safely), and an expensive saved-organization link query. Migration 023 uses a bounded correlated lookup through the same visibility views. The real two-reference lookup completed in 872 ms in the recorded probe; account UI then loaded and save/remove/logout passed. No action validation or privacy boundary was relaxed.

## Database migration check

021 adds private personal records and closure controls. 022 adds reviewed opportunities and their public projection. 023 replaces only `personal_request` with bounded saved-reference lookup while preserving its actor/session checks, fixed search path and grants. Previously applied migration files were not edited. Historical hashes were verified before staging commit.

Only existing Free staging `hrmocmvdmshoghclxyjs` received 021–023. Application-schema backups before V2 and before 023 are private external files (about 12.6 MB each). Final staging verification found no schema problems and confirmed the restricted runtime role. Production `amcqkonluwavilekgjww` was not migrated. Code rollback does not undo these additive database changes.

## Zero-cost infrastructure check

Authenticated dashboards confirmed Vercel Hobby, Supabase Free and the existing Our Ground–EDEN Gemini Free project (`gen-lang-client-0351735652`). Staging resumed only after explicit Free-only authorization, without changing another project. The existing nonproduction Gemini key was reused only for the candidate Preview branch after explicit approval. Sensitive exports contain placeholders and must never be copied as usable credentials; the corrected transfer used the existing nonproduction key privately. No paid upgrade, credit purchase, new production project or provider quota increase occurred.

Observed usage: Supabase 0.01/5 GB egress, 127/500 MB database, 4/50,000 MAU, 0/1 GB storage; staging about 124 MB. Vercel snapshot: 0.0214/4 CPU hours, 3,639/1,000,000 CDN requests, 3,396/1,000,000 function invocations, 0.0494/100 GB transfer and 0.124/360 GB-hours memory. These snapshots are not future capacity guarantees.

Production Live remains 24 starts/day sitewide, four/browser, 32 attempts/day sitewide, six/browser, two slots and five-minute Aoede/Gemini 3.8 Live calls. Candidate inherited 24/6 starts and 32/8 attempts, below the older staging branch's 48/12 and 60/16; no setting increased. No paid fallback exists.

Geoapify mapping worked on the established reviewer origin, but its dashboard was signed out: **the actual account plan/remaining credits were not reverified**. Existing keys/configuration were preserved. Confirm this before the pilot. Apply [Vercel Hobby eligibility](https://vercel.com/docs/plans/hobby), [Gemini terms](https://ai.google.dev/gemini-api/terms), [Gemini limits](https://ai.google.dev/gemini-api/docs/rate-limits) and [Supabase plan limits](https://supabase.com/pricing) to the intended institutional use; a Free label alone does not establish eligibility for every future use.

## Security, privacy and limitations

Private preferences, saved history, identity, claims/review notes and organization-submitted prose are excluded from Gemini inputs. Public giving outcomes use bounded criteria/counts/distances/dates. Live streams consented audio directly to Google; sensitive speech cannot be redacted before transmission. Eden is absent from private account/staff/admin workspaces. Publication still requires current independent approval, active scoped authority, nonsynthetic records, unexpired dates and all source/location/organization visibility checks. Withdrawal or suspension defeats old bookmarks and AI result IDs.

Account closure immediately removes personal data and access; an owner completes matching Supabase identity deletion and reviewed retention obligations. In-app notices are generic, opt-in, bounded and removable. No donation/payment processing or tax-deductibility claim exists.

Deferred: external Web Push (reliable delivery/subscription operations not qualified), third-party fundraising destinations, AI narration of submitted prose, native apps and SMS/telephone integrations. Core account/discovery flows work without these. Real organization/admin review journeys remain locally qualified until legitimate participants and independent reviewers are appointed; no organization was contacted or enrolled.

## One consolidated physical-device checklist

On an actual iPhone in Safari: verify approved icon and Add to Home Screen; standalone launch/age confirmation; safe areas/menu; Google callback, refresh, account switch/logout; guest directory/map; giving filters/detail/save; microphone permission and one nonsensitive Eden request; End Call cleanup; background/return; offline notice/recovery; no stale private data after logout/age expiry. Exercise VoiceOver reading/focus, native 200% zoom and reduced motion/transparency. Record device/OS/browser and outcomes. Desktop emulation does not satisfy these checks.

## Pilot and production decision

Start with three to five legitimate organizations only after naming a primary reviewer, independent backup, directory steward and actual report/deletion contact. Verify authority through official channels and review each current need/link/version independently. Never self-approve an organization submission. Use the [operator guide](v2-operator-guide.md) for intake, withdrawal, incidents and retention.

1. Keep production unchanged while the owner reviews this candidate and completes the remaining gates. Obtain one explicit final public-release decision.
2. Recheck approved source/CI, production alias, main, eligibility and limits. Back up production application schemas; apply additive 021–023 only in that approved window. Do not copy fixtures or staging Auth users.
3. Review the deliberate production release-policy change, exact OAuth origins, generated CSP, age policy and restricted runtime role. Build a protected unaliased production-configured candidate using the existing prebuilt/skip-domain workflow. Verify actual asset bytes/MIME and authorization before assigning a public domain.
4. Promote only the approved artifact; immediately verify age, guest discovery, OAuth, private denial and publication withdrawal.
5. For a code regression, restore V1 deployment `dpl_2zvCzJnyvAV5wqs5LvQGXk2pG86y`, disable V2 flags and preserve additive tables/audit data. Do not drop tables to roll back code. A database-corruption recovery requires stopping writes and owner-led backup restoration after reconciling newer records. OAuth/provider settings are a separate recovery step. The pre-V2 staging alias target is `dpl_B4StNFc6YvNF1bkR6n6CK8gfDrLM`.

## Five short walkthroughs

1. **Resident:** confirm age → Find Support → community/category/distance → map or listing → confirm availability directly with the provider; no account required.
2. **Donor:** Give Support → contribution filters → current reviewed instructions; optionally Google sign-in, skip or select interests, save a useful reference and revisit My Account. Zero results lead to honest alternatives.
3. **Representative:** personal sign-in → scoped organization access request → independent verification → assigned workspace → private draft → submit for review.
4. **Administrator:** inspect the claim/need's official evidence, exact link and current version → independently approve or reject → handle reports/withdrawals; organization members cannot approve their own needs.
5. **iPhone visitor:** footer installation explanation → Safari Share → Add to Home Screen → launch the approved icon; online access and existing age/auth boundaries remain required.

## December 6 owner review

The age screen, sign-in and initial optional preferences use the same inert homepage illustration. The account route owns one native modal. Guest exit and canceled sign-in preserve supported task destinations. Our Ground retains its approved standalone manifest and icons. The Eden launcher remains available on eligible public pages. The dated December 4 results above describe the earlier candidate.

On December 6, the existing owner Chrome session and authenticated Vercel CLI both reached the protected age gate. Anonymous access redirected to Vercel SSO. Supabase showed the staging project paused and declined a free resume because the owner's two active Free project slots were in use. Live account sign-in and database-backed directory operations require this project to be available. Recheck after a free slot becomes available. Screenshots and the current verification receipt are in the external evidence directory under `refinement/`.

### Phased production settings for owner approval

Keep the existing production hostname guard in force through owner review. For a future personal-account phase, review the exact production origin policy in a separate release change. Set `V2_PERSONAL_ACCOUNTS=true` only after operating ownership and live account verification. Set `V2_ORGANIZATION_CLAIMS=false`, `V2_ORGANIZATION_MANAGEMENT=false`, `V2_OPPORTUNITIES=false` and `V2_ADMIN_REVIEW=false`. Verify rejected writes, private reads, and honest public availability at the API and in the UI. Before that phase, retain the production configuration serving V1. Enabling any organization operations requires an identified participating organization and staffed independent review.

In the approved cutover window, record the current public deployment and SHA, take and verify a restorable production application-schema/data backup, and check migration history. Apply 021–023 in order with the existing migration runner only if pending. Exercise V1 compatibility and the restricted runtime role before routing any traffic. Build the exact approved SHA with production-scoped settings and the canonical OAuth callback. Create a protected production-configured artifact with the existing prebuilt, skip-domain procedure. Check its protection, asset hashes, MIME, CSP and age boundary. After authorized promotion verify the canonical domain, guest search, PKCE callback, private denial, logout and closed organization controls. Roll back code to the recorded V1 deployment on failure, restore prior flags and preserve additive records. Reconcile newer writes before any separate database restoration.

## December 6 account-entry and staging recovery

The pilot owner authorized pausing gaittracker-pilot to free a Supabase Free slot. The restored Our Ground staging project passed the restricted runtime-role check and the recorded checksums for migrations 021–023. Its Auth health endpoint returned HTTP 200 and its public provider settings showed Google enabled.

Account and callback now receive a public-safe entry panel in the initial HTML after the existing host and age checks. The original courtyard composition uses two smaller responsive derivatives. The sign-in, retry and optional preferences screens retain the same background, and the private account photo loads when the workspace opens. The Google action checks the configured provider before navigating. The protected release evidence, before/after filmstrips, hosted account journey and remaining acceptance gates are recorded under `evidence/refinement/entry-polish/` on Penuel Back.

## Personal-account phase, December 6

The Phase 1 operator and two-way support route have been verified. Production and staging use separate Supabase projects. An encrypted production application checkpoint restored all 31 application tables and 17,518 public records in isolation. Migrations 021–023 and the restricted grants were rehearsed there before the production transaction. All 19 earlier receipts matched, public provenance matched before and after, and the production runtime has no grant to the pilot dispatcher or opportunity functions. A separate staging checkpoint restored 36 application tables. Private backup material is outside the repository. Current verification receipts are on Penuel Back under `evidence/phase-1-production/`.

The `personal_only` runtime mode binds accounts to the canonical production project and origin or the existing protected staging project and reviewer origin. The project keeps organizational claims, management, opportunities and review closed, including legacy API routes. Public giving links lead directly to Feeding America. Returning from Google may require the age acknowledgment again because the signed cookie uses `SameSite=Strict`. The existing callback retains the OAuth code and pending user intent through this step.

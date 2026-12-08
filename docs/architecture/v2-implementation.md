# Our Ground V2 candidate architecture

This is an additive candidate, not a public production cutover. Production remains on the independently checked V1 release. Read `docs/release/v2-qualification.md` for current verification and remaining gates; historical release documents describe earlier releases.

## Identity and private data

One Supabase Google identity uses the existing server-verified `app_users` foundation. Existing PKCE, exact callback origin, refresh, provider-token stripping, session revocation and suspension remain authoritative. Header/footer say Sign in or My account without exposing email. Optional interests (`find`, `give`, `represent`) can coexist and cannot grant authority. Public email registration remains disabled.

Migration 021 adds private preferences, saved public references, bounded in-app notices and account-closure records. Every operation enters `personal_request` with the server-verified actor, request ID and session hash. Browser database roles have no private-schema access. Migration 023 resolves each saved reference with a correlated, one-row lookup through the same visibility views, avoiding full-directory organization-link evaluation. Inline directory details and standalone resource pages share the save controls. At most 100 references are saved; hidden or withdrawn references become “No longer available” without leaking a title or URL. Save intent is tab-local, five-minute, origin-bound, single-use OAuth state and restricted to an explicit route/action allowlist.

A deletion request immediately removes preferences, saves, notifications and memberships, demotes/suspends the actor, and prevents reactivation through ordinary administration. Existing immutable organization evidence remains for reviewed retention. Supabase identity erasure requires operator completion; the runtime has no provider administration key. The UI and privacy policy state this distinction. No medical histories, financial accounts or home addresses are collected by these features.

## Organization review and opportunities

Claims, membership, exact listing assignments, proposed listing revisions, administrator review, source provenance and immutable auditing reuse migrations 005–020. Selecting “Represent an organization” is only a preference. No self-approval, invitation system or automatic affiliation verification was added.

Migration 022 adds `community_opportunities`, immutable version/action history and private issue reports. Historical `campaigns` is a fictional monetary demonstration (`is_demo` and `goal_cents`); it is unchanged and not used as real giving evidence.

Opportunity types are food, goods, volunteer and financial. A document contains category, title, description, instructions, requirements/quantity, restrictions, optional start, required expiry, and optional official link (required for financial support). Publication lasts at most 90 days from validation. Renewal is a new draft version and independent review. Editing published content immediately hides it. Expected-version checks and transaction locks reject stale decisions; an actor with an organization membership cannot approve that organization's need. A representative can close assigned needs immediately. Administrators can withdraw needs and resolve reports with recorded reasons.

Publication is a database projection, not a UI filter: approved, started, unexpired, nonsynthetic, visible organization/location/service, no organization suspension or relevant location privacy hold, and an active author with current exact listing membership/assignment. Revocation, expiry, withdrawal, source removal and suspension change current queries immediately. Public results omit author/reviewer identities, private review notes and database geography values. Reports are bounded and pass existing shared request admission.

The controlled pilot permits only reviewed HTTPS links on the exact official organization website host. No arbitrary URL fetch occurs. Personal payment domains, local/IP destinations, credentials, fragments and unsafe schemes are rejected. Third-party fundraising platforms and personal handles are deferred. Access review, sourced listing, opportunity review and contribution-link review are separate claims; none implies charitable status, endorsement, acceptance or tax deductibility.

## Matching and Eden

Manual matching uses the existing city/ZIP resolver and PostgreSQL/PostGIS. Type/category filters apply before ranking. Distance is straight-line from the selected locality/ZIP center, capped at 50 miles; results sort by distance, expiration and stable UUID. Without a location, expiry and UUID determine order. Public pages contain 20 records; private organization/review pages contain 50 records. No vector store, numeric urgency or impact score is used.

Saved preferences are fetched only after an explicit click, applied within the application and rechecked against the current identity. They are never included in Eden context. Manual searches do not populate Eden's giving context. Eden can initiate a bounded request such as “Find food opportunities near Harrisburg within 10 miles” and open numbered current results. Text and Live share the same typed action adapter and visible cursor. The text planner exposes only the closed giving variant for an explicit giving intent; returned arguments still undergo independent semantic validation. Current result order and selection are reconciled by the server before success is reported.

Google receives bounded public criteria and application-generated counts, distances and dates. Organization-submitted prose, titles, instructions, URLs and private data are not forwarded. The actual reviewed instructions open on the webpage; free-tier AI narration of organization prose is deliberately deferred. A page author cannot inject instructions into the model through an opportunity. Private account, staff and administration pages do not mount Eden. Manual matching does not need Gemini. Existing provider quotas and Aoede settings are unchanged; no paid fallback exists.

## Home Screen and notifications

The manifest uses the approved 192/512 icons with `purpose: any`, existing paper/deep-green colors, `/` identity/scope/start and standalone display. Apple Touch Icon remains the approved 180px asset. Only exact GET/HEAD metadata/icon paths without queries are available before age confirmation. Adjacent assets and private/API paths remain gated. The age screen still contains an inert preview and no app script.

An optional footer explanation covers Safari Share → Add to Home Screen. Safe-area padding and a connection-unavailable notice are provided. There is no service worker or offline response cache. In-app review notices require preference opt-in, are deduplicated per opportunity/version, capped at 100 and displayed for at most 90 days. New reviews prune expired/excess notices; disabling notices deletes stored notices. There is no fan-out to donors, background polling or external push. Reliable Web Push delivery, subscription custody and cleanup are deferred pending operational capacity on existing free infrastructure.

## Release boundaries

`V2_RELEASE_MODE` defaults off. Local testing uses `local`. Hosted V2 requires `protected_candidate`, one exact `V2_CANDIDATE_ORIGIN` and independent booleans `V2_PERSONAL_ACCOUNTS`, `V2_ORGANIZATION_CLAIMS`, `V2_ORGANIZATION_MANAGEMENT`, `V2_OPPORTUNITIES`, `V2_ADMIN_REVIEW`. Claims/management/review require personal accounts. Hosted origins must match the immutable deployment, the system-provided branch URL, or the exact established reviewer alias of the designated staging Preview. Production aliases are rejected. Candidate mode retains production-style sitewide age enforcement, even on staging. Legacy preview and production defaults remain unchanged.

A public V2 release therefore requires a separately reviewed release-policy change and owner decision. Do not remove host guards merely to make a candidate work. Verify deployment protection externally, generate exact Auth CSP, preserve private no-store headers, and check actual asset MIME/bytes before accepting a candidate.

The Google action keeps the existing Supabase PKCE integration and uses Google’s unchanged current G artwork locally, the approved Continue with Google wording, white background, standard border/text colors, and a 44px minimum target. Source and branding reference are recorded alongside the asset.

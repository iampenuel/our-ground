# V2 controlled pilot and operator guide

## Phase 1 controlled cutover

Keep `V2_RELEASE_MODE=personal_only`, personal accounts enabled, and organization claims, management, opportunities and admin review disabled in both runtime and UI configuration. Production uses its own Supabase project and the exact account origin `https://ourground.vercel.app`. Staging uses its protected review alias and separate database. Google and Geoapify restrict origins, so canonical-domain checks are part of the cutover.

1. Read the current PR, immutable artifact manifests and latest private recovery receipt. Verify the approved PR head, a clean source tree, all four passing checks, the verified presentation email restriction and documented physical-only exception, and canonical V1 deployment `dpl_2zvCzJnyvAV5wqs5LvQGXk2pG86y`. The main ruleset requires a PR. Check CI explicitly because it does not name required status contexts.
2. The December 7 owner instruction authorizes cutover when the mandatory gates pass. Merge PR #14 through GitHub using a merge commit pinned to the approved head. Automatic Git deployments are disabled in `vercel.json`. Confirm the canonical alias still resolves to the recorded V1. Compare the merge tree with the accepted tree. For the new commit, stage a production build with `--prod --skip-domain`, recheck its provenance, target, assets, policies, effective flags, public data and visual behavior, and compare with the qualified artifact. If the tree or runtime changed, qualify the differences before promotion. Resolve any failed check before assigning the domain.
3. Promote the exact staged production deployment ID. Within the smoke window verify the canonical alias and manifest SHA, age prompt, both homepage actions, mobile and desktop, guest Harrisburg search, live map tiles and selected listing. Using an authorized test account, complete Google, save/reload/remove, sign out and verify private access is denied. Check Eden availability, consent and approved admission limits, the organization and publishing denials, and provider usage. Record IDs, timestamps and results without credentials.
4. Roll back immediately on an artifact or binding mismatch, unexpected private access or enabled organization workflow, broken canonical authentication or saving, failed primary guest search/map, a material age/consent bypass, or unexpected billable configuration. Restore the recorded V1 deployment and its compatible runtime configuration. Verify its identity and public guest journey. Keep additive migrations, audit records and new account data. Any database restoration requires a separate reconciliation of subsequent writes.
5. After the December 8 presentation, canonical verification and the troubleshooting window, take and restore-test a fresh encrypted staging checkpoint. Confirm production `amcqkonluwavilekgjww`, staging `hrmocmvdmshoghclxyjs` and the pilot’s recorded project identity. Pause only staging, resume gaittracker-pilot within the two Free slots, and verify pilot health and a non-mutating data check against its checkpoint. Record receipts privately. Retain staging while release gates remain open.

The deferred mailbox qualification, three-item physical-only exception and qualification receipts are in the [qualification record](v2-qualification.md).


No organization was contacted, enrolled or represented during development. Begin with three to five organizations only after the owner names an independent reviewer, a backup reviewer and a contact method. Do not advertise broad participation before review capacity and provider eligibility are established.

## Phase 1 operator and support

Penuel Stanley-Zebulon is the authorized operator for privacy inquiries, account closure and provider identity deletion, correction reports, and security incidents. The public contact is [ourground-support@googlegroups.com](mailto:ourground-support@googlegroups.com). A two-way external delivery test on December 6, 2026 reached the operator and returned to the sender. External senders can post, only group members can view conversations, and the operator receives each message.

Check the restricted correction queue, pending account closures, and monitored inbox at the existing 9 a.m. and 6 p.m. Eastern checks. Keep a minimal private record of the request, project, action, outcome and any hold. Keep private correspondence, identifiers, and credentials out of Git, Gemini, and public receipts.

- **Privacy and export.** Answer general questions through support. Direct users to the authenticated export in My Account. Verify control of the account through the existing authenticated workflow before disclosing personal data. Email alone cannot authorize an export or deletion.
- **Closure.** Check the pending closure on the correct Supabase project. Match its subject UUID to the identity and authenticated closure, including suspension, before deleting the matching provider identity. Verify its removal in Supabase Auth and record completion against that same closure. A failed provider deletion stays pending. Keep the closed subject suspended and preserve required audit history and retention holds. Send a private confirmation that distinguishes completed deletion from retained records.
- **Listing corrections.** Record the public listing URL and an authoritative source in the restricted correction workflow. Verify the change against the source. Use the existing steward process to suppress a listing when required and record the reason. A public request grants no listing privileges.
- **Security incidents.** Record the time, affected feature and minimum necessary evidence privately. Close the affected capability, revoke affected sessions or credentials as appropriate, and verify containment. Keep investigation holds in place until reviewed. Use the previous V1 deployment for a code regression. Review and document the outcome and communicate privately with affected requesters.

### Transactional account email

For the December 8 presentation, keep the signed Send Email Hook enabled in staging and production. Its deployed entry point has no transport and returns a refusal for every signed email action before building a message. It needs only its own project signing secret. Keep signup enabled globally, email confirmation required, and Google and password grants enabled. The account form offers existing-password sign-in and explains the two closed operations.

After the presentation, qualify the retained sender and genuine delivered signup and recovery in staging before passing a delivery transport to the production hook or changing the application’s `emailSelfServiceEnabled` setting. Restore both surfaces together. Keep the denying hook installed during any website rollback until a compatible safe mail configuration is qualified.

**Deferred full-email procedure.** Use the official Supabase Send Email Hook with the project’s `auth-email` Edge Function. Configure the function to verify Standard Webhooks signatures. Keep a different signing secret and domain-scoped MailKite credential in each project’s Edge Function secrets. Enable the email provider, required confirmation, the existing rate limit and cooldown. The hook replaces native delivery, submits code-only messages to the fixed MailKite HTTPS send endpoint with open and click tracking explicitly disabled and accepts signup and recovery only for that project’s exact callback. A verification error, timeout or missing provider acceptance must return an error to Supabase. The hook makes one request per invocation. A timeout can occur after submission, so inspect the inbox and provider events before retrying. Keep the hook enabled while serving code-based email. Restore the previous release and transport together if rollback is needed.

Account emails contain a one-time numeric code. Inspect actual delivered MIME for each flow without opening remote images. Verify sender authentication and that the code, token hash, recipient and account data are absent from every URL. Reject authentication links, unexpected link or image destinations, and unsafe footer content. Keep both MailKite tracking switches off and retain only redacted evidence. [Supabase Send Email Hook](https://supabase.com/docs/guides/auth/auth-hooks/send-email-hook)

On December 7, the production Auth log recorded HTTP 502 while fetching the confirmation template. Supabase sent its default template and the relay rewrote the account link. The operator restored the previous production transport. Check both normal delivery and the template-error path before promotion. The sender must preserve direct account links on both paths or stop the message before delivery. A later successful template fetch alone cannot close this incident. [Supabase fallback behavior](https://supabase.com/kb/troubleshooting/email-template-not-updating)

The operator temporarily accepted provider-inserted message-open and non-authentication footer tracking with public disclosure. Keep the MailKite support request open until the upstream change is verified. Independent non-team delivery remains a follow-up. A submission event alone cannot establish inbox delivery. [Email template guidance](https://supabase.com/docs/guides/auth/auth-email-templates)

### Phase 1 database and deployment

Use `V2_RELEASE_MODE=personal_only` with personal accounts enabled, all four organizational feature flags false, and the exact canonical production origin (or the established protected staging origin on its separate project). Apply [the restricted database profile](../../ops/phase1/restrict.sql) transactionally with migrations 021–023. The legacy dispatcher retains only session check and revocation for V1 rollback compatibility. Broader organization and opportunity functions have no runtime execute grant. A future pilot requires separately reviewed permissions, personnel, and qualification.

The encrypted pre-migration application backup covers `app_private`, `our_ground_meta` and `directory_ops`. It excludes provider-managed identities and credentials. Use the private Penuel Back receipt to locate and verify the ciphertext, then restore into an isolated Unix-socket-only PostgreSQL instance. Compare all table contents and directory provenance before considering recovery. Preserve newer writes and do not restore an old snapshot directly over production. Code rollback on Hobby uses the immediately preceding production deployment and keeps the additive database state.


## Pilot intake and access

1. Confirm the organization already has a legitimate sourced public listing and that the location is appropriate to display. Resolve source withdrawals or privacy holds first.
2. Ask an authorized representative to use their own Google account, then For Organizations → Request access. The claim identifies one organization and location; additional locations require separate scoped review.
3. Independently verify their role through an official organizational channel obtained from trustworthy source material, not just the applicant's submitted link or matching email domain. Do not request identity documents, resident data or financial records. Record concise evidence and the official source URL.
4. A different administrator approves the exact listing association or rejects it with a useful reason. Never grant a role through preferences, editable OAuth metadata or an unchecked SQL update. Owner bootstrap of an administrator is a separate explicit verified-account operation; no administrator was created by V2 development.
5. Confirm the representative sees only assigned locations and can propose listing updates. Public edits still require review. Use the existing access-revocation and organization/user suspension controls when authority ends.

## Review a community need

Check the organization, exact location, actual requested contribution, category, public wording, requirements, acceptance process, restrictions, start date and expiry (maximum 90 days). Remove personal circumstances, resident identifiers and unsafe content before approval. Access approval alone is insufficient evidence that a need exists.

Independently inspect the official evidence and exact contribution destination. For this pilot the link must be HTTPS on the organization's own official host. Follow any redirects manually and verify the final destination; a matching initial host does not prove a redirect is safe. No payment is made during review. Personal payment handles and third-party fundraising destinations are outside this pilot. A donation link is not a tax-deductibility claim.

The reviewer must be independent: an author or member of that organization cannot approve its publication. Record the exact reviewed contribution URL and a concise decision. Approval uses the current version. If another edit intervened, reload and review the new version. Material edits remove the old publication immediately. Rejected records remain private; representatives can revise and resubmit. New expiry requires a newly reviewed version.

## Reports, withdrawals and access incidents

Review pending reports before new publications. For an unsafe link, misleading request or expired real-world need, withdraw the opportunity immediately and document why. Then investigate through official channels. Resolve the report only after recording the outcome; resolving a report does not itself withdraw content. Representatives can close an assigned need without waiting for a reviewer.

Suspend an organization using the existing administration controls when there is an organization-wide risk; its public needs disappear through the database projection. Revoke the individual's exact organization access when affiliation ends, and suspend the user if the account itself is unsafe. Neither an old JWT nor a saved reference restores publication. Do not release source privacy holds without the existing independent source-review procedure.

History is immutable: use the administrator audit workspace for actor/action/version decisions. An authorized database operator can inspect `app_private.opportunity_history`, joined by opportunity ID, for full submitted versions, and `opportunity_reports` for resolution notes. Runtime/browser accounts cannot directly query these tables. Preserve evidence under existing retention holds. Do not put sensitive evidence in public instructions or free-tier AI.

## Account deletion and data management

My Account allows a private data download and a typed DELETE request. The transaction immediately removes personal preferences, saved references, notifications and memberships, and permanently closes application access. A closure record marks provider deletion as pending; the runtime intentionally has no Supabase admin credential.

The owner must review pending `app_private.account_closures` through an authorized operator connection, verify the identity/request, complete deletion in the matching Supabase Auth project, and record `completed_at` only after that succeeds. Never delete a production identity while testing staging. Handle organization claims, revisions, audit and opportunity history through the existing reviewed retention/hold process; do not delete immutable history ad hoc. Existing `privacy_redact_subject` owner operations require a different active reviewer and an independently verified request. Document any retained evidence and resolve retention exceptions before closing the request. No automatic completion or guaranteed retention deadline is claimed.

Notifications are generic in-app review notices, not emails or push messages. Turning them off removes existing notices and prevents future delivery; account deletion removes them too. No donation histories, payment details or lock-screen content exist.

## Release and incident ownership

Keep a small intake ledger outside public data with actual consent, reviewer assignment, review status and next expiry check. Do not manufacture participation numbers. Check upcoming expirations weekly; expiry itself is enforced on every current database query. Define who responds to reports and deletion requests before inviting participants. If review capacity is unavailable, disable claims and publishing independently while preserving guest resource discovery.

### Public giving directory

Visitors can search the same giving directory individually or on behalf of a group. A personal account can save an organization, a specific contribution pathway, and giving preferences. Public contact details on assistance listings support inquiries only.

Migration 024 adds read-only views for published instructions and bookmark destinations. Standing pathways cite the organization’s own instructions. Recheck those sources by June 5, 2027 and withdraw or update stale pathways through a reviewed migration. The view automatically removes unchecked pathways after 180 days. Community needs continue to require scoped listing access and independent publication review. Request intake, organization management, and publishing remain closed on the presentation deployment. Send listing corrections and verification inquiries to ourground-support@googlegroups.com.

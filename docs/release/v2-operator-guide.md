# V2 controlled pilot and operator guide

No organization was contacted, enrolled or represented during development. Begin with three to five organizations only after the owner names an independent reviewer, a backup reviewer and a contact method. Do not advertise broad participation before review capacity and provider eligibility are established.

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

# FarmShield Phase 1–2 checklist audit

**Reviewed:** 2 December 2026  
**Decision:** Keep all Phase 1 and Phase 2 roadmap checkboxes open. Code and automated checks cover most named features, but the roadmap asks for real workflow verification, and several production/privacy gates are still incomplete.

## Phase 1 — Complete farm management

| Roadmap item | Current evidence | What is still needed to close it |
| --- | --- | --- |
| Audit existing features and fix incomplete or unreliable flows | Feature/domain tests, 178-test suite, production build, and this audit. | Run the farmer workflow in the deployed app and check mobile/slow-network behavior; cover any issues found. |
| Farm registration, mapping, boundaries, dashboard and profile | `src/farm-registration.mjs`, `src/nigeria-map.mjs`, `src/approved-map.mjs`, profile/dashboard components; registration, map and lifecycle tests. | A real signed-in registration-to-dashboard workflow remains unverified. |
| Weather, alerts, cloud-cover estimates and satellite crop monitoring | Weather provider, alert and cloud-history tests; `src/SatelliteMonitoring.jsx` stores dated farmer-entered observations. `src/CopernicusNdvi.jsx` and `supabase/functions/farm-ndvi/index.ts` add a consent-gated Copernicus NDVI series for a saved outline, with request construction and response validation tested in `tests/satellite-ndvi.test.mjs`. The `farm-ndvi` Edge Function is now deployed to staging with JWT verification; an unauthenticated request returned HTTP 401. The feature flag remains off. | Configure Copernicus OAuth secrets, exercise the function with a signed-in test farmer, compare real results with Copernicus Browser, and obtain privacy review before enabling it. No live Copernicus result has been checked; do not describe the integration as live or as a crop-health score. |
| Dated farm journal with photos, tasks and reminders | Journal/task/photo implementation; render/domain tests and `tests/farm-activity-access.sql` owner-isolation checks. Tasks have due and reminder dates in WAT, and `FarmActivity.jsx` surfaces overdue and due reminders when the farmer opens FarmShield. The UI clearly says email, SMS and background notifications are not enabled. | Verify actual private photo upload/view and the in-app reminder behavior in a real farmer session. |
| Crop calendars, plot subdivisions, harvest records and soil profiles | Season calendar, plot boundary/area validation, harvest and dated soil-profile modules; `tests/phase1-season-workflow.test.mjs` checks cross-feature backup/restore data. | Verify a farmer can enter and revisit the complete season flow in the app. |
| Irrigation planning and preliminary crop health guidance | Farmer-authored irrigation plans and cautious inspection guidance; domain tests. | Verify both flows in the app; guidance remains preliminary and does not diagnose or prescribe. |

**Phase 1 exit gate:** Not met yet. The automated season test validates data composition/restore, but no observed end-to-end farmer session proves reliable use throughout a season.

## Phase 2 — Land verification and Digital Farm Passport

| Roadmap item | Current evidence | What is still needed to close it |
| --- | --- | --- |
| Secure private document uploads for ownership, lease and usage rights | Private buckets, draft and scan flow, HMAC-signed malware receipts, owner isolation tests and `docs/land-document-malware-scan.md`. On 2 December 2026, staging recorded one submitted document with `scan_status=clean` and one private Storage object after the user reported completing the upload. The query read aggregate counts only; no filename, document metadata or contents were fetched. | Complete the reviewer UI loop and verify access/removal behavior for this uploaded synthetic document. The Phase 2 exit gate remains open. |
| Reviewer dashboard, evidence checklist, document review and requests for more evidence | Admin review UI, document review decisions, linked assessment evidence and reviewer-feedback workflow checks. The owner-scoped farmer integrity report policy is applied and the rollback-only owner workflow passes. | Verify the actual farmer/reviewer UI loop in the deployed app. |
| Survey boundary comparison, overlap flags and physical inspection reports | Boundary/overlap logic and site-check/inspection report UI and tests. | Verify a real reviewer case and confirm the report is visible only to its owner and authorized reviewers. |
| Record title registry searches, disputes, known encumbrances and verification expiry | Assessment fields, source-backed findings, issue reporting, renewal requests and expiry checks. | Use real authoritative registry references where available; no registry integration or independent title confirmation is established. |
| Separate consent for retention after review; deletion where permitted | Per-document retention choice, farmer removal request, explicit reviewer confirmation, Storage API removal followed by an admin completion audit, and rollback-only policy tests. | Confirm real Storage HTTP object deletion and the full admin UI action. The production SQL check does not delete a Storage object. |
| Private, explainable trust history; appeals and independent review | Owner/admin-scoped integrity records, source-required findings, response window and appeal workflow; rollback-only role-separation test. | Verify in the app and obtain genuinely independent operational/legal review; the database test uses separate synthetic reviewer accounts. |
| Unique Farm Passport with grade, rights, boundaries and verification dates | Passport view reads assessment and registration details, including rights basis, outline state, approximate area and expiry. The admin selection now uses the same created-at-then-ID order as the certificate status function, with regression coverage for tied and sub-millisecond timestamps. | Verify the displayed fields in a real farmer/reviewer flow. |
| Shareable certificate with status-check QR | Local QR generation, short-lived bearer link, limited status RPC and revocation/expiry tests. | Verify link creation, QR scan and status page on a real device/account. |

**Phase 2 exit gate:** Not met yet. The synthetic staging upload and clean scan are now confirmed, but reviewer decisions, farmer-controlled sharing, actual Storage deletion, device QR scan and independent review have not been verified end to end.

## Staging upload verification — 2 December 2026

- After the user reported submitting the staging QA upload, a read-only aggregate query found 1 submitted document with a clean scan, 1 object in the private document bucket, 0 draft rows, 1 farm and 3 registrations. No file names, document contents, names, emails, coordinates or document metadata were read.
- The staging project has 2 Auth users with prior sign-ins and 1 reviewer admin. No document reviews, registration reviews, assessments, removal requests or integrity cases are recorded yet.
- This confirms the signed-in upload and clean scan reached staging. Reviewer decisions, owner/admin/unrelated-user UI access, Storage HTTP deletion, QR device scan and independent legal/privacy/banking review remain open; do not close the Phase 2 exit gate.

## Staging deployment and verification — 1 December 2026

- Created Supabase staging project `ajjnuqmeyjzppwtkpdkl` in the existing organization and a separate Vercel project, `farmshield-phase12-staging`. Its 24 migration entries consist of the 23 application migrations and a staging-only RLS event-trigger bootstrap. The bootstrap mirrors the restricted production prerequisite that was not represented in production's migration history.
- All nine rollback-only access/workflow SQL scripts passed on staging; cleanup found no synthetic test users. No production user rows or document files were written during these checks.
- Deployed the current frontend and malware-scanner container to [farmshield-phase12-staging.vercel.app](https://farmshield-phase12-staging.vercel.app) with staging-only Supabase configuration. Restored Vercel Authentication for all staging URLs and set `VITE_LAND_DOCUMENT_INTAKE_ENABLED=false`; the latest deployment is `READY`, the public URL now returns HTTP 302, and document intake stays closed until the scanner route and signed-in workflow can be verified together.
- The first live health check exposed ClamAV's `/dev/stderr` log path failing in the Vercel container runtime. Changed it to `/tmp/clamd.log` and added `tests/scanner-config.test.mjs`. Before protection was restored, scanner health returned HTTP 200 with `ready=true` and `self_test_passed=true` on ClamAV 1.4.6; a malformed/unsigned synthetic ticket returned HTTP 401. Staging `scan-land-document` is active with `verify_jwt=true`, and an unauthenticated Edge Function request returned HTTP 401. The authenticated Edge Function-to-scanner path is not verified while the scanner URL is SSO-protected.
- Deployed `farm-ndvi` to staging with `verify_jwt=true`; an unauthenticated request returned HTTP 401. No Copernicus OAuth credentials are configured, so the signed-in provider request remains untested and the UI flag remains off.
- Verification: `npm test` — 185 passed; `npm run build` — passed; `git diff --check` — passed with existing LF/CRLF notices.
- Limits: no synthetic signed-in farmer/reviewer sessions were available after the rollback-only tests. Staging email signup returned an Auth rate-limit error, anonymous sign-in is disabled, and temporary database-seeded identities could not authenticate; those rows were removed. Real upload and review flows, farmer response/appeal, QR/status check from a device, and Storage HTTP deletion remain unverified. Copernicus provider behavior and independent legal/privacy/banking review remain outstanding. Phase 1 and 2 rows and exit gates stay open.

## Staging workflow evidence

`docs/phase-1-2-qa-runbook.md` now defines the synthetic-data staging checks for the farmer season, private upload/scan/review, evidence-gated assessment, integrity/appeal, passport/certificate/QR, revocation and actual Storage removal flows. It is a preparation artifact, not test evidence; none of these staging UI checks is marked passed yet.

### Final staging state recheck — 1 December 2026

- Supabase reports the staging project `ACTIVE_HEALTHY`, with 24 migration entries. The deployed `scan-land-document` and `farm-ndvi` functions are both `ACTIVE` with JWT verification enabled. A follow-up query found zero `test.invalid` or `example.com` test accounts.
- The staging farmer-report owner policy is included in the 24-entry migration history. Its owner/reviewer/appeal isolation workflow passed in the rollback-only staging suite; the production policy was applied with the user's approval and passed the owner workflow check.
- The staging Vercel app remains protected by Vercel Authentication and document intake remains disabled. The authenticated scanner-to-Edge-Function path is still unverified because the scanner URL is behind that protection. Keep both roadmap exit gates open.
- The staging Auth settings currently allow email signup but require confirmation (`mailer_autoconfirm=false`); anonymous users are disabled. Synthetic signups therefore need confirmation through the Auth dashboard or a deliverable test mailbox before they can sign in. Direct SQL-seeded identities failed to authenticate and were removed; do not repeat that approach.
- At the time of that recheck, the owner clarified that the two newly created test accounts belonged to the normal Supabase project. They were not queried or used. The staging project was still empty; the owner later created separate confirmed accounts in staging as recorded below.

## Staging QA accounts and policy rerun — 1 December 2026

- The owner then created two confirmed accounts in the isolated staging Auth dashboard. The first is the farmer account; the second was added to `public.farmshield_admins` as the staging reviewer. No production account was used or changed.
- Reran `tests/land-integrity-owner-workflow.sql` and `tests/phase2-review-certificate-workflow.sql` as rollback-only checks against staging. Both passed. These database tests do not establish that either account signed into the app or completed a UI workflow.
- After the reviewer account was added, reran all nine rollback-only access/workflow scripts on staging: registration, cloud-farm owner isolation, lifecycle, journal/tasks/photos, private document drafts, removal authorization, integrity child-row isolation, farmer report/appeal and Phase 2 review/certificate/revocation. All nine returned PASS. A follow-up found only the two intended staging accounts and zero farm/registration rows; no synthetic fixture users remained. These scripts do not upload a file or call Storage HTTP deletion.
- Added a one-page synthetic upload fixture at `output/pdf/staging-test-document-placeholder.pdf`. Reopened it with pypdf, confirmed the disclaimer text, and rendered it for visual inspection. It contains no personal or land details and is ready for the staging upload/removal check.
- A fresh staging query found two confirmed Auth users but zero sign-ins, farm rows and registrations. No farmer or reviewer UI workflow has run yet; the accounts remain unused for app QA.
- The staging UI, authenticated scanner-to-function path, real file upload/removal, device QR scan, Copernicus request and independent legal/privacy/banking review remain open. Keep Phase 1/2 checklist rows and exit gates open until those checks have evidence.

## Farmer integrity report policy — applied

With user approval on 27 November 2026, `supabase/migrations/20261126174055_land_integrity_owner_reports.sql` was applied to production. The policy permits only an authenticated owner to report against their own registration and only attach a document belonging to that owner and registration. `tests/land-integrity-owner-workflow.sql` passed as a rollback-only production check: farmer report and response, source-backed reviewer decision, owner appeal, independent review and outsider isolation. The actual farmer/reviewer UI journey remains unverified.

Rechecked on 27 November: all nine rollback-only Supabase integration scripts passed on production: `tests/registration-access.sql`, `tests/cloud-farms-access.sql`, `tests/farm-lifecycle-access.sql`, `tests/farm-activity-access.sql`, `tests/land-document-drafts-access.sql`, `tests/land-document-removal-access.sql`, `tests/land-integrity-access.sql`, `tests/land-integrity-owner-workflow.sql` and `tests/phase2-review-certificate-workflow.sql`. A follow-up query found zero `test.invalid` auth users. The Phase 2 workflow uses a synthetic scan receipt; these checks do not perform an actual malware scan or HTTP object deletion and do not prove the UI journey.

## Live Supabase security-advisory review

The live security advisor currently reports:

- `farmshield_private.land_document_scan_receipts` has RLS enabled with no policies. This is consistent with its private schema, revoked `public`/`anon`/`authenticated` table privileges and service-role-only table grant; it is accessed by constrained server functions. Confirm the intended private-schema posture during the independent review.
- `farmshield_check_certificate` is callable by `anon` for bearer-link checks and by `authenticated` because the status page uses the shared Supabase client, which includes a signed-in session. The extended rollback-only Phase 2 workflow now checks both roles; both received only the approved status fields, and the farmer name remained hidden without consent.
- The document removal and scan `SECURITY DEFINER` RPCs are callable by `authenticated` because the client invokes them with the farmer/reviewer JWT. Their bodies check owner or admin identity; scan receipt writes also require the server-held HMAC signature. Keep these checks covered by policy tests.
- The 27 November advisor also reported four `auth_rls_initplan` findings on the document metadata submission policy and the draft read, delete and insert policies. The then-staged migration (now `supabase/migrations/20261201093551_land_document_rls_initplans.sql`) uses the Supabase-recommended scalar-subquery form while retaining owner, non-anonymous, active-farm, clean-scan, object-existence, and draft-registration checks. A regression test verifies those predicates remain. The migration and `tests/land-document-drafts-access.sql` passed together in a rollback-only production transaction; at that point it was not permanently applied. See “Production RLS tuning verification” below for the later rollout and recheck.
- The advisor's certificate `SECURITY DEFINER` warnings correspond to the intentionally public bearer-status function and its signed-in-session path. The status function returns only approved fields and is covered by both `anon` and `authenticated` rollback-only checks. The scan/removal RPC warnings correspond to functions that check account ownership/admin status or a server-held HMAC before acting; verify these controls in independent operational review.
- Supabase Auth reports leaked-password protection disabled. Supabase's [password security guide](https://supabase.com/docs/guides/auth/password-security) says to enable this under the project's Auth settings and notes it is available on Pro and above. Supabase Auth uses HaveIBeenPwned's Pwned Passwords API for the check. The connected database tool cannot change Auth settings, so the project owner must confirm the plan, review the provider disclosure, enable it in the Dashboard, and verify signup rejects a known compromised password without logging the password.

## External and operational gates

- Vercel's latest production deployment is `READY` on `main` at commit `850da1c4677c9899a25ec7e82edfe1376d6e1938`. The public deployment returns HTTP 200 for `/`, `/signin` and `/certificate/<token>` with the same SPA shell; that confirms serving/fallback only, not signed-in UI behavior. On the production `main` source, GitHub returns no files for `FarmPlots.jsx`, `SeasonCalendar.jsx`, `HarvestRecords.jsx`, `SoilProfiles.jsx`, `IrrigationPlan.jsx`, `FarmPassport.jsx` or `FarmIntegrity.jsx`; `LandDocumentDrafts.jsx` does exist there. The current workspace is `port-farmshield-redesign`, one commit ahead of `origin/main`, with local Phase 1/2 changes still uncommitted, so production does not include the full local Phase 1/2 implementation.
- The production malware-scanner health route returned HTTP 200 with `ready: true`, `self_test_passed: true`, ClamAV `1.4.6/28194`. Vercel production has `VITE_LAND_DOCUMENT_INTAKE_ENABLED=true`. The project documentation says to keep that flag false until the scanner is healthy **and** a signed-in upload passes. Scanner health is verified; the signed-in upload is not. This leaves the production feature gate out of sync with the documented rollout condition.
- Vercel runtime errors show one historical `/container` startup failure on the `codex/malware-scan` deployment (`41b1071`); the later production scanner health check is healthy. Keep monitoring the scanner when the signed-in upload is run.
- Independent legal/privacy/banking review brief: `docs/phase-1-2-independent-review.md`; reviewer, date, findings and approval fields are pending.
- Copernicus Browser session and real provider response, actual Storage API deletion, and real farmer/reviewer UI journeys remain unverified. The optional NDVI integration is local-only and disabled by default; its Edge Function has not been deployed.
- Updated the in-app privacy notice to describe land evidence files, their rights/retention metadata, Vercel/ClamAV scanning, reviewer access, integrity cases and appeals, the limited data revealed by a shareable certificate, and consent before sending a saved outline to Copernicus. The privacy page now carries a 27 November 2026 effective date. This improves notice accuracy but still requires independent legal/privacy review against provider terms and the deployed configuration.
- Recovered all 22 applied migration SQL files from `supabase_migrations.schema_migrations.statements`, with the five previously available local sources matching the recorded statements. The approved owner-report migration was applied and its local filename now matches the database-assigned version. See `supabase/migrations/RECOVERY.md` for provenance and limits. A clean rebuild still cannot be run in this workspace because Supabase CLI, Docker and `psql` are unavailable.
- Current local verification (27 November): `npm test` — 178 passed; `npm run build` — passed; `git diff --check` — passed. The Edge Function bundles with esbuild for a syntax/package sanity check; Deno and Supabase CLI are unavailable, so this does not verify deployment/runtime behavior. The new document-policy migration has a static regression test and passed alongside the document-draft owner/reviewer access script in a production transaction that was rolled back. It has not been permanently applied; no local Postgres instance is available.

## UI QA attempt — 27 November 2026

- The user clarified that their available accounts are actual website accounts used for testing, not staging accounts, and authorized test records in their own account. No friend account was used.
- Started the local preview at `http://127.0.0.1:5174/`. The unauthenticated map and navigation shell loaded, including Sign in and Create account controls.
- The local preview uses the production Supabase project, while the deployed production app is still on an older revision without most local Phase 1–2 modules. Stopped before sign-in or any writes; no test records, uploads or changes were made.
- Phase 1–2 signed-in UI workflows remain unverified. Next QA requires an isolated staging deployment and Supabase project with synthetic farmer/reviewer accounts, plus a configured scanner. Keep all checklist items and exit gates open until then.

## Live project recheck — 27 November 2026

- At this 27 November check, production had 22 applied migrations and the RLS tuning migration remained local-only. Its only deployed Edge Function was `scan-land-document`.
- The security advisor still reports four document-policy auth init-plan findings. The performance advisor also reports 20 unindexed foreign keys, one unused reviewer index, and multiple permissive INSERT policies on integrity cases. These need review against query patterns before proposing DDL; no tuning was applied.
- Fresh local verification: `npm test` passed 178 tests; `npm run build` passed; `git diff --check` passed with only Git LF/CRLF working-copy notices.

## Implementation recheck — 1 December 2026

- Fixed current-record ordering across registration review, approved-map data, farmer dashboard and reviewer assessment selection. The UI now uses the same `(created_at, id)` descending rule as certificate status, including PostgreSQL microsecond timestamps; regression tests cover equal and sub-millisecond timestamps.
- Scoped the Passport certificate query to the selected assessment so other farms' recent links cannot crowd out this farm's links. Passport refresh now clears prior-account data, ignores stale async responses after farm/account changes, and resets the farm-name sharing choice when the selected farm changes.
- Verification after these changes: `npm test` passed 180 tests; `npm run build` passed; `git diff --check` passed (Git printed only LF/CRLF notices). No database or production changes were made.
- Staging setup remains unavailable: Supabase refused branch creation because branching requires Pro; no branch or charge resulted. Supabase CLI, Docker and `psql` are not installed in this workspace. Keep Phase 1–2 UI gates open until a non-production test environment and synthetic sessions are available.

## Connected project verification — 1 December 2026

- Production Vercel remains `READY` on `main` at `850da1c4677c9899a25ec7e82edfe1376d6e1938`; it still does not contain the local Phase 1–2 modules.
- At the time of this earlier 1 December check, production had 22 migrations and only `scan-land-document` deployed. `farm-ndvi` is not deployed. The policy-tuning migration was applied later that day; see the current deployment note below.
- The security advisor still reports leaked-password protection disabled and the reviewed SECURITY DEFINER/private-receipt notices. These require project-owner configuration or documented operational review; no production settings or data were changed in this QA attempt.

## Assessment form alignment — 1 December 2026

- Found that the reviewer form allowed A/B grades to be submitted without registry-check and expiry dates even though the database rejects those rows. Added client-side validation with clear errors, a Nigeria-time future-date check, and a rule that expiry must follow the registry-check date. Non-A/B grades cannot retain an expiry date in the form payload.
- Aligned rights-basis choices with the database: joint ownership is accepted for Grade A, and Grade B accepts only tenant, customary or other use rights. Added regression cases for these rules along with missing dates, future checks, equal/earlier expiry, and valid dates.
- Verification: focused assessment tests passed (6/6); full suite passed (182/182); production build succeeded; `git diff --check` passed with only existing LF/CRLF notices. No database or production data/settings were changed.
- This local usability fix does not close the checklist item or Phase 2 exit gate: the current production deployment does not contain this workspace revision, and a signed-in reviewer workflow remains unverified.

## Live policy recheck — 1 December 2026, 09:15 UTC

- Re-read production `pg_policies` and migration history. The database has 22 applied migrations. Farmer integrity reports require `owner_id` and `reported_by` to match the signed-in owner, a registration owned by that account, and any linked document to belong to that owner and registration. The reviewer insert path requires an admin and `owner_id <> auth.uid()`; integrity reads remain owner/admin scoped.
- The performance advisor still reports four document-policy auth init-plan findings (covered by a local-only tuning migration), 20 unindexed foreign keys, an unused reviewer index, and the two separate integrity INSERT policies. The owner and reviewer paths are disjoint by `owner_id`, so no broader access was observed. No production SQL, settings or records were changed.
- The security advisor still reports the intentional public certificate-status SECURITY DEFINER path, signed-in scan/removal RPCs, the private receipt table with RLS and no API policy, and leaked-password protection disabled. Keep these documented; the latter requires project-owner plan/privacy review and Auth configuration.

## Deployment recheck — 1 December 2026

- Vercel’s newest production deployment is still `READY` from `main` at `850da1c4677c9899a25ec7e82edfe1376d6e1938`. The workspace is `port-farmshield-redesign` at `be8cbab`, one local commit ahead of `origin/main`, with the Phase 1–2 implementation still uncommitted. No deployment was created.
- `.env.example` keeps land-document intake and Copernicus NDVI disabled by default. Earlier live Vercel inspection found production intake enabled, while signed-in upload verification is still missing. That production configuration mismatch remains for the project owner to resolve before relying on public uploads.

## Fresh rollback-only Phase 2 database check — 1 December 2026

- Re-ran `tests/phase2-review-certificate-workflow.sql` against the connected production schema. It passed for private drafts, farmer submission, reviewer evidence access, site inspection, assessment, land-issue findings, renewal request, owner-controlled certificate creation, anonymous and signed-in status checks, consent-limited fields, and revocation.
- A follow-up query found 0 `@phase2-test.invalid` auth users and 22 applied migrations. The script's transaction rolled back its synthetic records.
- Limits: the workflow inserts a synthetic scan receipt and a Storage metadata row; it does not upload a file, run ClamAV, call Storage HTTP deletion, or observe the app UI. No user account records or production settings were changed.

- Re-ran `tests/land-document-removal-access.sql` in a rollback-only production transaction. Eligibility, reviewer-only completion, retained metadata and refusal to remove a retain-for-future document passed. Cleanup found 0 `@removal-test.invalid` users. This tests database authorization and audit metadata only; it does not delete an object through the Storage API.

## Full rollback-only policy suite — 1 December 2026

- Re-ran all nine SQL integration scripts against production in sequence: registration access, cloud farm access, farm lifecycle, farm journal/tasks/photos, private land-document drafts, document removal, integrity child-row isolation, farmer integrity report/appeal, and Phase 2 review/certificate/revocation. All returned PASS.
- Follow-up cleanup query found 0 `test.invalid` auth users; applied migration history remains at 22. Every script begins a transaction and ends with `ROLLBACK`; no production records or schema/settings were changed.
- These checks verify database authorization and synthetic workflow rows only. The upload checks use synthetic scan receipts/Storage metadata; no ClamAV scan, Storage HTTP deletion, or signed-in UI session was exercised.

## Scanner health recheck — 1 December 2026

- The unique Vercel deployment hostname returned the Vercel SSO page because project SSO protection covers deployment hostnames. Rechecked through the project's public production alias instead: `GET /internal/malware-scan/healthz` returned HTTP 200 with `ready=true`, `self_test_passed=true`, and ClamAV `1.4.6/28198` (signature database timestamp 1 December 2026 06:26 UTC).
- Production `VITE_LAND_DOCUMENT_INTAKE_ENABLED` remains `true`. Scanner health passes, but no signed-in file upload has been observed; the documented rollout condition therefore remains incomplete. No Vercel settings, file objects, or records were changed.

## Production scanner routing defect — 1 December 2026

- At discovery, the deployed `scan-land-document` Edge Function was version 2. It posted scans to `farmshield-pilot-mamus-projects-2ecace9c.vercel.app`, which is behind Vercel SSO. A live health request to that host returned the Vercel login page as HTTP 200 HTML, so the Edge Function would fail when it tried to parse a scan receipt.
- The public project alias `farmshield-pilot.vercel.app` reaches the scanner service: its health route returned JSON with `ready=true` and `self_test_passed=true`, and a POST with an empty ticket returned `400 {"error":"Invalid scan ticket"}` without downloading a file.
- Fixed the local Edge Function to call the verified public alias through `supabase/functions/scan-land-document/scanner-endpoint.mjs`; the helper sits beside the entrypoint so both files can be deployed together. Added a regression test. Local verification: `npm test` passed 183 tests, `npm run build` passed, Edge Function bundling passed, and `git diff --check` passed with existing line-ending notices.
- At that point the deployed Edge Function was still version 2 with the SSO-protected host, and the routing fix had not yet been deployed. The production deployment is recorded in the later section below. A real signed-in upload and ClamAV scan still require an authorized adult test session. No file or user record was changed during this discovery check.

## Local scanner integration verification — 1 December 2026

- Added configurable `CLAMD_HOST` and `CLAMD_PORT` settings to the scanner process, retaining `127.0.0.1:3310` as its default. This allows an isolated local service test without changing production configuration.
- Added `tests/scanner-service.test.mjs`, which starts a synthetic ClamAV-compatible service, local private-storage HTTP endpoint and scanner process. It verifies invalid HMAC tickets are rejected before file download and that synthetic clean and EICAR-marked files produce receipts with the expected digest and HMAC signature.
- Verification: scanner integration test passed; full suite passed 184 tests; `npm run build` passed; the Edge Function bundled with esbuild while Deno `jsr:`/`npm:` imports were external; `git diff --check` passed with only existing LF/CRLF notices.
- This exercises the scanner locally with synthetic bytes. It does not verify a production Storage upload/removal, the signed-in app flow, or a real user session. All Phase 1/2 roadmap checkboxes and exit gates remain open.

## Production scanner routing deployment — 1 December 2026

- Deployed `scan-land-document` version 3 to project `thgxjorxbwyuunfcwvib` with the local scanner endpoint helper included. Supabase confirms the existing `verify_jwt=true` setting remains enabled.
- Live unauthenticated POST returned HTTP 401 (`UNAUTHORIZED_NO_AUTH_HEADER`); no document or account record was involved. The public scanner health route returned HTTP 200 with `ready=true` and `self_test_passed=true` (ClamAV 1.4.6/28198).
- This confirms deployment and the unauthenticated access gate only. It does not prove a signed-in upload, malware verdict recorded in Supabase, private Storage deletion, or the farmer/reviewer UI flow. Those checks still require an isolated test project and a lawful adult test session. Roadmap gates remain open.

## Production RLS tuning verification — 1 December 2026

- Applied the reviewed document-policy initialization-plan migration as `20261201093551_land_document_rls_initplans`. Its live policy predicates were checked before application; it changes evaluation of `auth.uid()`/`auth.jwt()` only and keeps existing owner, active-farm, clean-scan, object-existence and registration-binding checks.
- The rollback-only private-draft/submission/access workflow passed after application. Follow-up confirmed 0 `@draft-test.invalid` users. Migration history now has 23 entries.
- The performance advisor no longer reports the four `auth_rls_initplan` findings. Other advisories remain: 20 unindexed foreign keys, one unused reviewer index, and the two disjoint integrity-case insert policies. These were left for workload/role review rather than changed speculatively.
- This database check does not verify signed-in UI use, real uploads/scans or Storage HTTP removal. Both roadmap exit gates remain open.

## Staging check after user reported completion — 1 December 2026

- After the user replied “done” to the staging farmer sign-in/farm-save request, a read-only query still found 2 Auth users, 0 sign-ins, 1 reviewer admin, 0 farms and 0 registrations in staging project `ajjnuqmeyjzppwtkpdkl`. No staging farm save is evidenced yet.
- No data was changed by this query. The staging UI workflow and Phase 1/2 checklist items and exit gates remain open.

## Fresh local verification — 1 December 2026

- `npm test` passed all 185 tests, `npm run build` passed, and `git diff --check` passed. Git printed only existing LF/CRLF working-copy notices.
- The current workspace has no Vercel CLI, linked Vercel project, Playwright package or browser executable. No signed-in staging UI flow was run. The local suite does not replace the open staging workflow checks.

## Fresh staging database verification — 1 December 2026

- Re-ran all nine rollback-only staging SQL workflows: registration access, cloud farm access, farm lifecycle, farm activity, private document drafts, document-removal authorization, integrity child-row isolation, farmer report/appeal, and review/certificate/revocation. All nine returned `PASS`.
- Follow-up aggregate query found 2 staging Auth accounts, 0 sign-ins, 0 synthetic test users, 1 reviewer admin, 0 farms and 0 registrations. The transactions left no test data behind.
- This verifies database policy/workflow behavior only. The staging UI and both Phase 1/2 exit gates remain open.
- Reused a Vercel share link for owner access to the protected staging deployment; Vercel reports it expires on 2 December. The protected fetch returned HTTP 200 and the FarmShield app shell. No FarmShield Auth session or UI workflow was exercised; the URL token is intentionally not recorded here.
- The live staging `scan-land-document` function is version 1 and points to the staging scanner path, which remains behind Vercel SSO. A protected health request returns HTTP 200 with `ready=true` and `self_test_passed=true` (ClamAV 1.4.6/28198). Scanner health is confirmed; the signed Edge Function-to-scanner request is not. Do not point staging at the production scanner alias, since that would cross the staging/production boundary.
- Current staging advisors report the intentional public certificate-status `SECURITY DEFINER` function, authenticated scan/removal `SECURITY DEFINER` functions, leaked-password protection disabled, and one performance warning for the disjoint farmer/admin integrity-case insert policies. Health advisors report no warnings. The function warnings and auth setting still need operational/security review; the auth setting requires project-owner dashboard access.

## Staging document intake unblocked — 1 December 2026

- The user reported that no documents could be uploaded. Staging had `VITE_LAND_DOCUMENT_INTAKE_ENABLED=false`, and Vercel SSO also blocked the scanner route. Enabled intake and disabled Vercel SSO only on `farmshield-phase12-staging`; the separate production project was not changed. Supabase Auth and RLS continue to gate account data, and the scanner requires a signed HMAC ticket.
- Redeployed the staging frontend as `dpl_Du2rwrkGGMGYgudE2mDU6USEVQDi` (`READY`). The app root returns HTTP 200. A direct scanner health request returns HTTP 200 with `ready=true` and `self_test_passed=true` (ClamAV 1.4.6/28198). A direct POST with an empty ticket returns HTTP 400 `Invalid scan ticket`; the scanner rejects it before downloading any file.
- This confirms staging access, feature configuration and the scanner's public route/unsigned-ticket guard. No signed-in app session, real synthetic upload, scan receipt, reviewer flow or Storage deletion has run yet. Continue with the runbook's synthetic PDF and staging accounts only.

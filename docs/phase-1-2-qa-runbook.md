# Phase 1–2 staging QA runbook

Use only the staging app, its staging Supabase project, and synthetic records. Do not upload real identity or land-rights documents. Keep passwords, API keys and access tokens out of notes and screenshots.

## Preconditions

- [x] Confirm the staging deployment contains the Phase 1–2 worktree revision being checked. Current Vercel deployment: `dpl_FsZN17JEAzqC8rcDzd95NAWFzHk2` (`READY`).
- [x] Confirm the app points to the isolated `farmshield-phase12-staging` Supabase project (`ajjnuqmeyjzppwtkpdkl`) and its applied migration history matches the 23 application migrations plus the staging-only RLS bootstrap. Create test users only in this project; accounts in the normal/production project cannot be used for staging QA.
- [x] Create two confirmed staging Auth QA accounts through the staging Supabase Auth dashboard; the first is the farmer, the second is the reviewer. No passwords or email addresses are recorded here. Do not create login identities by inserting directly into `auth.users` or use another person's account, production credentials, or real land details.
- [x] Assign the reviewer role only to the staging reviewer account. Staging shows two Auth users and one admin, and only the newest/reviewer account has the admin role.
- [ ] Sign into the staging app with each account in separate sessions. Record only sanitized pass/fail results, not email addresses or tokens.
- [x] Confirm the staging scanner route responds with HTTP 200, `ready=true` and a passing ClamAV self-test; an unsigned scan ticket is rejected with HTTP 400 before any file download. Vercel SSO is disabled only for this isolated staging project so the scanner route can be reached. On 2 December, the user reported completing an upload and a read-only aggregate query found one submitted document with a clean scan and one private Storage object, confirming the signed-in scan path reached staging.
- [x] Confirm `VITE_LAND_DOCUMENT_INTAKE_ENABLED=true` on the isolated staging Vercel project only. The production project was not changed.
- [ ] If checking automated NDVI, deploy `farm-ndvi`, configure Copernicus OAuth secrets in staging, and confirm the feature flag is enabled only on this staging build.
- [ ] Record build/deployment ID, test date, browser/device, viewport and network profile. Do not record passwords or secrets.

## Phase 1 — Farmer season workflow

Use one synthetic farmer and a fictional farm near a non-sensitive public coordinate in Nigeria. Use a small polygon with no relation to a real person's land.

- [ ] Register the farm; edit its name/profile; save a boundary; reload and confirm its map, location and dashboard details persist.
- [ ] Open farm data; confirm the weather period and source/limits, cloud estimate, dated Sentinel scene metadata and Copernicus Browser link are scoped to the selected farm.
- [ ] If the staging NDVI feature is enabled, inspect the consent text, cancel without sending, then consent and request a synthetic field outline/date range. Compare intervals, masks and no-data reporting with Copernicus Browser.
- [ ] Add a dated journal note and a synthetic photo. Confirm the image is stored privately, signed URLs expire, metadata is removed, and another farmer cannot read it.
- [ ] Create a task with a future due date and earlier reminder date. Confirm its upcoming/reminder/due/overdue states; confirm the in-app reminder appears on opening FarmShield and no email/SMS/background notification is claimed.
- [ ] Open a weather alert and create its suggested field-check task. Repeat the same alert and confirm duplicate tasks are rejected.
- [ ] Add a named plot and outline inside the farm boundary; check invalid/outside outlines are rejected and area remains labelled as an estimate.
- [ ] Add a dated crop-calendar step, soil profile, irrigation plan, harvest record and crop-health observation. Reload each and confirm it remains attached to the chosen farm/plot.
- [ ] Export/restore the farmer's backup in staging and compare the above records. Do not use a production backup.
- [ ] Test retry/error behavior with a throttled network and a mobile viewport; confirm no action silently reports a save when it failed.

## Phase 2 — Farmer/reviewer evidence workflow

Use the [synthetic staging upload fixture](../output/pdf/staging-test-document-placeholder.pdf). It is labeled “SYNTHETIC FILE - NOT A LAND DOCUMENT” and contains no personal or land data. Do not use a real deed, lease, survey, identity record, name, phone number or address.

- [ ] Farmer creates a private draft and chooses a rights basis, retention option and sharing consent. Confirm it remains private while pending/scanning and becomes submittable only after a clean scan.
- [ ] Submit the synthetic farm and document. Confirm the farmer sees the submission and a separate reviewer can open a short-lived private link.
- [ ] Confirm a second synthetic farmer cannot view the farm, document, journal, photos or integrity case.
- [ ] Reviewer requests more evidence with clear notes; farmer sees the request and can respond with a replacement synthetic draft.
- [ ] Reviewer records the checklist, source/reference/date, boundary comparison and physical inspection. Confirm an assessment grade requires reviewed evidence and a matching rights basis; do not enter fabricated authoritative registry claims.
- [ ] Farmer reports a land issue/integrity case, responds to a finding and submits an appeal. Confirm a distinct reviewer can complete the appeal review and unrelated accounts cannot read the case.
- [ ] Check the private passport number, rights, boundary state and assessment/expiry dates. Confirm none of these screens describes the record as a title deed or government decision.
- [ ] Create a certificate with farm-name sharing off; scan its QR with a test device and confirm the public page returns only permitted fields. Repeat with consent on, then revoke and confirm the old link no longer exposes current status.
- [ ] Request document removal as the farmer, then complete it as the reviewer. Verify the actual Storage object is absent and the review/removal audit metadata remains. Also verify “retain for future” blocks deletion until the farmer requests it.
- [ ] Confirm no synthetic records remain after cleanup; retain only scrubbed pass/fail notes and screenshots with names, tokens, coordinates and file contents removed.

## Evidence and closure

For every checkbox, capture a pass/fail, timestamp and sanitized evidence reference. Record defects and retest results. Keep roadmap checkboxes open for any item that was skipped, failed, relied on synthetic DB fixtures instead of app behavior, or needs independent legal/privacy/banking review. This runbook does not replace that review or prove independent land ownership.

## Latest staging evidence — 2 December 2026

- The user reported submitting the staging QA upload. A read-only aggregate query found 1 submitted document with `scan_status=clean`, 1 private Storage object, 0 draft rows, 1 farm and 3 registrations. No filename, document metadata, document content, name, email or coordinates were read.
- Staging has 2 Auth accounts with prior sign-ins and 1 reviewer admin. There are 0 document reviews, 0 registration reviews and 0 removal requests. The second-account reviewer UI step and actual Storage removal remain unverified.
- The 2 December Supabase advisor check found no health warnings. Security and performance warnings remain documented in the roadmap; they need security/role review before any policy or Auth setting changes.
- Next: sign into the staging app with the reviewer account, open the Admin review page, and record a review for the synthetic test submission only. Do not share credentials or screenshots containing personal details.

## Assessment form validation — 2 December 2026

- The user encountered `farmshield_land_assessments_check5` after selecting a confirmed registry status without all required registry details. The database constraint correctly requires a land authority, registry reference and check date whenever the status is `confirmed`.
- Added matching validation through the public assessment helper so the form shows a clear message before insert. Staging deployment `dpl_6fHniaEW6By5e1Qr9GmVNeNXrtgh` is `READY`; its served bundle contains the validation message, the app returns HTTP 200, and scanner health remains ready. No schema migration or database-row change was made. Full suite: 188 passing tests; production build passed.
- For QA without an actual registry check, use `Not checked`; do not invent an authority or reference. Grades A/B/C still require their stated evidence. The Phase 2 reviewer and deletion gates remain open.

# FarmShield Phase 1–2 independent review brief

**Status: awaiting independent legal and privacy review.** This brief records the product behavior to review. It is not legal advice, a compliance finding, or permission to use FarmShield for regulated decisions.

## Product scope under review

FarmShield stores farm management records and submits a separate copy of selected farm details for staff review. The product records evidence and reviewer findings; it does not issue a government title, decide loan eligibility, diagnose crops, or determine fraud from missing documents.

## Data and access to inspect

- Account profile: name, email, optional phone number, account security state.
- Private farm workspace: farm name, crop, area, place, map pin, farmer-drawn boundary, plots, season plans, harvests, soil profiles, irrigation plans, field observations, journal entries, tasks, and private journal photos.
- Verification submission: farm name, crop, area, location, pin, boundary, farmer name, phone number, and evidence documents chosen for submission.
- Evidence files: farmer choice of owner, tenant, customary, joint, other or unknown rights; document type; retention preference; malware scan state; reviewer notes; removal request and completion history.
- Review history: registration checklist, registry source/reference and date, expiry, survey comparisons, physical inspection reports, issue reports, source-backed findings, private integrity cases, farmer responses, appeals, and independent appeal review.
- Public certificate link: random bearer token. The status page returns a limited result (grade, rights basis, assessment dates/expiry, link expiry and certificate number); farm name appears only when the farmer chose to share it. Revoked, expired, stale or unavailable links do not return the current-record status.

## Providers and transfers to verify

Review the current disclosures and actual deployment configuration for Supabase, Vercel, Esri, Open-Meteo/GeoNames, NASA POWER, MET Norway, Copernicus Data Space, and the malware scanning service. Confirm what coordinates or files each receives, where processing occurs, the retention period, and whether configured regions and provider terms match the product disclosures in `src/LegalPage.jsx`, `docs/land-document-malware-scan.md` and `docs/field-satellite-monitoring.md`. The Copernicus NDVI function is deployed to the isolated staging Supabase project with JWT verification, but it has no OAuth credentials, has not completed a signed-in provider request, and its frontend flag remains off. Review the saved-outline transfer, one-time consent wording, OAuth secret handling and provider quota before it is enabled.

## Questions for the reviewer

1. Are the signup, submission and file-retention choices clear and sufficient for each purpose?
2. Are collection, sharing, access, retention, removal and backup-expiry descriptions accurate for the deployed services?
3. Are the reviewer roles, signed file links, certificate bearer links and revocation process appropriate for these records?
4. Are registry evidence, grades, uncertainty language, corrections, appeals and independent review described without implying a legal ownership determination?
5. What operational controls, records, notices, or changes are required before sensitive evidence is used with real farmers or institutions?

## Evidence available

- Product disclosure: `src/LegalPage.jsx`.
- Private document intake and scan design: `src/LandDocumentDrafts.jsx`, `src/FarmerLandDocuments.jsx`, `src/AdminLandDocuments.jsx`, `supabase/functions/scan-land-document/index.ts` and `docs/land-document-malware-scan.md`.
- Database access and workflow checks: rollback-only scripts under `tests/` and the migration history in `supabase/migrations/`.
- Current app behavior and product limitations: [FarmShield-Roadmap.md](../FarmShield-Roadmap.md) and `docs/field-satellite-monitoring.md`.

## Sign-off record

- Reviewer and qualifications: pending
- Review date: pending
- Findings and required changes: pending
- Approval for sensitive production use: pending

# Getting started with FarmShield

This walkthrough takes you from the Nigeria map to your own saved farm, field records, weather information and Farm Passport. Use fictional test information while evaluating the pilot; never upload someone else's identity or land documents.

## 1. Open the map and create an account

1. Open [FarmShield](https://farmshield-pilot.vercel.app/).
2. Explore Nigeria using the map and place search.
3. Sign in or create your own account. Private farm records are associated with your account.

## 2. Register a farm

1. Open **My farms** and select **Register a farm**.
2. Enter the farm name, crop, area and location.
3. Save a reference pin and draw a land outline on the map.
4. Save and reopen the farm to confirm the information persists.

The map pin and outline describe your submitted location, not legally established ownership.

## 3. Manage farm activity

Open **Manage farm**, choose your farm, and use **Journal** to add dated observations and optional photos. Use **Tasks** to record a task, set its due date and reminder date, and mark it complete when finished. Reminders are shown inside FarmShield when you open it; no background or SMS notification is implied.

Use **Advice** for planning and observations, including crop calendars, plots, soil profiles, harvest records and irrigation plans where available. Save edits before switching farms.

## 4. Check weather and imagery

1. Open **Weather & imagery** and choose a farm or map location.
2. Read the MET Norway forecast and cloud outlook. The history-based outlook uses recent Visual Crossing observations; the weather model is shown separately.
3. For a saved farm, review weather alerts and create a field-check task if useful.
4. Review dated Sentinel-2 image records. If enabled, **Field vegetation trend** lets you consent to analysis of the saved farm outline and request NDVI statistics. NDVI is a vegetation index, not a definitive crop diagnosis.

## 5. Understand land verification

For the pilot, use only synthetic evidence in the isolated test environment. A submitted farm can be reviewed by authorized reviewers, who may request corrections or record a grade. The **Farm Passport** displays the current assessment, evidence status and expiry where available. Missing evidence is not proof of fraud.

The passport and optional short-lived verification link are not a title deed. Sharing is optional; public disclosure is limited, and a link can expire or be revoked. Land issues and private evidence concerns can be recorded in the passport. A case requiring an independent appeal reviewer must remain pending until an eligible reviewer is available.

## 6. Developer setup

For a local development environment, follow the [README](../README.md#development) and [deployment instructions](../DEPLOYMENT.md). Keep private service credentials out of browser variables and Git. Use a separately configured test backend with synthetic records; do not point local development at production.

## What is still being verified?

The Phase 1 and 2 feature sets are deployed, but complete acceptance is not claimed. Independent appeal review, actual storage removal checks, mobile and slow-network behavior, backup/restore and formal privacy/legal review remain open. See the [QA runbook](phase-1-2-qa-runbook.md) for the verification checklist.

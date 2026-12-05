# Security rollout checklist

- [x] Require fresh NDVI consent for each request; reset it when changing farms or dates.
- [ ] Validate signed-in production document scanning with synthetic files and an authorised reviewer.
- [x] Implement a database-backed satellite request cooldown; staging reservation checks passed and Edge Function v7 deployed.
- [ ] Verify a signed-in satellite analysis in staging before applying the migration and function update to production.
- [ ] Verify independent appeal review with separate authorised accounts.
- [ ] Verify approved removal of synthetic documents through Storage and verify the retention disclosures.
- [ ] Confirm leaked-password protection in Auth settings and enable it if available.
- [ ] Complete independent privacy review before broader use of sensitive evidence.

Build verification does not establish that production configuration or Storage workflows are correct. Record dated evidence for each outstanding item before closing it.

# Field satellite monitoring

FarmShield can request ten-day mean NDVI statistics and NDVI/natural-colour PNG previews for a farmer's saved farm outline from Copernicus Data Space Sentinel-2 L2A. The imagery is a composite from the latest usable interval, not live imagery. The result is a vegetation index and clear-pixel coverage record, not a crop-health diagnosis, yield estimate, ownership check or lending decision. Intervals without valid pixels remain unavailable; FarmShield does not interpolate them. Field coverage is reported only when the provider supplies a valid geometry pixel count. Preview generation can fail independently of the statistics.

## Data flow and controls

- The farmer must have a saved outline and must explicitly check the one-time consent before a request is sent.
- The signed-in farmer account is verified by the `farm-ndvi` Supabase Edge Function. It loads the outline from that account's database row; the request does not accept a boundary from the browser.
- The function requests only the selected outline and date range, capped at 365 days and sampled at 10 m in ten-day intervals. It excludes no-data, defective, dark, shadow, water, unclassified, cloud, cirrus and snow pixels using the Sentinel-2 scene classification layer.
- Copernicus OAuth credentials stay in Supabase Edge Function secrets as `COPERNICUS_CLIENT_ID` and `COPERNICUS_CLIENT_SECRET`. Never put them in a `VITE_` variable or browser code.
- Responses are cached in function memory for six hours per farmer, farm outline and date range. This cache is best-effort across edge instances. A per-instance one-minute request gap is also applied; platform-level quotas and independent abuse controls still need operational review before broad production use.
- The `farm-ndvi` Edge Function has been deployed to the staging Supabase project with JWT verification enabled. Its unauthenticated request returned HTTP 401. The service currently has no Copernicus credentials configured, and no signed-in provider request has been verified, so the feature flag remains off.

## Configuration and verification

1. Create an OAuth client in the Copernicus Data Space account dashboard and store its client ID and secret as Supabase Edge Function secrets.
2. Confirm the current Copernicus processing quota and provider terms for the intended use.
3. The `farm-ndvi` function is already deployed to staging with JWT verification enabled; confirm the function and secrets in the intended project before a test.
4. Set `VITE_COPERNICUS_NDVI_ENABLED=true` for a preview build only after a real signed-in request succeeds for an owned test farm outline.
5. Check the NDVI series against Copernicus Browser, including cloud and no-data intervals, then obtain independent privacy review before enabling wider production use.

Copernicus documentation: [Statistical API](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Statistical.html), [NDVI time-series example](https://documentation.dataspace.copernicus.eu/notebook-samples/sentinelhub/getting_started/introduction_to_SH_APIs.html), [OAuth authentication](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Overview/Authentication.html), and [quotas and limitations](https://documentation.dataspace.copernicus.eu/Quotas.html).

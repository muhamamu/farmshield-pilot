import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { copernicusImageRequest, copernicusNdviRequest, normalizeCopernicusNdvi } from "../_shared/satellite-ndvi.mjs";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const cache = new Map<string, { at: number; rows: unknown }>();
const requestTimes = new Map<string, number>();
const CACHE_TTL = 6 * 60 * 60 * 1000;
const MIN_REQUEST_GAP = 60 * 1000;
const MAX_RATE_LIMIT_ENTRIES = 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function trimRequestTimes(now: number) {
  for (const [userId, at] of requestTimes) {
    if (now - at >= MIN_REQUEST_GAP) requestTimes.delete(userId);
  }
  while (requestTimes.size >= MAX_RATE_LIMIT_ENTRIES) {
    const oldestUserId = requestTimes.keys().next().value;
    if (!oldestUserId) break;
    requestTimes.delete(oldestUserId);
  }
}

async function copernicusToken(clientId: string, clientSecret: string) {
  const form = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: clientId,
    client_secret: clientSecret,
  });
  const response = await fetch("https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: form,
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Copernicus authentication unavailable");
  const payload = await response.json();
  if (typeof payload?.access_token !== "string") throw new Error("Copernicus authentication unavailable");
  return payload.access_token as string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "Sign in first" }, 401);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const copernicusId = Deno.env.get("COPERNICUS_CLIENT_ID");
  const copernicusSecret = Deno.env.get("COPERNICUS_CLIENT_SECRET");
  if (!supabaseUrl || !anonKey) return json({ error: "Satellite access is not configured" }, 503);
  if (!copernicusId || !copernicusSecret) return json({ error: "Copernicus processing is not configured" }, 503);

  const supabase = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });

  try {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user || user.is_anonymous) return json({ error: "Sign in with a farmer account first" }, 401);

    const input = await req.json();
    const farmId = typeof input?.farm_id === "string" ? input.farm_id : "";
    const from = typeof input?.from === "string" ? input.from : "";
    const to = typeof input?.to === "string" ? input.to : "";
    if (!UUID.test(farmId) || input?.external_processing_consent !== true) {
      return json({ error: "Choose a farm and agree to send its saved outline to Copernicus." }, 400);
    }

    const { data: farm, error: farmError } = await supabase.from("farmshield_farms")
      .select("payload,farmshield_farm_state(deleted_at)")
      .eq("owner_id", user.id).eq("local_farm_id", farmId).maybeSingle();
    if (farmError || !farm) return json({ error: "Farm outline not found in this account." }, 404);
    const state = Array.isArray(farm.farmshield_farm_state) ? farm.farmshield_farm_state[0] : farm.farmshield_farm_state;
    if (state?.deleted_at) return json({ error: "Restore this farm before requesting satellite statistics." }, 409);

    const request = copernicusNdviRequest({ boundary: farm.payload?.boundary, from, to });
    const cacheKey = `${user.id}:${farmId}:${from}:${to}:${JSON.stringify(request.input.bounds.geometry)}`;
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.at < CACHE_TTL) return json(cached.rows);

    const now = Date.now();
    trimRequestTimes(now);
    const lastRequest = requestTimes.get(user.id) || 0;
    if (Date.now() - lastRequest < MIN_REQUEST_GAP) return json({ error: "Please wait a minute before requesting another satellite analysis." }, 429);
    requestTimes.set(user.id, now);

    const token = await copernicusToken(copernicusId, copernicusSecret);
    const response = await fetch("https://sh.dataspace.copernicus.eu/statistics/v1", {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(45_000),
    });
    if (!response.ok) throw new Error("Copernicus statistics unavailable");
    const rows = normalizeCopernicusNdvi(await response.json());
    const latest = [...rows].reverse().find(row => row.mean !== null);
    const images: Record<string, string> = {};
    if (latest) {
      const end = new Date(latest.date + "T00:00:00Z");
      end.setUTCDate(end.getUTCDate() + 9);
      const imageTo = end.toISOString().slice(0, 10) < to ? end.toISOString().slice(0, 10) : to;
      if (latest.date < imageTo) await Promise.all(["ndvi", "rgb"].map(async mode => {
        try {
          const image = await fetch("https://sh.dataspace.copernicus.eu/api/v1/process", {
            method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "image/png" },
            body: JSON.stringify(copernicusImageRequest({boundary: farm.payload?.boundary, from: latest.date, to: imageTo, mode})), signal: AbortSignal.timeout(20_000),
          });
          if (!image.ok || !image.headers.get("content-type")?.startsWith("image/png")) return;
          const bytes = new Uint8Array(await image.arrayBuffer());
          if (bytes.length > 2_000_000) return;
          let binary = "";
          for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i+8192));
          images[mode] = `data:image/png;base64,${btoa(binary)}`;
        } catch { /* Statistics remain available if imagery fails. */ }
      }));
    }
    const result = {
      provider: "Copernicus Data Space Sentinel-2 L2A",
      fetchedAt: new Date().toISOString(),
      from,
      to,
      aggregationDays: 10,
      resolutionMeters: 10,
      rows,
      images,
      imageryInterval: latest?.date ?? null,
      limitations: [
        "NDVI is a vegetation index, not a crop-health diagnosis, yield estimate or proof of land rights.",
        "Cloud, haze, crop stage, mixed pixels and sparse valid coverage can affect these statistics.",
        "Intervals with no valid pixels are shown as unavailable; they are not interpolated.",
      ],
    };
    if (cache.size >= 10) cache.delete(cache.keys().next().value!);
    cache.set(cacheKey, { at: Date.now(), rows: result });
    return json(result);
  } catch (error) {
    console.error("Farm satellite statistics request failed", error instanceof Error ? error.message : "unknown error");
    return json({ error: "Satellite statistics could not be loaded. Try again later." }, 502);
  }
});


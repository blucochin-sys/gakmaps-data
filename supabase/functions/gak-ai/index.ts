// deno-lint-ignore-file no-explicit-any
// GakMaps · Kitos yapay zekâ vekili — Supabase Edge Function adı: gak-ai
//
// Neden var?  Harita herkese açık bir sayfa olduğu için API anahtarı sayfada TUTULMAZ.
// Tarayıcı bu uç noktaya istek atar; anahtar yalnızca burada (Supabase gizli değişkeni) durur.
//
// Kurulum (bir kez):
//   1) Supabase → Edge Functions → Secrets → OPENROUTER_API_KEY ekle.
//      Öneri: yalnızca bu iş için ayrı bir OpenRouter anahtarı aç ve harcama sınırını 0 $ yap.
//   2) Bu dosyayı "gak-ai" adıyla yayınla. "Verify JWT" kapalı olmalı (herkese açık uç nokta).
//
// Güvenlik / maliyet önlemleri:
//   • Yalnızca izinli siteler (Origin denetimi + CORS).
//   • Yalnızca ÜCRETSİZ (":free") modeller; ücretli model istenirse ücretsize çevrilir → faturaya yansımaz.
//   • Araç / eklenti (web araması vb.) istekleri silinir; max_tokens, mesaj sayısı ve gövde boyutu sınırlı.
//   • IP başına 10 dakikada 24 istek + izolat başına günlük tavan.

const ALLOWED_ORIGINS = new Set<string>([
  "https://gakmap.online",
  "https://www.gakmap.online",
  "https://blucochin-sys.github.io",
]);
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_MODELS = "https://openrouter.ai/api/v1/models";

const MAX_BODY_BYTES = 200_000;
const MAX_MESSAGES = 40;
const MAX_TOKENS_CAP = 1024;
const RATE_WINDOW_MS = 10 * 60_000;
const RATE_MAX = 24;
const DAILY_MAX = 3000;
const MODELS_TTL_MS = 30 * 60_000;
const MAX_TRIES = 3;

// OpenRouter'ın model listesi ulaşılamazsa kullanılacak yedek (ücretsiz) modeller.
const FALLBACK_FREE = [
  "meta-llama/llama-3.3-70b-instruct:free",
  "qwen/qwen3-235b-a22b:free",
  "google/gemma-3-27b-it:free",
];
// Ücretsiz modeller arasında tercih sırası (küçük sayı = önce denenir).
const PREFERRED = [
  /llama-3\.3-70b/, /qwen3-235b/, /gpt-oss-120b/, /deepseek.*(v3|chat|r1)/,
  /llama-3\.1-405b/, /gemma-3-27b/, /mistral.*(small|large)/,
];

const isAllowedOrigin = (o: string | null): o is string =>
  !!o && (ALLOWED_ORIGINS.has(o) || LOCAL_ORIGIN.test(o));

function cors(origin: string | null): Record<string, string> {
  const h: Record<string, string> = {
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
    "Access-Control-Max-Age": "86400",
  };
  if (isAllowedOrigin(origin)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

function json(status: number, body: unknown, origin: string | null, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...cors(origin),
      ...extra,
    },
  });
}

const fail = (status: number, message: string, origin: string | null, extra: Record<string, string> = {}) =>
  json(status, { error: { message, code: status } }, origin, extra);

// ---- hız sınırı (izolat belleğinde; yeterince caydırıcı, ücretsiz) ----
const hits = new Map<string, number[]>();
let dayKey = "";
let dayCount = 0;

function retryAfterSeconds(ip: string): number {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  if (today !== dayKey) { dayKey = today; dayCount = 0; }
  if (dayCount >= DAILY_MAX) return 3600;
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (arr.length >= RATE_MAX) {
    hits.set(ip, arr);
    return Math.max(1, Math.ceil((arr[0] + RATE_WINDOW_MS - now) / 1000));
  }
  arr.push(now);
  hits.set(ip, arr);
  dayCount++;
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > RATE_WINDOW_MS) hits.delete(k);
  }
  return 0;
}

function clientIp(req: Request): string {
  const h = req.headers;
  return (h.get("cf-connecting-ip") || (h.get("x-forwarded-for") || "").split(",")[0] ||
    h.get("x-real-ip") || "anon").trim() || "anon";
}

// ---- ücretsiz model listesi ----
let modelCache: { at: number; ids: string[] } | null = null;
const rank = (id: string) => {
  const i = PREFERRED.findIndex((re) => re.test(id));
  return i < 0 ? 99 : i;
};

async function freeModels(): Promise<string[]> {
  const now = Date.now();
  if (modelCache && now - modelCache.at < MODELS_TTL_MS) return modelCache.ids;
  try {
    const r = await fetch(OPENROUTER_MODELS, { signal: AbortSignal.timeout(6000) });
    if (r.ok) {
      const j: any = await r.json();
      const list: any[] = Array.isArray(j?.data) ? j.data : [];
      const free = list.filter((m) =>
        typeof m?.id === "string" && m.id.endsWith(":free") &&
        Number(m.pricing?.prompt ?? 1) === 0 && Number(m.pricing?.completion ?? 1) === 0 &&
        (!m.architecture?.output_modalities || m.architecture.output_modalities.includes("text"))
      );
      free.sort((a, b) => rank(a.id) - rank(b.id) || (b.context_length ?? 0) - (a.context_length ?? 0));
      if (free.length) {
        modelCache = { at: now, ids: free.map((m) => m.id as string) };
        return modelCache.ids;
      }
    }
  } catch (_) { /* ağ hatası → yedek liste */ }
  // Yedek listeyi yalnızca 2 dakika sakla; sonra listeyi yeniden dene.
  modelCache = { at: now - MODELS_TTL_MS + 120_000, ids: FALLBACK_FREE };
  return FALLBACK_FREE;
}

// ---- istek temizliği ----
function cleanMessages(raw: unknown): { role: string; content: unknown }[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_MESSAGES) return null;
  const out: { role: string; content: unknown }[] = [];
  for (const m of raw as any[]) {
    if (!m || typeof m !== "object") return null;
    const role = m.role;
    if (role !== "system" && role !== "user" && role !== "assistant") continue; // tool vb. rolleri at
    if (typeof m.content === "string") {
      out.push({ role, content: m.content });
    } else if (Array.isArray(m.content)) {
      const parts: any[] = [];
      for (const p of m.content) {
        if (p?.type === "text" && typeof p.text === "string") parts.push({ type: "text", text: p.text });
        else if (p?.type === "image_url" && typeof p.image_url?.url === "string" &&
          /^(data:image\/|https:\/\/)/.test(p.image_url.url)) {
          parts.push({ type: "image_url", image_url: { url: p.image_url.url } });
        }
      }
      if (parts.length) out.push({ role, content: parts });
    }
  }
  return out.length ? out : null;
}

const clamp = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};

export async function handler(req: Request): Promise<Response> {
  const origin = req.headers.get("origin");
  const key = Deno.env.get("OPENROUTER_API_KEY") || Deno.env.get("OPENROUTER_KEY") || "";

  if (req.method === "OPTIONS") {
    return new Response(null, { status: isAllowedOrigin(origin) ? 204 : 403, headers: cors(origin) });
  }
  if (req.method === "GET") {
    return json(200, { ok: true, service: "gak-ai", configured: Boolean(key) }, origin);
  }
  if (req.method !== "POST") return fail(405, "Yalnızca POST kabul edilir.", origin);
  if (!isAllowedOrigin(origin)) return fail(403, "Bu site yapay zekâ uç noktasını kullanamaz.", origin);

  const wait = retryAfterSeconds(clientIp(req));
  if (wait > 0) {
    return fail(429, "Çok fazla istek gönderildi; biraz sonra tekrar dene.", origin, { "Retry-After": String(wait) });
  }
  if (!key) return fail(503, "SERVER_API_KEY_MISSING", origin);

  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_BODY_BYTES) return fail(413, "İstek çok büyük.", origin);
  let input: any;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY_BYTES) return fail(413, "İstek çok büyük.", origin);
    input = JSON.parse(text);
  } catch (_) {
    return fail(400, "Geçersiz JSON.", origin);
  }
  const messages = cleanMessages(input?.messages);
  if (!messages) return fail(400, "Geçerli mesaj bulunamadı.", origin);

  // İstenen model ":free" ise ilk onu dene; değilse ücretsiz listenin başından başla.
  const free = await freeModels();
  const asked = typeof input.model === "string" ? input.model : "";
  const candidates: string[] = [];
  if (asked.endsWith(":free") && /^[\w.\-\/:]+$/.test(asked)) candidates.push(asked);
  for (const id of free) if (!candidates.includes(id)) candidates.push(id);

  const base: Record<string, unknown> = {
    messages,
    stream: input.stream !== false,
    temperature: clamp(input.temperature, 0, 1.2, 0.6),
    max_tokens: clamp(input.max_tokens ?? input.max_completion_tokens, 16, MAX_TOKENS_CAP, 800),
  };
  if (input.top_p != null) base.top_p = clamp(input.top_p, 0, 1, 1);

  let lastStatus = 0;
  for (const model of candidates.slice(0, MAX_TRIES)) {
    let up: Response | null = null;
    try {
      up = await fetch(OPENROUTER_URL, {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + key,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://gakmap.online",
          "X-Title": "GakMaps Kitos",
        },
        body: JSON.stringify({ ...base, model }),
        signal: AbortSignal.timeout(100_000),
      });
    } catch (_) { up = null; }
    if (up && up.ok) {
      return new Response(up.body, {
        status: 200,
        headers: {
          "Content-Type": up.headers.get("content-type") ?? "application/json",
          "Cache-Control": "no-store",
          "X-Accel-Buffering": "no",
          ...cors(origin),
        },
      });
    }
    lastStatus = up ? up.status : 0;
    if (up) await up.body?.cancel().catch(() => {});
    // 401/402/403: anahtar ya da kredi sorunu → başka model denemek anlamsız.
    if (lastStatus === 401 || lastStatus === 402 || lastStatus === 403) break;
  }

  if (lastStatus === 401 || lastStatus === 402 || lastStatus === 403) {
    return fail(503, "PROXY_NOT_CONFIGURED: OpenRouter anahtarı geçersiz ya da sınırı dolmuş.", origin);
  }
  // 429 döndürmek istemciyi (Kitos) üç kez yeniden denemekten korur.
  return fail(429, "Ücretsiz yapay zekâ modelleri şu an yoğun; bir dakika sonra tekrar dene.", origin, { "Retry-After": "30" });
}

if (typeof (globalThis as any).Deno !== "undefined" && typeof (globalThis as any).Deno.serve === "function") {
  (globalThis as any).Deno.serve(handler);
}

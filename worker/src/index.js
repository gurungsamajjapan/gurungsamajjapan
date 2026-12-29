const MAX_REQUEST_BYTES = 2048;
const MAX_ATTEMPTS = 10;
const WINDOW_SECONDS = 60;

function responseHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "600",
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "Vary": "Origin"
  };
}

function jsonResponse(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: origin ? responseHeaders(origin) : { "Content-Type": "application/json; charset=utf-8" }
  });
}

async function hashClientIp(ip, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ip)));
  return [...digest].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function recordAttempt(db, ipHash) {
  const windowStart = Math.floor(Date.now() / (WINDOW_SECONDS * 1000));
  await db.prepare(`
    INSERT INTO verification_attempts (ip_hash, window_start, attempts)
    VALUES (?, ?, 1)
    ON CONFLICT(ip_hash) DO UPDATE SET
      attempts = CASE
        WHEN verification_attempts.window_start = excluded.window_start
        THEN verification_attempts.attempts + 1
        ELSE 1
      END,
      window_start = excluded.window_start
  `).bind(ipHash, windowStart).run();
  const row = await db.prepare(
    "SELECT attempts FROM verification_attempts WHERE ip_hash = ?"
  ).bind(ipHash).first();
  return row && row.attempts <= MAX_ATTEMPTS;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const allowedOrigins = new Set((env.ALLOWED_ORIGINS || "").split(",").map(value => value.trim()));
    if (!origin || !allowedOrigins.has(origin)) {
      return jsonResponse({ error: "forbidden" }, 403, null);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: responseHeaders(origin) });
    }

    const url = new URL(request.url);
    const isRegister = url.pathname === "/api/membership/register";
    if (url.pathname !== "/api/membership/verify" && !isRegister) {
      return jsonResponse({ error: "not_found" }, 404, origin);
    }
    if (request.method !== "POST") {
      return jsonResponse({ error: "method_not_allowed" }, 405, origin);
    }
    if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) {
      return jsonResponse({ error: "unsupported_media_type" }, 415, origin);
    }
    if (!env.DB || !env.RATE_LIMIT_SECRET) {
      return jsonResponse({ error: "verification_unavailable" }, 503, origin);
    }

    const contentLength = Number(request.headers.get("Content-Length"));
    if (contentLength > MAX_REQUEST_BYTES) {
      return jsonResponse({ error: "request_too_large" }, 413, origin);
    }

    try {
      const ipHash = await hashClientIp(
        request.headers.get("CF-Connecting-IP") || "local",
        env.RATE_LIMIT_SECRET
      );
      if (!await recordAttempt(env.DB, ipHash)) {
        return jsonResponse({ error: "rate_limited" }, 429, origin);
      }

      const body = await request.text();
      if (body.length > MAX_REQUEST_BYTES) {
        return jsonResponse({ error: "request_too_large" }, 413, origin);
      }
      let payload;
      try {
        payload = JSON.parse(body);
      } catch {
        return jsonResponse({ error: "invalid_json" }, 400, origin);
      }

      if (isRegister) {
        const newEmail = typeof payload?.email === "string" ? payload.email.trim().toLowerCase() : "";
        if (newEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
          return jsonResponse({ error: "invalid_input" }, 400, origin);
        }
        // Atomic increment: SQLite runs each statement as one unit, so two
        // simultaneous applicants can never receive the same number.
        const next = await env.DB.prepare(
          "UPDATE member_counter SET last = last + 1 WHERE id = 1 RETURNING last"
        ).first();
        const number = String(next.last).padStart(12, "0");
        await env.DB.prepare(
          "INSERT INTO members (membership_number, email, status) VALUES (?, ?, 'pending')"
        ).bind(number, newEmail).run();
        return jsonResponse({ membershipNumber: number }, 200, origin);
      }

      const membershipNumber = typeof payload?.membershipNumber === "string"
        ? payload.membershipNumber.trim()
        : "";
      const email = typeof payload?.email === "string" ? payload.email.trim().toLowerCase() : "";
      if (!/^[0-9]{12}$/.test(membershipNumber) || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return jsonResponse({ error: "invalid_input" }, 400, origin);
      }

      const member = await env.DB.prepare(
        "SELECT 1 AS matched FROM members WHERE membership_number = ? AND email = ? AND status = 'active' LIMIT 1"
      ).bind(membershipNumber, email).first();
      return jsonResponse({ verified: Boolean(member) }, 200, origin);
    } catch (error) {
      console.error("Member verification request failed.", error);
      return jsonResponse({ error: "verification_unavailable" }, 500, origin);
    }
  },

  async scheduled(_event, env, context) {
    const currentWindow = Math.floor(Date.now() / (WINDOW_SECONDS * 1000));
    context.waitUntil(
      env.DB.prepare("DELETE FROM verification_attempts WHERE window_start < ?")
        .bind(currentWindow - 2)
        .run()
    );
  }
};

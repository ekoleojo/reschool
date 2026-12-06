# Cloudflare Free CDN Setup for ReSchool (`reschool.uk`) — £0/month

`web/src/proxy.ts` already emits RFC 9213 `Cloudflare-CDN-Cache-Control` and `CDN-Cache-Control` headers:
- **Public HTML, Sitemap, RSS, and Public APIs:** `public, max-age=3600, stale-while-revalidate=86400`
- **Private / Auth / Contact / Shortlist & Next.js RSC (`RSC: 1`) payloads:** `no-store` (prevents RSC cache poisoning and guarantees user sessions/shortlists are never cached)

---

## Step 1 — Add `reschool.uk` to Cloudflare Free (£0)
1. Sign in to https://dash.cloudflare.com → **Add a domain** → enter `reschool.uk` → select the **Free (£0)** plan.
2. Cloudflare will scan your existing Google Cloud Run DNS records (typically 4 `A` records + 4 `AAAA` records on `@`, and/or a `CNAME` on `www` pointing to `ghs.googlehosted.com`).
3. Update your domain registrar's nameservers to the two Cloudflare nameservers shown (takes ~5–15 minutes to activate).
4. **Before** turning on the orange proxy cloud, make sure **SSL/TLS → Overview** is set to **Full (strict)** (important: Cloud Run already has a valid Google-managed TLS cert; using `Flexible` causes redirect loops!).
5. In **DNS → Records**, switch the proxy toggle on `reschool.uk` (and `www`) to **Proxied (Orange Cloud)**.

> **Important Google Cloud Run Cert Note:** Keep your `reschool.uk` domain mapping active in Cloud Run. When Google renews the managed cert (~every 60–90 days), Cloud Run uses HTTP-01 validation which works cleanly through Cloudflare when **Always Use HTTPS** is enabled with **Full (strict)** (or temporarily toggling DNS-only if a renewal alert ever appears).

---

## Step 2 — Add 1 Cloudflare Cache Rule (Caching → Cache Rules → Create rule)
By default, Cloudflare only caches static assets (`.js`, `.css`, `.png`), not HTML. This single free Cache Rule enables UK edge caching for public HTML while respecting our origin `Cloudflare-CDN-Cache-Control: no-store` headers on auth and RSC requests:

- **Rule name:** `Cache Public ReSchool Pages (Bypass Auth & RSC)`
- **When incoming requests match → Edit expression:**
```text
(http.host eq "reschool.uk" or http.host eq "www.reschool.uk") and not starts_with(http.request.uri.path, "/api/auth") and not starts_with(http.request.uri.path, "/api/user") and not starts_with(http.request.uri.path, "/api/contact") and not starts_with(http.request.uri.path, "/signin") and not starts_with(http.request.uri.path, "/shortlist") and not starts_with(http.request.uri.path, "/_next/") and not any(http.request.headers["rsc"][*] eq "1") and not (http.request.uri.query contains "_rsc=")
```
- **Then:**
  - **Cache eligibility:** `Eligible for cache`
  - **Edge TTL:** `Use cache-control header if present, bypass cache if not`
  - **Browser TTL:** `Respect origin TTL`
- Click **Deploy**.

---

## Step 3 — Recommended Free Speed Settings (Optional, 30 seconds)
- **Speed → Optimization → Content Optimization:**
  - Enable **Brotli** (on by default — cuts homepage HTML/JS ~15% smaller than gzip!).
  - Leave **Rocket Loader** **OFF** (Rocket Loader breaks Next.js hydration).
- **Network:** Keep **HTTP/2** and **HTTP/3 (with QUIC)** **ON**.
- **SSL/TLS → Edge Certificates:** Turn **Always Use HTTPS** **ON**.

---

## Step 4 — Verify Edge Caching Works
Run twice from any terminal:
```bash
curl -sI -H "Accept: text/html" https://reschool.uk/ | grep -iE "server|cf-cache-status|cdn-cache-control"
```
Expected result:
- 1st hit: `server: cloudflare`, `cf-cache-status: MISS`
- 2nd hit: `server: cloudflare`, **`cf-cache-status: HIT`** (UK TTFB drops to **~25–50 ms**, with zero Cloud Run cold starts!)

And verify auth/RSC safety:
```bash
curl -sI https://reschool.uk/api/auth/session | grep -iE "cf-cache-status|cache-control"
curl -sI -H "RSC: 1" https://reschool.uk/ | grep -iE "cf-cache-status|cdn-cache-control"
```
Both must return `cf-cache-status: DYNAMIC` or `BYPASS` and `no-store`.

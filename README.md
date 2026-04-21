# bagents

Cloudflare Worker + D1 that probes how AI assistants fetch web content. Inspired by [What nginx logs prove about AI traffic vs referral traffic](https://surfacedby.com/blog/nginx-logs-ai-traffic-vs-referral-traffic).

## How it works

1. Deploy the Worker to your domain
2. Prompt AI assistants with unique URLs (`?ai=chatgpt`, `?ai=claude`, etc.)
3. The Worker logs every request's user-agent, IP, headers, and Cloudflare geo data to D1
4. Query the admin endpoint to see which assistants identify themselves and how

## What gets logged

Every request is captured with:

| Field | Source |
|---|---|
| `ua` | `User-Agent` header |
| `ip` | `CF-Connecting-IP` |
| `referer` | `Referer` header |
| `accept` | `Accept` header |
| `probe` | `?ai=` query parameter |
| `country` | `request.cf.country` |
| `asn` | `request.cf.asn` |
| `colo` | `request.cf.colo` (Cloudflare datacenter) |

## Deploy

```bash
# Create D1 database
wrangler d1 create ai-traffic-probe

# Update wrangler.toml with the database_id

# Initialize schema
wrangler d1 execute ai-traffic-probe --remote --file=schema.sql

# Set admin secret
echo "your-secret" | wrangler secret put ADMIN_TOKEN

# Deploy
wrangler deploy
```

## Probe URLs

Prompt each assistant with a URL pointing at your Worker:

```
https://your-worker.workers.dev/?ai=chatgpt
https://your-worker.workers.dev/?ai=claude
https://your-worker.workers.dev/?ai=gemini
https://your-worker.workers.dev/?ai=perplexity
https://your-worker.workers.dev/?ai=copilot
https://your-worker.workers.dev/?ai=grok
https://your-worker.workers.dev/?ai=meta
https://your-worker.workers.dev/?ai=manus
```

## Admin API

All endpoints require `Authorization: Bearer <ADMIN_TOKEN>`.

```bash
TOKEN="your-admin-token"
BASE="https://your-worker.workers.dev"

# Recent requests (default)
curl -H "Authorization: Bearer $TOKEN" "$BASE/admin/probe"

# Group by user-agent and probe
curl -H "Authorization: Bearer $TOKEN" "$BASE/admin/probe?group=ua"

# Bot user-agents only
curl -H "Authorization: Bearer $TOKEN" "$BASE/admin/probe?group=bots"

# Timeline of hits per probe
curl -H "Authorization: Bearer $TOKEN" "$BASE/admin/probe?group=timeline"

# Limit results
curl -H "Authorization: Bearer $TOKEN" "$BASE/admin/probe?limit=50"
```

## Why Cloudflare Workers

| Feature | nginx | Cloudflare Worker |
|---|---|---|
| Geo / ASN data | needs GeoIP module | `request.cf` built-in |
| Datacenter info | not available | `request.cf.colo` |
| Storage | filesystem logs | D1 (SQL) |
| Query interface | grep/awk | SQL via admin API |
| No origin dependency | requires nginx as proxy | runs at edge independently |

## Known retrieval user-agents

From the [original research](https://surfacedby.com/blog/nginx-logs-ai-traffic-vs-referral-traffic):

| Assistant | User-agent | Identifiable |
|---|---|---|
| ChatGPT | `ChatGPT-User/1.0` | Yes |
| Claude | `Claude-User/1.0` | Yes |
| Perplexity | `Perplexity-User/1.0` | Yes |
| Manus | `Manus-User/1.0` | Yes |
| Meta AI | `meta-webindexer/1.1` | Partially |
| Gemini | no live fetch | Invisible |
| Copilot | plain Chrome | Invisible |
| Grok | plain Safari/Chrome | Invisible |

## License

MIT

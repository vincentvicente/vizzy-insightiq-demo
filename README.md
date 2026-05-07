# vizzy-insightiq-demo

Standalone full-stack SvelteKit demo of the InsightIQ (Phyllo) creator
auth + data fetch flow. Each browser session creates a fresh InsightIQ
user; visitor connects TikTok / Instagram / YouTube via the Connect
SDK; UI buttons trigger backend API calls and render the JSON
responses inline.

---

## 1. Local deployment

Prerequisites: Node 18+ and npm.

```bash
git clone https://github.com/vincentvicente/vizzy-insightiq-demo.git
cd vizzy-insightiq-demo

npm install

cp .env.example .env
# Open .env and fill in:
#   INSIGHTIQ_CLIENT_ID
#   INSIGHTIQ_CLIENT_SECRET
#   INSIGHTIQ_BASE_URL  (defaults to https://api.staging.insightiq.ai)

npm run dev
# → http://localhost:5173
```

To verify the credentials work without opening a browser:

```bash
curl -X POST http://localhost:5173/api/session/init | jq
# → returns { user_id, sdk_token, expires_at, ... }
```

---

## 2. Verified API endpoints

All endpoints below have been tested end-to-end on
`api.staging.insightiq.ai` with real authorized TikTok and YouTube
accounts. Each one is a thin proxy that forwards to the underlying
InsightIQ API using the server-held `client_id` + `client_secret`
(Basic auth). The browser never sees the secret.

| Method | Path | Forwards to | Verified |
|---|---|---|---|
| POST | `/api/session/init` | `POST /v1/users` + `POST /v1/sdk-tokens` | ✅ |
| GET | `/api/accounts?user_id=...` | `GET /v1/accounts?user_id=...&limit=50` | ✅ |
| GET | `/api/data/account?account_id=...` | `GET /v1/accounts/{id}` | ✅ |
| GET | `/api/data/profile?account_id=...` | `GET /v1/profiles?account_id=...&limit=1` | ✅ |
| GET | `/api/data/contents?account_id=...&limit=N&offset=M` | `GET /v1/social/contents?account_id=...&limit=N&offset=M` | ✅ (incl. pagination) |
| GET | `/api/data/audience?account_id=...` | `GET /v1/audience?account_id=...` | ✅ (returns `{}` on accounts without enough activity) |

Pagination on `contents` is exposed via prev/next buttons in the UI.
Default page size is 10; larger values pass through to InsightIQ.

---

## 3. Platform capability matrix (verified on staging)

What's actually returnable per platform, based on tests run with this
demo:

| Platform | Identity | Engagement | Identity Audience | Engagement Audience | Connect requires |
|---|---|---|---|---|---|
| **Instagram** | ✅ | ✅ | ✅ | ✅ | **Business or Creator** mode (Personal accounts cannot be authorized) |
| **TikTok** | ✅ | ✅ | ⚠️ Business + ~100 followers | ❌ **Platform does not expose** | Business recommended (Personal returns basic engagement only) |
| **YouTube** | ✅ | ✅ | ⚠️ ~100 subscribers needed | ⚠️ ~100 subscribers needed | Any account |

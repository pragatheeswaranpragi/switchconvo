# switchconvo — Eppadi Work Aagudhu? (Friendly Tanglish Guide)

Hey nanba! 👋
Indha doc-la **switchconvo** eppadi work aagudhu, conversation-a eppadi store panrom, "idhu indha user-oda chat dhaan" nu eppadi identify panrom, and full architecture-a eppadi implement pannirukkom nu romba simple-a, oru friend kitta pesura maari paakalam.

---

## 1. First, switchconvo enna pannudhu? (Big Picture)

Imagine panniko:
Nee **Claude** (Web illa Mobile App)-la oru coding bug pathi pesittu irukka. Paadhi-la unakku **Gemini**-la adhe chat-a continue pannanum nu thonudhu. Normal-a enna pannuva? Full chat-a copy-paste pannuva, illa thirumba first-la irundhu explain pannuva — semma kaduppu!

**switchconvo** idha 2-word command-la solve pannudhu:
1. Claude-la sollu: **`"switchconvo grab this"`**
2. Gemini open panni sollu: **`"switchconvo continue"`**

Avlo dhaan! Browser extension kooda thevai illa. **Web, Desktop, iOS, Android** ellathulayum work aagum, because idhu oru **Remote MCP (Model Context Protocol) Server**.

> **Important magic:** Idhu unga old chats-o, global AI memory-o edhuvume mix pannaadhu. Nee grab panna **andha oru conversation mattum** dhaan transfer aagum.

---

## 2. Full Flow Eppadi Work Aagudhu? (Step-by-Step)

```mermaid
flowchart LR
    C["Claude (Web/Mobile)"] -->|"1. 'switchconvo grab this'"| S["switchconvo Server (/mcp)"]
    S -->|"2. Save to slot"| DB["SlotStore (JSON / Upstash Redis)"]
    G["Gemini (Web/Mobile)"] -->|"3. 'switchconvo continue'"| S
    DB -->|"4. Fetch exact thread"| S
    S -->|"5. Isolated continuation prompt"| G
```

Step-by-step paarunga:

1. **Nee Claude-la `"switchconvo grab this"` nu sollum podhu:**
   * Claude-ku namma server instructions (`server/mcp-handler.js`) & tool description (`server/mcp-tools.js`) theriyum.
   * Adhu automatic-a `grab_conversation` tool-a call pannum.
   * Andha call-la **indha chat-oda messages, title, current state, open question** mattum anuppum (vera endha chat history-um anuppaadhu).
2. **Namma Server adha save pannum:**
   * `shared/handoff-core.js` andha messages-a clean panni normalize pannum (`user` / `assistant` roles fix pannum, extra spaces/newlines clean pannum).
   * `server/store.js` adha oru **slot**-la save pannum (default slot name `"latest"`, illa nee `"switchconvo grab this as auth-bug"` nu sonna `"auth-bug"` slot-la save aagum).
3. **Nee Gemini-la `"switchconvo continue"` nu sollum podhu:**
   * Gemini `continue_conversation` tool-a call pannum.
   * Server andha slot-la irukkura exact conversation-a eduthu, `buildContinuationPrompt()` moolama oru strict prompt-a wrap panni Gemini-ku kudukum:
     * `[CONVERSATION HANDOFF — CONTINUE THIS CHAT ONLY]`
     * `STRICT ISOLATION RULE: Continue ONLY the conversation below. Do NOT import unrelated memory.`
   * Gemini adha padichittu, exact-a Claude enga vittucho anga irundhe natural-a continue pannum!

> **Chinna smart trick:** Plain `"continue"` nu nee sonna trigger aagaadhu — `"switchconvo continue"` nu sonna mattum dhaan trigger aagum. So unga normal chatting disturb aagaadhu.

---

## 3. Conversation-a Eppadi Keep (Store) Panrom? (`server/store.js`)

Conversation-a enga store panrom nu paatha, namma kitta **2 storage modes** irukku — environment-ku etha maari automatic-a choose pannikkum (`createSlotStore()`):

### Mode A: Local / Docker — `SlotStore` (JSON File)
* Nee local-la run panna `data/slots.json` file-la save aagum.
* Vercel-la Redis illaama run panna temporary-a `/tmp/switchconvo-slots.json`-la save aagum.
* **Crash-safe write:** Direct-a file-a overwrite pannaama, first `slots.json.tmp`-la ezhudhi, apram atomic-a `fs.renameSync()` panni `slots.json`-ku maathum. So file corrupt aagaadhu.

### Mode B: Vercel / Production — `RedisSlotStore` (Upstash Redis / Vercel KV)
* Vercel serverless functions stateless (ovvoru request-um vera container-la run aagalaam). Adhunaala `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (illa `KV_REST_API_*`) irundha automatic-a **Redis** use pannum.
* External npm library kooda thevai illa — Node 18+ built-in `fetch()` vechu direct-a Redis REST API call pannudhu!

### Slots, `lastSlot` & Auto-Expiry (TTL)
* **Named Slots:** Nee ore time-la pala chats-a thani thaniya save pannalaam (`"auth-bug"`, `"api-design"`, `"css-grid"`).
* **`lastSlot` Magic:** Nee `"switchconvo grab this as auth-bug"` nu oru slot name kuduthu save pannalum, Gemini-la verum `"switchconvo continue"` nu sonna podhum! Server `lastSlot`-a track pannirukkuradhala, last-a grab panna `"auth-bug"` chat-a automatic-a eduthu kuduthudum.
* **24 Hours Auto-Expiry:** Ovvoru saved conversation-kum **24 hours TTL** (`DEFAULT_TTL_MS`) irukku. 24 mani neram (24 hrs) apram automatic-a expire aagi delete aayidum — pazhaya chats accumulate aagi privacy issue varaadhu.

---

## 4. "Idhu Indha User-oda Conversation Dhaan" nu Eppadi Address Panrom? (`server/auth.js` + `server/store.js`)

Idhu romba mukkiyamana part machan! Yaar venalum namma server URL-a call panni unga chat-a paathura koodaadhu la? Adha rendu layer-la handle panrom:

### Layer 1: Authentication — Yaar Request Anuppuraanga? (`server/auth.js`)
Claude/Gemini namma `/mcp` endpoint-a hit pannum podhu:
1. Token illaana server **`401 Unauthorized`** anuppum + OAuth discovery URL (`/.well-known/oauth-protected-resource`) kudukum.
2. Client automatic-a **OAuth 2.1 + PKCE (S256)** flow start pannum:
   * `/oauth/register` → Client-ku `switchconvo_<random>` ID kidaikum.
   * `/oauth/authorize` → Unakku oru dark-mode login screen kaatum. Anga nee unga personal **`SWITCHCONVO_PIN`** enter pannuva (`crypto.timingSafeEqual` vechu secure-a verify pannum).
   * PIN correct-a irundha, server oru **HMAC-SHA256 signed auth code** (`scode_<JWT>`) generate pannum (5 mins validity).
   * `/oauth/token` → PKCE verifier check panni, **30-day signed Bearer Token** kudukum.
3. **Stateless Serverless Auth:** Andha auth code & Bearer token rendu-me `SWITCHCONVO_AUTH_SECRET` vechu cryptographically sign pannirukkom. Adhunaala Vercel-la Request 1 Instance A-layum, Request 2 Instance B-layum ponaalum smooth-a verify aagum — shared RAM thevai illa!
4. **Token-la `sub` (User ID):** Ovvoru Bearer token payload-layum `{ sub: userId, scope, iat, exp }` irukkum. Request varum podhu `authenticateRequest()` token-a verify panni `authInfo.userId` (`claims.sub`) return pannum.

### Layer 2: Per-User Data Isolation (`server/store.js`)
Andha `userId`-a vechu dhaan storage-la data separate aagudhu:
* **JSON Store-la:** `users` object kulla ovvoru user-kum thani bucket irukkum:
  ```json
  {
    "users": {
      "<userId>": {
        "lastSlot": "auth-bug",
        "slots": { ... }
      }
    }
  }
  ```
* **Redis Store-la:** Ovvoru user-kum thani key:
  ```text
  switchconvo:user:<userId>
  ```
* So User A-oda slots-a User B-ala eppovume access panna mudiyaadhu — `mcp-handler.js` ella tool calls-kum (`grab`, `continue`, `list`, `drop`) authenticated `authInfo.userId`-a pass pannudhu.

> **Current Setup Note:** Ippo self-hosted personal use-kaaga, PIN verify aana apram `userId` default-a `'default'` nu set aagudhu (ungaloda private server + private PIN). Future-la idha multi-user SaaS-a maathanum na, `/oauth/authorize`-la user login (email/OAuth account ID) add panni `userId: loggedInUser.id` nu maathina podhum — storage & MCP layer already multi-user ready-a dhaan irukku!

---

## 5. Codebase Structure — Endha File Enna Pannudhu?

Zero external npm dependencies! Full-a pure Node.js (`>= 18`) built-in modules (`http`, `crypto`, `fs`, `fetch`, `node:test`) vechu build pannirukkom:

| File | Enna Vela Paakudhu? |
| :--- | :--- |
| `server/server.js` | Main HTTP server & router. `/` dashboard page, `/api/health`, OAuth routes, `/mcp` endpoint, CORS, 2 MB body limit ellaam inga dhaan. |
| `api/index.js` & `vercel.json` | Vercel serverless entry point. Ella URLs-ayum `createRequestHandler()`-ku route pannum. |
| `server/auth.js` | OAuth 2.1 + PKCE (`S256`), RFC 9728 metadata, PIN verification, HMAC-SHA256 token signing & verification, static token support. |
| `server/mcp-handler.js` | Streamable HTTP MCP protocol engine (`initialize`, `ping`, `tools/list`, `tools/call`, `prompts/list`, `prompts/get`, SSE `GET`, session `DELETE`). |
| `server/mcp-tools.js` | 4 MCP Tools (`grab_conversation`, `continue_conversation`, `list_grabbed_conversations`, `drop_conversation`) & 2 Slash Prompts (`/grab`, `/continue`). |
| `shared/handoff-core.js` | Core brain! Slot name clean panradhu, roles normalize panradhu, `maxTurns` slice panradhu, strict isolation continuation prompt build panradhu. |
| `server/store.js` | Dual persistence: `SlotStore` (local JSON) & `RedisSlotStore` (Upstash/Vercel KV) with 24h TTL & `lastSlot` tracking. |
| `tests/` | 10 automated tests covering OAuth PKCE, cross-instance stateless codes, full MCP lifecycle, handoff isolation, JSON & Redis stores. |

---

## 6. Quick Cheat Sheet — Daily Use Commands

| Enna Pannanum? | AI Chat-la Enna Sollanum? |
| :--- | :--- |
| Current chat-a grab panna | `"switchconvo grab this"` |
| Oru peru vechu grab panna | `"switchconvo grab this as auth-bug"` |
| Last grabbed chat-a continue panna | `"switchconvo continue"` |
| Specific slot-a continue panna | `"switchconvo continue auth-bug"` |
| Enna enna saved-a irukku nu paaka | `"switchconvo list slots"` |
| Oru slot-a delete panna | `"switchconvo drop auth-bug"` |
| Ella slots-ayum clear panna | `"switchconvo drop all"` |

---

## 7. Quick-a Run / Deploy Panna

Local-la test panna:
```powershell
$env:SWITCHCONVO_PIN="1234"
$env:SWITCHCONVO_AUTH_SECRET="oru-long-random-secret-string-inga-podu"
npm start
```

Tests run panna:
```powershell
npm test
```

Full step-by-step Vercel / Docker / Cloudflare Tunnel setup-ku [INSTALLATION.md](./INSTALLATION.md) paaru, deep technical reference-ku [DOCUMENTATION.md](./DOCUMENTATION.md) paaru. Happy switching! 🚀

# SwitchConvo — Client Questions & Strong Answers Playbook (Tanglish Guide)

Hey machi! 👋
Client meeting-la illa pitch-la customers kekkura **tough questions & objections**-ku eppadi strong-a, confident-a answer panradhu nu indha document-la full-a ready panni vachirukkom.

Ovvoru question-kum rendu part irukkum:
1. **Unakku puriyara maari Tanglish Explanation** (core logic & why SwitchConvo wins).
2. **Client-ku direct-a solla / send panna Ready English Reply** (professional, crisp, business-friendly).

---

## Q1. "Why do we need MCP? Idha MCP illaama panna mudiyadha?"

### 🧠 Tanglish-la Real Logic
Technically panna mudiyum machi — aana adhu **USB-C varradhuku munnadi ovvoru phone-kum vera charger vachirundha maari** irukkum.
* MCP illaama Claude, Gemini, ChatGPT, Cursor, Antigravity ellathulayum work aaganum na, nee **5 different hacks** build panni maintain pannanum (Chrome extension, OpenAI Custom GPT Action, VS Code plugin, CLI script, custom API).
* **MCP (Model Context Protocol)** ippo industry standard — Anthropic (Claude), Google (Gemini / Antigravity), OpenAI (ChatGPT), Cursor, VS Code ellame native-a support panraanga.
* Oru **Remote MCP Server** (`https://switchconvo.cloud.run/mcp`) build panna, **Web, Desktop, iOS, Android, IDE** ellathulayum automatic-a work aagum.
* Plus MCP-la **OAuth 2.1 + PKCE** built-in-a irukku — API keys-a prompt-la paste panra insecure vela thevai illa.

### 💬 Client-ku Ready Reply
> *"Technically, yes — we could build workarounds without MCP, just like connecting devices before USB-C. The problem is you'd end up maintaining fragile platform-specific hacks (extensions, scripts, wrappers) that break on UI updates and don't work on mobile or inside IDEs.*
>
> *MCP is the open standard natively supported by Anthropic (Claude), Google (Gemini), OpenAI (ChatGPT), and major IDEs like Cursor. Building one Remote MCP server gives us native Web, Desktop, Mobile, and IDE support, built-in OAuth 2.1 security, and zero vendor lock-in."*

---

## Q2. "Naan AI kitta 'summarize this conversation' nu sollittu vera AI-la paste pannidalam la? Why your MCP?"

### 🧠 Tanglish-la Real Logic
Idhu dhaan most common client question. Casual-a 5 message chat ("write an email") panna summarize + copy-paste podhum. **Aana real engineering / coding / deep research work-la idhu totally fail aagum:**
1. **Summary is lossy ("Photocopy of a photocopy"):** 30-turn debugging chat-a summarize panna sonna, AI exact code, variable names, error stack trace, file paths ellathayum vittudum. Nee already try panni fail aana approach-a marandhudum — adutha AI thirumba **adhe broken fix-a** suggest pannum!
2. **SwitchConvo = Zero-Loss Structured Transfer:** Verum summary illa — recent verbatim turns + verbatim code artifacts + key architectural decisions + open questions + actual **git diff/patch (Mode B)** ellam clean-a pogum.
3. **Secret Leakage Risk:** Copy-paste pannumbodhu developers theriyaama API keys, JWTs, `.env` values-a vera AI-la paste panniduvaanga. SwitchConvo-la **Secret Redaction Firewall** automatic-a ellathayum scrub pannidum.
4. **Mobile → IDE Impossible with Copy-Paste:** Phone-la Claude chat pannittu, office desk-la Cursor/Antigravity-la continue pannanum na copy-paste torture. SwitchConvo-la `"switchconvo grab"` → `"switchconvo continue"` — 2 seconds-la mudiyum.

### 💬 Client-ku Ready Reply
> *"For a short 5-message casual chat, summarize + copy-paste works fine. Where it breaks down is real multi-step engineering and team work:*
> 1. ***Summaries lose precision:** They drop exact code blocks, stack traces, and approaches you already ruled out — so the next AI repeats old mistakes.*
> 2. ***Security:** Copy-pasting across AIs accidentally leaks API keys, tokens, and `.env` data. SwitchConvo runs an automatic Secret Redaction Firewall before anything moves.*
> 3. ***Cross-device speed:** Moving context from Claude/Gemini mobile into an IDE like Cursor takes one command (`grab` → `continue`) instead of juggling walls of text across apps.*
> 4. ***Code diffs included:** SwitchConvo can carry uncommitted workspace git patches alongside the chat, which a text summary cannot do."*

---

## Q3. "Idhuku oru Chrome / Browser Extension potta podhume? Why Remote MCP Server?"

### 🧠 Tanglish-la Real Logic
Browser extension-la 3 periya problem irukku:
1. **Mobile-la work aagaadhu:** iOS / Android Claude, Gemini, ChatGPT apps-la Chrome extension poda mudiyaadhu.
2. **IDEs-la work aagaadhu:** Cursor, Claude Code, Antigravity, OpenCode-la browser extension work aagaadhu.
3. **Adikkadi break aagum:** Claude illa ChatGPT avanga website UI / HTML DOM-a update panna udane extension crash aagidum. High maintenance cost!

Remote MCP server official protocol use panradhaala UI maathinaalum **eppovume break aagaadhu**, plus Web + Desktop + Mobile + IDE ellathulayum work aagum.

### 💬 Client-ku Ready Reply
> *"Browser extensions only work on desktop web browsers — they don't work on iOS/Android AI apps or inside IDEs like Cursor and Claude Code. Worse, extensions scrape the web UI and break every time Claude, Gemini, or ChatGPT updates their frontend. A Remote MCP server uses the official protocol supported across Web, Desktop, Mobile, and IDEs with zero UI-scraping maintenance."*

---

## Q4. "Multiple AI use panna oru single wrapper app (Poe / OpenRouter / Custom UI) use pannalam la?"

### 🧠 Tanglish-la Real Logic
* Users already **Claude Pro, ChatGPT Plus, Gemini Advanced, Cursor** subscriptions pay pannittu official apps-la comfortable-a irukkaanga.
* Third-party wrapper app use panna sonna:
  1. Official app features (Claude Artifacts, Gemini Workspace integration, ChatGPT Voice, Cursor inline editing) ellam miss aagum.
  2. Extra **API token billing** thaniya pay pannanum.
* **SwitchConvo** users-a official apps-la irundhe work panna vidum — extra API bill illa, zero habit change.

### 💬 Client-ku Ready Reply
> *"Wrapper apps force users to abandon the official Claude, Gemini, ChatGPT, and Cursor apps they already pay for — losing native features and adding separate API token costs. SwitchConvo lets teams stay inside the official AI apps and IDEs they already love, while moving context cleanly between them."*

---

## Q5. "Security & Privacy — Enga company chat & code unga server-la save aaguma? Safe-a?"

### 🧠 Tanglish-la Real Logic
Enterprise clients indha question kandippa keppaanga. Namma architecture romba strong-a irukku — proud-a sollu:
1. **Secret Redaction Firewall (Default ON):** API keys (`sk-ant-...`, `sk-...`, AWS keys, GitHub tokens, JWTs, Bearer tokens, PEM keys) & sensitive files (`.env`, `*.pem`, `*.key`) server save panradhuku **munnadiye automatic-a scrub** aagidum.
2. **AES-256-GCM Encryption at Rest:** Ovvoru user-kum per-user derived key (`HKDF-SHA256`) vachu encrypt panni dhaan Redis-la store aagum. Plaintext-la edhuvume store aagaadhu.
3. **Strict Per-User Vault Isolation:** Google/GitHub verified email base panni `acct_<sha256>` isolated vault. Oru user data inoru user-ku eppovume access aagaadhu.
4. **Auto-Expiring TTL & One-Time Consume:** Default 24 hours (minimum 5 minutes set pannalam) automatic-a expire aagi delete aagidum. `consume: true` set panna read panna udane delete aagidum.
5. **Self-Hostable:** Enterprise client venum na Docker / Cloud Run-la **avanga own cloud-laye** 5 minutes-la deploy pannikkalam — zero external dependencies!

### 💬 Client-ku Ready Reply
> *"Security is built into every layer:*
> * ***Automatic Secret Firewall:** API keys, JWTs, Bearer tokens, and `.env`/`.pem`/`.key` files are automatically redacted before storage.*
> * ***AES-256-GCM Encryption:** All payloads are compressed and encrypted at rest using per-user HKDF-SHA256 derived keys, isolated per verified account.*
> * ***Ephemeral by Design:** Slots auto-expire (configurable from 5 minutes to 7 days) and support burn-after-read (`consume: true`).*
> * ***Self-Hostable:** Because it's a zero-dependency Node/Docker service, enterprise clients can also deploy it inside their own VPC / Google Cloud Run in minutes."*

---

## Q6. "Already Memory MCP / RAG tools (Mem0, etc.) irukke — SwitchConvo adhukkum enna difference?"

### 🧠 Tanglish-la Real Logic
* **Global Memory / RAG MCPs** unga ellam pazhaya chats, preferences, unrelated project facts ellathayum oru common database-la pottu mix pannum. Adhu **"Memory Bleed"** create pannum — neenga Project A debug pannumbodhu Project B details vanthu AI-a confuse pannum.
* **SwitchConvo** strictly **Conversation-Only Handoff**: nee grab panna **andha oru exact conversation** + verbatim code artifacts + workspace git diff mattum dhaan pogum. Zero noise, zero unrelated memory pollution.

### 💬 Client-ku Ready Reply
> *"Global memory tools store long-term user facts across all chats, which often causes 'memory bleed' where unrelated past projects pollute a focused debugging session. SwitchConvo is strictly conversation-scoped: it transfers only the exact active conversation, verbatim code artifacts, decisions, and optional git patch with strict isolation directives — nothing else."*

---

## Q7. "Teammate-ku share panna Slack / Teams-la copy-paste panni anuppalam la?"

### 🧠 Tanglish-la Real Logic
* Slack / Teams-la long AI chat paste panna:
  * Message truncate aagidum, code formatting break aagum.
  * Chat history-la **forever** stay aagum (secrets leak aana delete panna kashtam).
  * Uncommitted local **git diff / patch** anuppa mudiyaadhu.
* **SwitchConvo (`share_conversation`)** oru encrypted, expiring, **burn-after-read share code (`sc_...`)** create pannum — teammate avanga AI/IDE-la `"switchconvo continue share:sc_..."` nu sonna udane full context + exact git patch clean-a load aagidum, and use panna apram auto-burn aagidum!
* **Even better — Zero-Grab Team Auto-Sync:** Team-la manual-a `grab` & `share` kooda panna vendam! Shared Team Vault (`create_team` / `join_team`) + File-Save Auto-Sync (`npm run sync -- --team <slug>`) run panna, dev file save pannaale latest git diff encrypted team vault-la auto-sync aagum — teammate eppo venumnaalum `"switchconvo continue team:<slug>"` solli direct-a continue pannalam! *(Full guide: [TEAM_AUTOSYNC_TANGLISH.md](./TEAM_AUTOSYNC_TANGLISH.md))*

### 💬 Client-ku Ready Reply
> *"Dumping AI chats into Slack truncates long code, leaves sensitive context sitting in chat logs permanently, and doesn't carry uncommitted code diffs. SwitchConvo generates an encrypted, expiring, burn-after-read share code (`sc_...`) that hands both the structured AI context and the exact git patch directly into a teammate's AI or IDE — then disappears."*

---

## Q8. "Setup kashtama irukkuma? Non-technical team members use panna mudiyuma?"

### 🧠 Tanglish-la Real Logic
Zero coding required!
1. Claude / Gemini settings-la Connectors-la `https://switchconvo.cloud.run/mcp` paste pannanum.
2. Google illa GitHub-la oru thadava sign-in pannanum (30-day SSO session — adutha AI connect pannumbodhu **0-click automatic login**).
3. Apram normal English-la pesura maari: **`"switchconvo grab"`** → **`"switchconvo continue"`**. Avlo dhaan!

### 💬 Client-ku Ready Reply
> *"Setup takes under 60 seconds with zero code: paste the MCP URL into Claude or Gemini's connector settings, sign in once with Google or GitHub SSO (which auto-approves subsequent AI apps in 0 clicks), and just type `switchconvo grab` and `switchconvo continue` in plain English."*

---

## Q9. Quick Comparison Table (Client-ku Screen Share / Slide-la Kaatta)

| Method | Official AI Apps? | Mobile (iOS/Android)? | IDEs (Cursor / Antigravity)? | Secret Redaction & Encryption? | Code Diffs & Team Share? |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Summarize + Copy-Paste** | Yes | Painful | Painful | None (leaks secrets) | No |
| **Browser Extension** | Web only (fragile) | **No** | **No** | Minimal | No |
| **Custom Wrapper App** | **No** (extra API cost) | Custom build | **No** | Custom | Limited |
| **SwitchConvo (Remote MCP)** | **Yes (Native)** | **Yes (Native)** | **Yes (Native)** | **Auto Firewall + AES-256-GCM** | **Yes (Git Patch + Burn-After-Read)** |

---

## 💡 Golden Mindset Tip (Client Pitch-ku Munnadi Padichikko Machi!)

1. **Ellarum unga customer illa:** Oru client verum *"email ezhudhu, birthday wish sollu"* maari 3-prompt casual chat mattum panraanga na, avangaluku copy-paste podhum. Adha nenachu sad aagaadha!
2. **Real target audience yaaru?**
   * **Developers & Engineers** — Claude + Gemini + ChatGPT + Cursor / Antigravity daily switch panravanga (rate limits, model strengths, mobile-to-IDE workflow).
   * **Engineering Teams & Startups** — AI debugging sessions + git diffs-a teammates-ku securely handoff panna vendiyavanga.
   * **Security-conscious Companies** — employees copy-paste panni API keys / internal code leak panradha stop panna vendiyavanga.
3. **Best 1-Line Closer:**
   > *"Summarize + copy-paste is for casual chats. SwitchConvo is for teams who treat AI as part of their daily production workflow and can't afford lost code context, mobile-to-IDE friction, or leaked secrets."*

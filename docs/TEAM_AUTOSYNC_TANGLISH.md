# SwitchConvo — Team Vault & File-Save Auto-Sync (Complete Tanglish Guide)

Hey nanba! 👋
Normal-a SwitchConvo-la teammate-ku work handoff panna 2 step pannanum:
1. First dev **`"switchconvo grab"`** + **`"switchconvo share"`** panni `sc_...` code anuppanum.
2. Second dev **`"switchconvo continue share:sc_..."`** solli resume pannanum.

Aana ippo pudhusa **Shared Team Vault + File-Save Auto-Sync** add pannirukkom!
Idhoda magic enna na:
* **Manual `grab` thevai illa!** Nee IDE-la oru file save (`Ctrl+S`) pannumbodhe, background watcher automatic-a unga git branch, touched files, uncommitted diff ellathayum **Shared Team Vault**-la sync pannidum.
* **Manual `share` code thevai illa!** Unga teammate eppo venumnaalum avanga AI / IDE-la **`"switchconvo continue team:<slug>"`** nu sonna udane unga latest saved work-a continue pannalam!

---

## 1. End-to-End Flow — Eppadi Work Aagudhu?

```mermaid
sequenceDiagram
    participant DevA as Teammate A (IDE / Laptop)
    participant W as switchconvo-sync.js (Watcher)
    participant S as SwitchConvo Server (/api/sync)
    participant V as Encrypted Team Vault (team:tm_...)
    participant DevB as Teammate B (Claude / Cursor / Antigravity)

    DevA->>W: Ctrl+S (File Save, e.g. src/payments.js)
    Note over W: Ignores .git, node_modules, .env, keys<br/>Debounces 1.5s + runs git diff HEAD
    W->>W: Computes local SHA-256 content_hash<br/>(Unchanged? Skip network call!)
    W->>S: POST /api/sync (Bearer token + team + diff + touched_files)
    S->>S: Verify Team Membership + Secret Redaction Firewall
    S->>V: Encrypt (HKDF-SHA256 + AES-256-GCM) & Save into team slot
    S-->>W: 200 OK (v2 synced, continue_command)

    DevB->>S: "switchconvo list team:backend"
    S-->>DevB: Shows all auto-synced slots + who last saved
    DevB->>S: "switchconvo continue team:backend/billing-api-feat-auth"
    S->>V: Verify Dev B is a member & decrypt team slot
    S-->>DevB: Full workspace diff + branch + Safe Resume Protocol!
```

---

## 2. Step-by-Step Setup — Eppadi Use Panradhu?

### Step 1: Oru Shared Team Vault Create Pannu (Once Only)
Unga AI / IDE chat-la (Claude, Cursor, Antigravity, Gemini) ipdi sollu:
> **`Create a SwitchConvo team named "Backend Team" with slug "backend"`**

AI automatic-a `create_team` tool call panni unakku oru **Invite Code** tharum:
```text
Created shared team vault "Backend Team" (slug: "backend").
Invite Code: sct_a1b2c3d4e5f6...
```
*(API vazhiya panna venum na `POST /api/teams` with `{"name":"Backend Team","slug":"backend"}`)*

---

### Step 2: Teammate Team-la Join Pannanum (Once Only)
Indha `sct_...` invite code-a unga teammate-ku anuppu. Avanga AI / IDE-la solluvaanga:
> **`Join SwitchConvo team with invite code sct_a1b2c3d4e5f6...`**

AI `join_team` call pannidum → Avanga ippo `backend` team member aayitaanga!
* **Security Note:** Team member illaadhavanga (`Charlie` maari outsider) `team:backend` access panna try panna **403 Access Denied** varum.

---

### Step 3: Access Token Edu (Watcher-ku)
File-save watcher background-la `/api/sync` call panna unga SwitchConvo Bearer token venum.
Local-la illa Cloud Run-la PIN irundha, oru 90-day Personal Access Token mint pannikkalam:

**PowerShell:**
```powershell
Invoke-RestMethod -Method Post -Uri "https://switchconvo.cloud.run/oauth/personal-token" `
  -ContentType "application/json" `
  -Body '{"pin":"YOUR_PIN","workspace":"default"}'
```

**macOS / Linux (curl):**
```bash
curl -X POST https://switchconvo.cloud.run/oauth/personal-token \
  -H "Content-Type: application/json" \
  -d '{"pin":"YOUR_PIN","workspace":"default"}'
```

---

### Step 4: Project-la File-Save Auto-Sync Watcher Start Pannu
Unga project folder-la terminal open panni indha oru command run pannu (Zero external dependencies — pure Node.js 18+):

```bash
npm run sync -- --url https://switchconvo.cloud.run --token YOUR_TOKEN --team backend
```

Illa direct-a `node` use panni run pannalam:
```bash
node scripts/switchconvo-sync.js --url https://switchconvo.cloud.run --token YOUR_TOKEN --team backend
```

Env vars set pannitta innum short-a run pannalam:
```powershell
$env:SWITCHCONVO_URL="https://switchconvo.cloud.run"
$env:SWITCHCONVO_TOKEN="YOUR_TOKEN"
$env:SWITCHCONVO_TEAM="backend"
npm run sync
```

**Optional Flags:**
| Flag | Env Var | Default | Enna Pannum? |
| :--- | :--- | :--- | :--- |
| `--url` | `SWITCHCONVO_URL` | `http://localhost:3847` | SwitchConvo server URL |
| `--token` | `SWITCHCONVO_TOKEN` | *(required)* | Bearer / Personal Access Token |
| `--team` | `SWITCHCONVO_TEAM` | *(personal vault)* | Target shared team slug (e.g. `backend`) |
| `--slot` | `SWITCHCONVO_SLOT` | `<repo>-<branch>` | Custom slot name (auto-named by repo + branch if omitted) |
| `--dir` | *(cwd)* | Current folder | Project directory to watch |
| `--debounce` | `SWITCHCONVO_DEBOUNCE_MS` | `1500` | Wait time (ms) after last save before syncing |
| `--once` | — | `false` | One-shot sync panni exit aagum (VS Code Run-on-Save / Git hooks-ku best!) |

Ippo nee edhaavadhu code file edit panni **`Ctrl+S`** panna, terminal-la ipdi varum:
```text
[switchconvo-sync] Synced v2 [src/payments.js] -> team:backend/billing-api-feat-auth | continue: "switchconvo continue team:backend/billing-api-feat-auth"
```

---

### Step 5: Teammate Direct-a Continue Pannalam (Zero `grab`, Zero `share`!)
Ippo unga teammate avanga **Claude, Gemini, Cursor, Antigravity, or OpenCode**-la:

1. Team-la yaar enna work panraanga nu paakka:
   > **`"switchconvo list team:backend"`**
2. Direct-a latest synced work continue panna:
   > **`"switchconvo continue team:backend"`**
3. Specific branch/slot continue panna:
   > **`"switchconvo continue team:backend/billing-api-feat-auth"`**

Teammate-ku udane kidaikkum:
* Exact **git repo, branch, base commit**
* **Touched files** + **Last Synced By** (yaar last-a save pannaanga)
* **Inline unified diff** (<=32 KB-na direct prompt-la) illa **Mode B Encrypted Team Patch** (>32 KB-na `/api/teams/backend/patches/:patchId` download link)
* **Safe Resume Protocol** (local changes overwrite aagaama safe-a `git apply --check` panni resume pannum)
* Plus andha slot-la already chat context / decisions / artifacts irundha adhu **append** aagi preserve aagum!

---

## 3. Security & Performance — Safe-a Irukkuma?

1. **Zero Secret Leakage (Double Protection):**
   * Watcher side-laye `.env`, `.env.*`, `*.pem`, `*.key`, `node_modules`, `.git`, binary files ellam ignore aagidum.
   * Server side-layum **Secret Redaction Firewall** automatic-a API keys (`sk-ant-...`, `sk_live_...`, AWS keys, GitHub tokens, JWTs, Bearer tokens) scrub pannidum & `.env` diff hunks-a strip pannidum.
2. **Per-Team AES-256-GCM Encryption:**
   * Team vault slots ellam `team:<teamId>` derived `HKDF-SHA256` key vachu AES-256-GCM encrypt panni dhaan Redis-la store aagum.
3. **Strict Membership Isolation:**
   * Team-la join panna members mattum dhaan team slots & team patches read/write panna mudiyum. Outsiders-ku `403 Forbidden`.
4. **No Spam / Zero Wasted Writes:**
   * Rapid-a 10 thadava `Ctrl+S` pannaalum **1.5s debounce** combine pannidum.
   * Diff maaraama summaa save panna **SHA-256 `content_hash`** check panni skip pannidum (`unchanged: true`).
5. **Large Diff Auto-Offload (Mode B):**
   * Diff 32 KB-ku mela pona, automatic-a encrypted team patch-a store panni `patch_id` attach pannidum — LLM token window bloat aagaadhu!

---

## 4. Quick Command & API Cheat Sheet

| Action | AI / MCP Command | HTTP API |
| :--- | :--- | :--- |
| Create team | `create_team` (`name`, `slug`) | `POST /api/teams` |
| Join team | `join_team` (`invite_code`) | `POST /api/teams/join` |
| List my teams | `list_teams` | `GET /api/teams` |
| Auto-sync on save | `npm run sync -- --team <slug> --token <tok>` | `POST /api/sync` |
| List team work | `"switchconvo list team:<slug>"` | `GET /api/teams/:team/slots` |
| Continue team work | `"switchconvo continue team:<slug>"` | `continue_conversation` (`slot: "team:<slug>"`) |
| Download large team patch | Safe Resume Protocol (auto) | `GET /api/teams/:team/patches/:patchId` |

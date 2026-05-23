<div align="center">

# 🤖 AI Scheduler Demo

**A local-first PWA + AI relay server — personal learning project**

[![Node.js](https://img.shields.io/badge/Node.js-v18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Claude API](https://img.shields.io/badge/Anthropic-Claude_API-D97706?logo=anthropic&logoColor=white)](https://console.anthropic.com)
[![SQLite](https://img.shields.io/badge/SQLite-local--first-003B57?logo=sqlite&logoColor=white)](https://sqlite.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-brightgreen.svg)](LICENSE)

> ⚠️ **Personal learning project.** Not intended for production use.

[Overview](#overview) · [Demo](#demo) · [Architecture](#architecture) · [Getting Started](#getting-started) · [API](#api-reference)

</div>

---

## Overview / 概要

A progressive web application that demonstrates how to build an **AI-assisted task scheduler** with a privacy-first architecture:

- 📱 **Installable PWA** — works on iOS, Android, and desktop browsers
- 🔒 **Local relay pattern** — API keys never touch the browser; PII is stripped before any AI call
- 🗄️ **Local-first storage** — all data stays in SQLite on your own machine
- ⚡ **Real-time AI streaming** — responses stream token-by-token via SSE
- 📤 **CSV export** — UTF-8 BOM output that opens cleanly in Excel

---

## Demo / デモ画面

| Screen | Description |
|--------|-------------|
| 🔐 PIN Login | 4-digit PIN entry with JWT session |
| 📋 User Dashboard | Filterable user list with status badges |
| 💬 AI Chat | Streaming chat with per-user context injection |
| ✅ Task Tracker | Daily checklist with persistent state |
| 📊 Record Entry | Log numeric values + free-text memo |
| 📥 CSV Export | Full or per-user record download |

> Screenshots placeholder — run `npm run dev` and capture at `localhost:3000`

---

## Architecture / アーキテクチャ

```mermaid
graph LR
    A[📱 PWA<br/>frontend/index.html] -->|HTTP + SSE<br/>LAN only| B[🖥️ Relay Server<br/>Express + TypeScript]
    B -->|Anonymized context only<br/>HTTPS| C[☁️ Anthropic<br/>Claude API]
    B <-->|Read / Write| D[(🗄️ SQLite<br/>local file)]

    style A fill:#1e3a5f,color:#e2e8f0,stroke:#3b82f6
    style B fill:#1e3a5f,color:#e2e8f0,stroke:#00c9a7
    style C fill:#1e3a5f,color:#e2e8f0,stroke:#d97706
    style D fill:#1e3a5f,color:#e2e8f0,stroke:#64748b
```

### Key Design Decisions / 主要な設計判断

| Concern | Decision | Why |
|---------|----------|-----|
| **API key safety** | Key lives on server only | Browser is untrusted; prevents key leakage |
| **PII protection** | Separate `user_id_map` table | PII never selected in AI context queries |
| **Storage** | SQLite on local machine | Zero infra, portable, sufficient for demo scale |
| **Streaming** | SSE (Server-Sent Events) | Native browser support, no WebSocket overhead |
| **Auth** | PIN → JWT (8h expiry) | Minimal friction for demo; swap for OAuth in prod |

---

## Getting Started / はじめ方

### Prerequisites / 前提条件

```
Node.js v18+
An Anthropic API key  →  https://console.anthropic.com
```

### Setup / セットアップ手順

```bash
# 1. Clone
git clone https://github.com/your-username/ai-scheduler-demo.git
cd ai-scheduler-demo

# 2. Install backend dependencies
cd backend && npm install

# 3. Configure environment
cp ../.env.example .env
# → Edit .env and paste your ANTHROPIC_API_KEY

# 4. Start (serves frontend automatically)
npm run dev
```

Open **http://localhost:3000** — default PIN: `1234`

> **Access from phone/tablet:** find your machine's IP with `ipconfig getifaddr en1` (macOS Wi-Fi)
> then open `http://192.168.x.x:3000` on the same network.

---

## Project Structure / プロジェクト構造

```
ai-scheduler-demo/
├── 📄 README.md
├── 🔒 .env.example          ← template only — never commit .env
├── 🚫 .gitignore
│
├── 📁 frontend/
│   └── index.html           ← single-file PWA (HTML + CSS + JS)
│
├── 📁 backend/
│   ├── package.json
│   └── src/
│       ├── index.ts          ← Express server entry point
│       ├── routes/
│       │   ├── chat.ts       ← Claude relay (PII filter + SSE stream)
│       │   ├── users.ts      ← user CRUD
│       │   ├── records.ts    ← activity records
│       │   ├── tasks.ts      ← task completion logs
│       │   └── export.ts     ← CSV export
│       ├── db/index.ts       ← SQLite init + seed
│       ├── middleware/
│       │   └── authMiddleware.ts
│       └── utils/
│           ├── claudeClient.ts
│           └── csv.ts
│
├── 📁 docs/
│   └── architecture.md
├── 📁 examples/
│   └── sample-queries.md
└── 📁 screenshots/
```

---

## API Reference / APIリファレンス

All `/api/*` routes require `Authorization: Bearer <token>`.

### Auth / 認証

```http
POST /api/auth/login
{ "pin": "1234" }
→ { "token": "eyJ..." }
```

### Users / ユーザー

```http
GET    /api/users              → list all users
POST   /api/users              → create user
GET    /api/users/:id          → get user by ID
```

### Records & Tasks / 記録とタスク

```http
GET    /api/users/:id/records  → list records (last 30)
POST   /api/users/:id/records  → add record { value_a, value_b, value_c, value_d, memo }
GET    /api/users/:id/tasks    → task logs for date (default: today)
POST   /api/users/:id/tasks    → log completed task { task_id, task_name }
```

### AI Chat (SSE) / AIチャット

```http
POST   /api/chat
{ "system": "...", "messages": [...], "userId": "USR-001" }
→  text/event-stream
   data: {"delta": "Hello"}
   data: {"done": true}
```

### Export / エクスポート

```http
GET    /api/export/records     → all records as UTF-8 BOM CSV
GET    /api/users/:id/records/export  → per-user CSV
```

### Health / ヘルスチェック

```http
GET    /api/health
→ { "status": "ok", "timestamp": "..." }
```

---

## Data Model / データモデル

```
users                          user_id_map
┌──────────────────────────┐   ┌────────────────────────────┐
│ id          TEXT (PK)    │◄──│ pseudo_id  TEXT (FK)       │
│ age         INTEGER      │   │ display_name  TEXT  ← PII  │
│ gender      TEXT         │   │ date_of_birth TEXT  ← PII  │
│ category    TEXT         │   │ workspace_id  TEXT         │
│ status      TEXT         │   │ joined_date   TEXT         │
│ progress    TEXT         │   └────────────────────────────┘
└──────────────────────────┘
        │                             records
        │                   ┌──────────────────────────────┐
        └──────────────────►│ user_id    TEXT (FK)         │
                            │ recorded_at TEXT             │
                            │ value_a/b/c/d  REAL/INTEGER  │
                            │ memo       TEXT              │
                            └──────────────────────────────┘
```

> `user_id_map` (PII) is **never included** in AI API queries — only `users` table fields are forwarded to Claude.

---

## Notes & Limitations / 注意事項と制限

- **Auth**: PIN + JWT is a demo stub — replace with OAuth/LDAP for any real use
- **Anonymization**: field-exclusion only; no NER/regex PII scrubbing on free-text messages
- **Scale**: SQLite + single process; fine for 1–10 concurrent users on LAN
- **HTTPS**: HTTP only; add a reverse proxy (nginx + certbot) for any external-facing deploy
- **AI model**: defaults to `claude-haiku-4-5-20251001`; set `CLAUDE_MODEL` in `.env` to override

---

<div align="center">

Built as a personal learning project exploring PWA + AI relay architecture.

</div>

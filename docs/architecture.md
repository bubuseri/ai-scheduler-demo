# Architecture — AI Scheduler Demo

## Overview / 概要

This project is a single-machine PWA + local relay server demo. The goal is to explore how to build an AI-assisted productivity tool where **user data stays local** while still leveraging a powerful external language model.

---

## 1. PWA Architecture / PWAアーキテクチャ

The frontend (`frontend/index.html`) is a **single-file Progressive Web App**:

- **Installable**: standard `<meta name="theme-color">` and manifest configuration allows adding to home screen on iOS/Android
- **Offline-capable**: core UI renders without network; AI chat gracefully degrades when offline
- **Single file**: all HTML, CSS, and JS bundled in one file for simplicity — no build step required
- **Responsive**: designed for tablet-first use, works on mobile and desktop

The PWA communicates exclusively with the local relay server over HTTP/SSE. It never directly calls external APIs.

---

## 2. Local Relay Server Concept / ローカルリレーサーバーの仕組み

```
[PWA Frontend]
     │
     │  HTTP/SSE on LAN (e.g. 192.168.x.x:3000)
     ▼
[Relay Server — Express/Node.js]
     │
     │  HTTPS to api.anthropic.com (external)
     ▼
[Anthropic Claude API]
```

**Why a relay server instead of direct API calls from the browser?**

1. **API key security**: The Anthropic API key lives only on the server. It is never exposed to the browser or transmitted to clients.

2. **Data filtering**: Before any message is sent to Claude, the server strips PII (personally identifiable information). The browser sends the full context; the server decides what is safe to forward.

3. **Local-first storage**: All user data is stored in SQLite on the same machine. Nothing is sent to a cloud database.

4. **LAN operation**: In a local deployment scenario, the server and all clients (tablets, phones) are on the same Wi-Fi network. The internet connection is only needed for AI calls.

---

## 3. Data Filtering / Anonymization（データフィルタリング・匿名化）

The relay server implements a two-step process before calling Claude:

### Step 1: Fetch anonymized context / 匿名化コンテキストの取得
```typescript
// Only non-PII fields are retrieved from DB for AI context
SELECT u.id AS anonymizedId, u.age, u.gender, u.category, u.progress
FROM users u WHERE u.id = ?
// Note: display_name, date_of_birth are NOT selected here
```

### Step 2: Anonymization check / 匿名化チェック
```typescript
function checkAnonymization(data): boolean {
  const forbidden = ['name', 'displayName', 'email', 'birthdate', 'phone'];
  return forbidden.every(k => !(k in data));
}
```

The PII data (display names, birthdates, workspace IDs) lives in a separate `user_id_map` table and is **never included in AI API calls**.

---

## 4. Database Design (Local-First) / データベース設計（ローカルファースト）

SQLite was chosen because:
- Zero configuration — just a file on disk
- No separate database server process
- Sufficient for single-machine, low-concurrent-user scenarios

### Table separation for privacy / プライバシーのためのテーブル分離

```sql
-- Public (anonymized) user data
CREATE TABLE users (
  id TEXT PRIMARY KEY,  -- USR-001 format pseudo-ID
  age INTEGER, gender TEXT, category TEXT, status TEXT, progress TEXT
);

-- PII stored separately — never sent to external APIs
CREATE TABLE user_id_map (
  pseudo_id TEXT REFERENCES users(id),
  display_name TEXT,    -- real name
  date_of_birth TEXT,   -- never goes to Claude
  workspace_id TEXT,
  joined_date TEXT
);
```

---

## 5. SSE Streaming for AI Responses / AIレスポンスのSSEストリーミング

The chat endpoint uses **Server-Sent Events (SSE)** to stream Claude's responses token-by-token:

```typescript
// Server: stream Claude response to client
stream.on('text', (text: string) => {
  res.write(`data: ${JSON.stringify({ delta: text })}\n\n`);
});

// Client: parse incoming chunks
const reader = response.body.getReader();
while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  const text = new TextDecoder().decode(value);
  // parse delta and append to UI
}
```

This gives a real-time "typing" effect without waiting for the full response.

---

## 6. Authentication (Demo Stub) / 認証（デモスタブ）

The demo uses PIN-based JWT authentication — **not suitable for production**.

- User enters 4-digit PIN
- Server issues a short-lived JWT (`expiresIn: 8h`)
- All `/api/*` routes verify the JWT via middleware

For a real deployment, replace with:
- OAuth 2.0 / OIDC
- LDAP/Active Directory integration
- Passkey / WebAuthn

---

## 7. CSV Export / CSVエクスポート

Records can be exported as CSV files with **UTF-8 BOM** (`﻿`) prepended, which ensures Excel on Windows opens the file with correct encoding without manual import steps.

---

## Trade-offs & Known Limitations / トレードオフと既知の制限

| Concern | Current approach | Production alternative |
|---------|-----------------|----------------------|
| Auth | PIN + JWT stub | OAuth / LDAP |
| DB | SQLite file | PostgreSQL |
| Scaling | Single machine | Containerized microservices |
| Anonymization | Basic field exclusion | Full NER-based PII redaction |
| HTTPS | HTTP (LAN only) | TLS termination at reverse proxy |

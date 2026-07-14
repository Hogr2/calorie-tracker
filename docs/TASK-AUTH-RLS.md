# TASK: Lock down the database (Auth + RLS)

> **Priority: highest.** Nothing else ships until this is done.
> Read `CLAUDE.md` first.

---

## 1. The problem, precisely

Right now every table has this policy:

```sql
create policy "temp anon full access" on foods
  for all to anon using (true) with check (true);
```

The `anon` role is the role attached to the **publishable key**, and that key is
**shipped inside the browser bundle** (by design — it is not a secret).

So today, anyone who can obtain the key — i.e. anyone who opens the site once,
or anyone who is handed the URL — can call the Supabase REST API **directly**
and read, modify, or delete every row. They never need to load the app.

### Why a login page alone does not fix this

Putting a password in front of the UI stops people from using **your app**. It
does nothing to stop people from talking to **your database**, because the
database does not know or care whether a request came from your app.

Two separate layers are required:

| Layer | Protects | Mechanism |
|---|---|---|
| **Data** | the database | RLS denies the `anon` role entirely |
| **App** | the UI | password → signed session cookie |

---

## 2. The chosen architecture

**All database access moves server-side, behind a secret key. The browser gets
no database access at all.**

This works cleanly because the app **already** does every query through Server
Components and Server Actions. There is no client-side Supabase query to
migrate.

```
Browser  ──(no DB access at all)──X   Supabase
   │
   │  form post / Server Action
   ▼
Next.js server  ──(service_role key, server-only)──►  Supabase
   ▲
   │
 session cookie (httpOnly, signed) decides who gets in
```

### Why a password and not Supabase Auth magic links

The app will be installed as an **iOS home-screen PWA**. A magic link arrives by
email and opens in the **default browser**, not inside the installed PWA — so
the session lands in the wrong place and the PWA stays logged out. This is a
well-known and genuinely annoying failure mode.

A password form submits **inside** the PWA and sets the cookie **in place**. For
a single-user gift app, it is both simpler and better UX.

---

## 3. Implementation steps

### Step 3.1 — Close the database

New migration, e.g. `supabase/migrations/005_lock_down_rls.sql`:

```sql
-- Remove the temporary wide-open policies.
drop policy if exists "temp anon full access" on foods;
drop policy if exists "temp anon full access" on portions;
drop policy if exists "temp anon full access" on entries;

-- RLS stays ENABLED. With RLS enabled and no policies, Postgres denies
-- everything to anon and authenticated. That is exactly what we want:
-- the browser must have zero database access.
--
-- The Next.js server connects with the service_role key, which BYPASSES RLS
-- entirely. All access is therefore mediated by our server code.

alter table foods    enable row level security;
alter table portions enable row level security;
alter table entries  enable row level security;
```

**Verification:** after applying this, opening the app **will break** with empty
data or an error, because the client is still using the publishable key. That
breakage is *expected* and proves the lockdown worked. Step 3.2 fixes it.

### Step 3.2 — Server-only Supabase client

Add the `server-only` package:

```bash
npm install server-only
```

Rewrite `lib/supabase.ts`:

```ts
import "server-only"; // build fails if this is ever imported by a Client Component
import { createClient } from "@supabase/supabase-js";

export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!; // NOT public
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
```

**Rules:**
- `SUPABASE_SERVICE_ROLE_KEY` **must not** have the `NEXT_PUBLIC_` prefix.
- It **must never** be imported into a Client Component, or logged, or echoed.
- This key **bypasses RLS completely**. Treat it like a root password.
- Get it from: Supabase → Project Settings → API Keys → `service_role` / secret.
- Add it to `.env.local`, and later to Vercel's environment variables.

`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` becomes unused and can be removed.

### Step 3.3 — Session cookie

Create `lib/auth.ts`. No external auth library; Node's `crypto` is enough.

Required behaviour:

- **`login(password)`**
  - Compare against `process.env.APP_PASSWORD` using
    `crypto.timingSafeEqual` (**not** `===` — avoid timing leaks).
  - On success, build a payload `{ iat: <unix seconds> }`, JSON-encode it,
    base64url it, and append an HMAC-SHA256 signature computed with
    `process.env.SESSION_SECRET`.
  - Cookie name: `session`.
  - Cookie flags: **`httpOnly: true`**, `sameSite: "lax"`,
    `secure: true` in production, `path: "/"`, `maxAge`: 365 days.
  - `httpOnly` is not optional — without it, any injected script can steal it.

- **`getSession()`** — read the cookie, recompute the HMAC, compare with
  `timingSafeEqual`, reject if the signature fails or `iat` is older than the
  max age. Returns `true`/`false`.

- **`requireAuth()`** — calls `getSession()`; if false, `redirect("/login")`.

- **`logout()`** — deletes the cookie.

`SESSION_SECRET` must be a long random string. Generate with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Step 3.4 — Login page

`app/login/page.tsx` — Arabic, RTL, minimal.

- One password field, one submit button.
- A Server Action calls `login()`, then `redirect("/")`.
- On failure: a neutral message (`كلمة المرور غير صحيحة`). Do **not** reveal
  whether the password was close, and do not log the attempted password.

### Step 3.5 — Protect every route AND every action

**Two layers. Both are required.**

**a) Middleware** (`middleware.ts` at project root) — for redirects/UX:

```ts
// Redirect unauthenticated requests to /login.
// Must NOT match: /login itself, /_next/*, /favicon.ico, static assets,
// and (later) the PWA manifest and service worker.
```

**b) Every Server Action calls `requireAuth()` as its first statement.**

```ts
export async function addEntry(formData: FormData) {
  await requireAuth();          // ← first line, every action, no exceptions
  // ...
}
```

Do this in **all** of: `addEntry`, `deleteEntry`, `addFood`, `updateFood`,
`addPortion`, `deletePortion`.

> **Do not rely on middleware alone.** Middleware is easy to misconfigure with a
> matcher, and a single wrong pattern silently exposes an action. The in-action
> check is the real guarantee; the middleware is only there so users see a login
> page instead of an error.

### Step 3.6 — One gate, not two

Do **not** build a separate "admin password" on top of the login password.

There is exactly **one** password and **one** session. `/admin` sits behind the
same gate as `/`. Both people using this app are trusted; a second tier adds
complexity, and complexity is where security bugs live.

---

## 4. Acceptance criteria

Do not report this task complete until **all** of these pass:

- [ ] `npm run build` passes with no type errors.
- [ ] Visiting `/` while logged out redirects to `/login`.
- [ ] Visiting `/admin` while logged out redirects to `/login`.
- [ ] A wrong password shows a neutral error and sets no cookie.
- [ ] The correct password logs in, and the session survives a browser restart.
- [ ] The `session` cookie is **httpOnly** (verify in DevTools → Application →
      Cookies; the `HttpOnly` column must be checked).
- [ ] `grep -r "SUPABASE_SERVICE_ROLE_KEY" .next/static/` returns **nothing**.
      *(If the key appears in the client bundle, stop everything — it must be
      rotated in Supabase immediately.)*
- [ ] Every Server Action calls `requireAuth()` on its first line.
- [ ] Meals still log correctly, the daily total is still right, and `/admin`
      still edits foods.

---

## 5. Environment variables after this task

```
# .env.local  — never commit, never print
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=...        # secret. bypasses RLS. server-only.
APP_PASSWORD=...                     # secret
SESSION_SECRET=...                   # secret, 32+ random bytes hex
```

All four must also be added to **Vercel → Project → Settings → Environment
Variables** before deploying.

---

## 6. Out of scope

Do not, in this task: change the design, add the daily-goal feature, add PWA
support, or deploy. Security only.

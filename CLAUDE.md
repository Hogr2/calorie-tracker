# CLAUDE.md — calorie-tracker

> Read this file completely before touching any code. Every rule here exists
> because breaking it caused (or would cause) a real bug in this project.

---

## 1. What this project is

A calorie-tracking web app built as a **personal gift for one specific person**.

- **Single user.** No multi-tenancy, no teams, no sharing.
- **The user is a woman living in Jeddah, Saudi Arabia** (timezone `Asia/Riyadh`).
- **The developer (the person you are talking to) is a man.** Address the
  developer as male. The *end user* is female — Arabic UI copy that addresses
  the end user should use feminine grammatical forms.
- The app will eventually be installed on an **iPhone as a PWA** (added to home
  screen from Safari). Design mobile-first.
- The UI language is **Arabic**, direction **RTL**.

### This is a gift, not a diet app

This single fact overrides many default UX instincts:

- **No red warnings. No "you exceeded your limit!". No guilt.**
- Numbers are displayed **neutrally**. A high number is information, not failure.
- Never add: progress bars that turn red, warning icons, streak-breaking
  messages, comparative shaming, or any "you should" language.
- If a daily goal feature exists, it is a **reference**, not a **judge**.
  Exceeding it produces **no visual change whatsoever**.

If a task tempts you to add motivational or corrective language, **don't**.

---

## 2. Tech stack (verified, current)

| Layer | Choice |
|---|---|
| Framework | Next.js 16.x, **App Router**, Turbopack |
| Language | TypeScript |
| UI | React 19, Tailwind CSS v4 |
| Database | Supabase (Postgres), region **eu-central-1 (Frankfurt)** |
| DB client | `@supabase/supabase-js` |
| Hosting (planned) | Vercel, region **`fra1`** |

### Environment variables

```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
```

- These live in `.env.local`, which is git-ignored via `.env*` in `.gitignore`.
- **NEVER read, print, echo, log, or commit `.env.local`.**
- The publishable key is **public by design** — it is meant to be shipped to the
  browser. It is not a secret. RLS is the security boundary, not key secrecy.
- Do **not** attempt to "hide" or obfuscate it.
- If a `service_role` / secret key is ever introduced, it must **never** carry
  the `NEXT_PUBLIC_` prefix and must **never** be imported into a Client
  Component.

---

## 3. Hard architectural rules

These are invariants. Do not violate them, and do not "improve" them away.

### 3.1 `entries.calories` is written once, at insert time

`entries` is a **historical log of what was actually eaten**.

When a meal is logged, compute the calories and **store the result** in
`entries.calories`. Do **not** recompute it later by joining to `foods`.

**Why:** food calorie values will be corrected over time (many are estimates).
If `entries` derived its numbers from `foods` at read time, correcting one food
would silently rewrite months of history. A log records **what happened**, not
what we currently believe.

Corollary: `updateFood` must never touch the `entries` table.

### 3.2 Calories are computed server-side, from the database

Never trust a `calories_per_100g` value sent from the browser. In the Server
Action, fetch the food row from the database, then compute:

```
calories = round(grams * calories_per_100g / 100)
```

### 3.3 All date/time logic uses `Asia/Riyadh`, explicitly

**Never** rely on the server's local timezone or the browser's timezone to
determine "today".

- `Asia/Riyadh` is **UTC+3, fixed, with no daylight saving time.**
- There is a single helper module (`lib/timezone.ts`) that computes the
  start/end of the current Riyadh day. **All** day-boundary logic goes through
  it.

**Why this is not optional:** the dev machine is in Iraq (UTC+3 — *the same
offset as Jeddah*), so a timezone bug is **invisible in local development**.
Vercel's `fra1` runs in **UTC**. Without an explicit timezone, every meal logged
between 00:00 and 03:00 Jeddah time would be filed under the **wrong day** —
and only in production.

**Scope boundary:** `Asia/Riyadh` is used **only** for computing day boundaries
and for displaying times to the user. All internal timestamps (session `iat`,
expiries, anything compared against `Date.now()`) are **UTC / Unix epoch
exclusively** — epoch time has no timezone by definition. Never mix the two:
a "Riyadh-adjusted epoch" is always a bug.

### 3.4 Every page that reads the database must be dynamic

```ts
export const dynamic = "force-dynamic";
```

**Why:** without it, Next.js statically prerenders the page at build time.
`revalidatePath` only fires on insert/delete — **the midnight rollover fires
nothing**. The user would open the app in the morning and see yesterday's meals
and yesterday's total. Like the timezone bug, this **cannot be reproduced in
`npm run dev`** (dev mode renders on every request). It only appears in
production.

**Verify with `npm run build`, not with the browser dev overlay.**
The build output is authoritative:

```
ƒ  = Dynamic  (correct for / and /admin)
○  = Static   (correct only for /_not-found)
```

### 3.5 Categories come from one place

The canonical list lives in `lib/categories.ts`. There are exactly **twelve**:

```
نشويات، لحوم، بحريات، مخبوزات، حلويات، سناكس، مشروبات، أطباق رئيسية،
خضار، فواكه، ألبان وبيض، معلّبات
```

(The first eight are the original set — existing rows depend on them; the last
four were added later. `foods.category` has **no CHECK constraint** — verified
empirically — so widening the list is a code-only change.)

Never introduce a new category string inline. Never use slashes or compound
labels (`حلويات / شعبي` is **wrong**). Validate category server-side against
this list before writing to the database.

### 3.6 RLS is always enabled

Row Level Security stays **enabled** on every table, always.

If a query returns an empty array with no error, the cause is almost certainly a
missing or failing **policy** — not a bug in the code. **Fix the policy. Never
disable RLS.**

### 3.7 `suppressHydrationWarning` on `<body>` is intentional

A browser extension (Bitdefender) injects attributes into `<body>` before React
hydrates. `suppressHydrationWarning` on the `<body>` tag suppresses this. It is
**one level deep only** and does not mask real hydration bugs in child
components. **Do not remove it.**

---

## 4. Current known state

### Schema

**`foods`** — the catalogue
| column | type | notes |
|---|---|---|
| `id` | uuid PK | `gen_random_uuid()` |
| `name_ar` | text NOT NULL | Arabic name |
| `category` | text | one of the eight (§3.5) |
| `calories_per_100g` | numeric NOT NULL | grams is the base unit |
| `notes` | text | free text, e.g. origin of the number |
| `is_estimate` | boolean NOT NULL DEFAULT false | see below |
| `is_archived` | boolean NOT NULL DEFAULT false | soft delete: hidden from the meal picker, history unaffected |
| `created_at` | timestamptz | `now()` |

**`portions`** — named shortcuts on top of grams
| column | type | notes |
|---|---|---|
| `id` | uuid PK | |
| `food_id` | uuid | → `foods(id)` ON DELETE **CASCADE** |
| `label` | text NOT NULL | e.g. `صحن متوسط` |
| `grams` | numeric NOT NULL | e.g. `350` |

**`entries`** — the immutable log
| column | type | notes |
|---|---|---|
| `id` | uuid PK | |
| `food_id` | uuid | → `foods(id)` ON DELETE **RESTRICT** |
| `grams` | numeric NOT NULL | |
| `calories` | numeric NOT NULL | **computed and frozen at insert** (§3.1) |
| `eaten_at` | timestamptz NOT NULL | defaults to `now()` |
| `created_at` | timestamptz | |

Index: `entries_eaten_at_idx` on `entries(eaten_at)`.

### `is_estimate` — the honesty flag

The user owns a precise kitchen scale, so **grams is the base unit** and single
ingredients (rice, chicken breast, dates) have **trustworthy** numbers.

But composite home-cooked dishes (kabsa, marasa, mahshoosh) **cannot be weighed
into their components**. Their calorie values are **guesses**, and they vary
from household to household.

`is_estimate = true` marks those. The UI shows a **quiet, neutral** marker
(`تقديري`) — grey, small, no warning colour, no icon.

> **Important:** the current seeded values for the regional Saudi dishes were
> **generated by a language model and have never been verified against any
> nutritional database.** They are placeholders. The end user must be able to
> correct them herself. Never present them as authoritative.

### File layout

```
app/
  layout.tsx        RTL, suppressHydrationWarning on <body>
  page.tsx          today's total + today's entries + add-meal form
  add-meal.tsx      Client Component: food picker, portion buttons, grams input
  actions.ts        Server Actions (addEntry, deleteEntry, addFood, updateFood,
                    addPortion, deletePortion)
  admin/page.tsx    manage foods + portions
lib/
  supabase.ts       shared client factory
  timezone.ts       riyadhDayRange(), formatRiyadhTime()
  categories.ts     the eight canonical categories
supabase/
  migrations/       .sql files, applied manually via the Supabase SQL Editor
```

---

## 5. 🔴 The one dangerous open issue: RLS is wide open

RLS is enabled, but the current policies are:

```sql
create policy "temp anon full access" on foods
  for all to anon using (true) with check (true);
-- identical policies on portions and entries
```

**This means anyone with the URL can read, write, and delete everything.**

This is fine on `localhost`. It is **not** fine in production.

> ## ⛔ DO NOT DEPLOY THIS APP PUBLICLY UNTIL AUTH IS IN PLACE.
>
> If the developer asks you to deploy, or to "ship it", or to push to Vercel,
> and auth has not yet been implemented — **stop and warn him first.**

### Why a password page alone would NOT fix this

A common and dangerous misconception: *"I'll put a password in front of
`/admin`, so the data is safe."*

**It is not.** The publishable key ships inside the browser bundle — that is its
purpose. Anyone can extract it and call the Supabase REST API **directly**,
never loading your site at all. A password on your UI does not exist for them.
As long as the `anon` role has permissive policies, the database is open.

The password is a **gate on the app**. RLS is the **gate on the data**. They are
different layers and you need the second one.

See `docs/TASK-AUTH-RLS.md` for the full plan.

---

## 6. How to work on this repo

### Scope discipline

- Do **only** what the current task asks. Do not add unrequested features.
- Do not redesign, reformat, or "clean up" files outside the task's scope.
- If a decision is ambiguous, **ask before writing code**.

### Don't lose things while rewriting

When rewriting a file, **preserve directives that are already there** —
especially `export const dynamic = "force-dynamic"`, `"use client"`,
`"use server"`, and `suppressHydrationWarning`. These have been silently dropped
during rewrites before.

### Verify, don't assume

After any non-trivial change:

```bash
npm run build
```

The build output is the source of truth for static vs dynamic and for type
errors. **The Next.js dev overlay in the browser is not reliable** — it has
reported stale route information before.

### Push back when the developer is wrong

If you are asked to fix something that is not actually broken, **say so and show
the evidence** instead of making the change. This has already happened once
(a false "Static route" report). Silent compliance would have introduced a real
bug while "fixing" an imaginary one.

### Database changes

Every schema change gets a **new numbered migration file** in
`supabase/migrations/`. Never edit an already-applied migration. Migrations are
currently applied by pasting them into the Supabase SQL Editor by hand.

### After each task

Report:
1. Which files you created or modified, and why.
2. Anything you noticed that looked wrong but was outside scope.
3. Whether `npm run build` passed.

### UI bugs to fix during the design pass

- **The add button is disabled silently.** It greys out until a food and a
  gram value are both set, with no explanation. Even the developer thought the
  app was broken. Make the button always enabled; if pressed with nothing
  selected, show a calm hint (`اختاري أكلة أولاً`) instead of doing nothing.

- **Stale state after adding a meal.** The food dropdown resets, but the
  portion buttons and the `تقديري` marker from the previous selection stay on
  screen. Reset the whole form together.

### Food list file and offline mode

- `data/foods.ts` is the food list edited on GitHub. New lines are copied into
  Supabase once by `lib/catalog.ts`; `catalog_synced` remembers them so foods
  the user deleted or renamed never come back.
- When Supabase does not answer, `/` renders `app/offline-home.tsx`: foods come
  from the file and entries are kept in `localStorage`. `app/offline-sync.tsx`
  moves them to Supabase when it returns.
- With no Supabase variables set, the same screen runs as a phone-only notebook
  (`hasDatabase()` in `lib/supabase.ts`): no outage notice, home page only.

### No login screen

There is no password. Without Supabase the app is simply open (data lives on the
phone). With Supabase, the private link `/enter?k=ACCESS_KEY` (24+ characters;
falls back to `APP_PASSWORD` when unset) starts a one-year session; every other visitor sees `/login`, which has no form.
Never remove `requireAuth()`: it is what keeps strangers out of her log.

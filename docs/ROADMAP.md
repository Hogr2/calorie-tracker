# ROADMAP

Work in this order. The ordering is not arbitrary — each item is placed where it
is because doing it later would cost more.

---

## ✅ Done

- Supabase project (Frankfurt, `eu-central-1`) + Next.js App Router wired up
- Schema: `foods`, `portions`, `entries` (+ `entries_eaten_at_idx`)
- `is_estimate` / `notes` honesty flags on `foods`
- 11 seed foods (⚠️ regional dishes have **LLM-generated, unverified** calories)
- Home page: log a meal, see today's total, delete an entry
- `/admin`: add and edit foods, manage portions
- Timezone pinned to `Asia/Riyadh` (`lib/timezone.ts`)
- Both DB-reading pages are `force-dynamic` (confirmed via `npm run build`)

---

## 1. 🔴 Auth + RLS lockdown — **BLOCKING**

**Nothing ships before this.** See `docs/TASK-AUTH-RLS.md`.

Today, anyone with the URL can wipe the database. The publishable key is in the
browser bundle by design, and the `anon` role currently has full write access.

It is first in the queue for a behavioural reason, not just a technical one: the
app now *works*, and "it works, let me just send her the link" is exactly the
moment people ship an open database.

---

## 2. ⏰ Backdated entries

Right now `eaten_at` always defaults to *now*. If she forgets to log dinner and
remembers the next morning, the meal lands on the **wrong day** and both days'
totals are wrong.

- Add an optional date/time field to the add-meal form, defaulting to now.
- All date handling still goes through `lib/timezone.ts` (`Asia/Riyadh`).

Small task, but it must land before she starts using the app for real —
otherwise the data is wrong from day one.

---

## 3. ✏️ Let her correct calorie values from the main screen

**This is the feature that makes the app worth giving.**

The regional dish numbers are guesses (see `CLAUDE.md` §4). She is the only
person who can make them true — she has the scale, and she has her mother's
kitchen.

`/admin` already allows editing, but it is a separate page. Bring correction
**to the point of use**: when she logs marasa and thinks 280 kcal/100g is wrong,
she should be able to fix it right there.

This turns the app from *"a program that tells her numbers"* into *"her own
notebook"*. That is the whole gift.

Guarantee to preserve: correcting a food **never** rewrites history, because
`entries.calories` is frozen at insert time (`CLAUDE.md` §3.1).

---

## 4. 🎨 Design pass

Deliberately deferred until the app *worked*. Now it can happen.

- **Arabic typeface.** The project is on `Geist`, a Latin font with no real
  Arabic support — Arabic currently falls back to a default system face and
  looks poor. Use `IBM Plex Sans Arabic`, `Cairo`, or `Noto Sans Arabic`.
- **Mobile-first.** This lives on an iPhone. Design for a ~390px viewport
  first; the desktop layout is an afterthought, not the other way round.
- Verify `dir="rtl"` is on `<html>` in `layout.tsx`, not on an inner `div`.
- Calm, warm palette. **No red. No warning colours anywhere.**
- Large, tappable targets — this is used one-handed, standing in a kitchen.

Re-read the tone rules in `CLAUDE.md` §1 before starting. It is very easy to
reach for a red "over limit" state without noticing.

---

## 5. 🎯 Optional daily goal

- **Off by default.** She switches it on only if she wants it.
- Displayed as a **reference**, not a verdict: `1380 من 2000`.
- Exceeding it changes **nothing** — no colour, no icon, no message, no
  vibration. The number simply grows.
- No progress bar that fills and turns red. No streaks. No "you failed today".

If implementing this makes you want to add encouragement or correction, re-read
`CLAUDE.md` §1. Exceeding a goal is not a failure; it is a Tuesday.

---

## 6. 📱 PWA

So it installs from Safari onto the iPhone home screen.

- `manifest.json` + icons (180×180 for iOS, plus 192/512).
- A service worker. Note: iOS **requires** the app to be added to the home
  screen before Web Push works at all.
- Make sure `middleware.ts` (from task 1) does **not** block the manifest, the
  service worker, or the icons — a classic mistake that silently breaks install.

---

## 7. 🚀 Deploy

- Vercel, **region `fra1`** — must match the Supabase region (Frankfurt).
  Vercel defaults to `iad1` (Washington DC), which would send every query across
  the Atlantic **twice** for no reason.

  ```json
  // vercel.json
  { "regions": ["fra1"] }
  ```

- Add all four secrets to Vercel's environment variables.
- **Re-verify RLS is locked down in production before sending anyone the link.**

---

## Later / optional

- **Optimistic UI** — update the screen instantly on add/delete, sync in the
  background. Makes latency irrelevant regardless of server distance.
- **Recipe builder** — compose a dish from weighed ingredients once, and derive
  its per-100g value automatically. This is how the LLM-guessed numbers get
  replaced with real ones.
- **Weekly view** — a plain, non-judgemental history.
- **Export** — let her take her data with her. It is hers.

---

## Deferred debts (do not forget)

- Regional dish calories are **unverified LLM output** and are currently
  presented as data. `is_estimate = true` makes the app honest about this, but
  the numbers still need real correction (see task 3).
- Migration files are applied by hand via the Supabase SQL Editor. Fine for now;
  revisit if the schema starts changing often.

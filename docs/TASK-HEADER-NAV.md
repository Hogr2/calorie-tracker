# TASK: Shared header navigation + the zero-entry alert bug

> Read `CLAUDE.md` completely before starting.
> Two changes. They are unrelated but both live in the same files, so they ship
> together.

**No database migration is required.** If you find yourself writing SQL, stop.

This task is independent of `docs/TASK-MEALS-POLISH.md` and can run before or
after it.

---

## Part 1 — The navigation links do not look tappable

### The problem

The header links (`أكلاتي`, `وجباتي`, `خروج`) are plain text on a cream
background. The end user is non-technical and reads them as labels, not
controls. She may never discover that other pages exist.

### The structural thing to fix first

**There is no shared header component.** Every page renders its own header
markup inline:

- `app/page.tsx`
- `app/admin/page.tsx`
- `app/meals/page.tsx`
- `app/day/[date]/page.tsx`

They also disagree with each other: the home page calls the foods page
`أكلاتي`, while `/admin` titles itself `إدارة الأكلات`. Sub-pages show a single
`الرئيسية` back-link instead of navigation.

**Step one is extracting `app/header.tsx`** and using it in all four pages.
Everything else in this part depends on that.

### Keep it a Server Component

Do **not** use `usePathname`, and do **not** add `"use client"`.

`usePathname` would force the header — and therefore part of every page — into a
Client Component for no benefit. Every page already knows which page it is.
Pass it as a prop:

```tsx
type NavKey = "home" | "foods" | "meals";

export default function Header({ current }: { current?: NavKey }) { ... }
```

`/day/[date]` passes nothing — no item is active there, which is correct; it is
a detail page, not a section.

### Visual spec — reuse what already exists

`app/add-meal.tsx` already contains a two-option segmented control
(`أكلة مفردة` / `وجبة محفوظة`): the selected option has a soft tinted fill with
a border, the unselected one sits on the surface colour with a border.

**Read the actual class strings off that component and reuse them literally.**
Do not invent a third visual style, and do not hardcode any hex value.

Why this matters: she has already learned what that shape means in this app.
Matching it teaches nothing new. A new style is a new thing to learn.

Specific rules:

- **Shape:** the same border radius the segmented control uses. **Do not use
  `rounded-full`** — this codebase uses `rounded-xl` / `2xl` / `3xl` and nothing
  is a capsule. A new shape language for one component is inconsistency, not
  polish.
- **Active item:** the tinted-fill treatment (`bg-accent-soft` / `text-accent`
  family, as used by the selected segment).
- **Inactive item:** surface background, `border-line`, muted text.
- **Never use the solid dark-brown primary style** (`bg-accent` with light
  text — the `إضافة` / `احفظي الوجبة` buttons). That style means "this performs
  an action." Navigation is not an action. Reusing it blurs the distinction.
- **Touch target:** `min-h-11` on every item. The project standard is 44px; do
  not use `py-2`, which lands around 36px. This is tapped one-handed in a
  kitchen.
- **Spacing:** `gap-2` between items.
- **RTL:** the codebase uses logical properties throughout (`ps-`/`pe-`,
  `start-`/`end-`). Use them. Do not write `left`/`right`, and do not add a
  `dir` attribute — it is already on `<html>` in `layout.tsx`.

### `خروج` is not a navigation item

It ends the session. It must **not** be a pill matching the other three.

- Render it as a quiet `text-muted` text button, no fill, no border.
- Push it to the opposite end of the header with clear separation, so it never
  sits adjacent to a nav pill.
- It stays a `<form>` posting to `logoutAction` — that already works, do not
  convert it to a link.
- Still `min-h-11` for the tap target.

The reason is not aesthetic. A logout styled identically to navigation will get
tapped by mistake, and recovering means re-entering the password one-handed.

### Naming consistency

While extracting the header, make the labels agree with the page titles:

| Route | Nav label | Page `<h1>` |
|---|---|---|
| `/` | `الرئيسية` | (the daily total card) |
| `/admin` | `أكلاتي` | `أكلاتي` |
| `/meals` | `وجباتي` | `وجباتي المحفوظة` |

Rename the `/admin` heading from `إدارة الأكلات` to `أكلاتي`. "إدارة" reads as
developer territory; this is a page she uses.

**Do not rename the route itself.** `/admin` stays `/admin` — a route rename
touches `proxy.ts`, every internal link, and any bookmark she has already made,
for zero user-visible benefit.

---

## Part 2 — Days with no entries are being judged

### The bug

`app/page.tsx` computes:

```ts
const eveningUnderMin = riyadhHour() >= 18 && total < dailyMin;
```

There is **no check that anything was logged**. With zero entries after 18:00
Riyadh, the home card shows a mustard alert reading
«اليوم شارف على الانتهاء — باقي ١٢٠٠ سعرة للحد الأدنى (١٢٠٠)».

She opened the app and it told her she is 1200 calories short of a day she
simply had not logged yet.

### Why this is a bug and not a preference

`app/day/[date]/page.tsx` already handles this correctly, with the reason stated
in a comment in the file: a day with zero entries gets **no** status line, because
**not logging is not fasting**. The home page never got the same rule.

Two pages, same concept, opposite behaviour. That is the defect.

### The fix on the home page

When `entries.length === 0`:

- `alertTone` must be `null` — no coloured banner at all.
- The range line must **not** use shortfall framing. Do not show
  «باقي ١٢٠٠ سعرة للحد الأدنى».
- Show a neutral reference instead: **`النطاق اليومي ١٢٠٠–١٤٠٠`** (using the
  live `dailyMin`/`dailyMax` values).

Keeping the range visible is deliberate — it is useful information at the start
of a day. Framing it as a shortfall is the part that judges.

The three existing branches (`over max`, `near max`, `evening under min`) are
all unreachable at zero entries once this guard is in place. Put the check
first, then leave the rest of the logic untouched.

### The same bug in the week calendar

`weekTotals` is initialised to zeros and only incremented by rows that exist. A
past day she never logged therefore has a total of `0`, which is below
`dailyMin`, so it gets tinted `--under` — displayed identically to a day she
genuinely under-ate.

Track which days actually have entries alongside the totals:

```ts
const weekTotals = [0, 0, 0, 0, 0, 0, 0];
const weekHasEntries = [false, false, false, false, false, false, false];
```

A day with `weekHasEntries[i] === false` gets **no tint** — neither `--over` nor
`--under`. Today's in-progress rules are unchanged.

### Noticed but out of scope

`weekAverage` divides the week's total by the number of elapsed days, counting
unlogged days as zero. That drags the average down whenever she misses a day, so
the number shown is not really "her average intake". **Report this; do not
change it.** It needs a product decision (average per elapsed day vs per logged
day), not a unilateral fix.

---

## Acceptance criteria

- [ ] `npm run build` passes with no type errors.
- [ ] `/`, `/admin`, `/meals` are still **`ƒ` (Dynamic)** in the build output.
- [ ] `app/header.tsx` exists, contains **no** `"use client"`, and is used by all
      four pages.
- [ ] No new npm dependency; no SQL migration.
- [ ] No `rounded-full` anywhere in the new markup.
- [ ] No hardcoded colour values — existing tokens/classes only.
- [ ] The active nav item is visually distinct on `/`, `/admin`, and `/meals`,
      and no item is active on `/day/[date]`.
- [ ] Every nav item and the logout button are at least `min-h-11`.
- [ ] `خروج` is visually distinct from the nav pills and separated from them.
- [ ] Logging out still works from every page.
- [ ] **With zero entries after 18:00 Riyadh, the home card shows no coloured
      banner and no shortfall text.** Test by clearing today's entries.
- [ ] With one entry logged, the existing alert behaviour is unchanged.
- [ ] A past week-day with no entries is untinted in the week calendar.

---

## Out of scope

Bottom tab navigation, icons, renaming routes, the combobox and meal-editing
work in `docs/TASK-MEALS-POLISH.md`, the `weekAverage` question, and any other
design change.

If something looks wrong outside this scope, **report it, do not fix it.**

---

## Report when done

1. Files created or modified, and why.
2. Anything noticed that looked wrong but was out of scope.
3. Whether `npm run build` passed, plus the route table from its output.

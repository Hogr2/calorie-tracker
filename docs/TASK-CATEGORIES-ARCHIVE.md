# TASK: Categories + Food Archiving

> Read `CLAUDE.md` and `docs/DESIGN.md` first.
> Two independent problems, both surfaced by using `/admin` for real.

---

## Problem 1 — The category list is too narrow

The canonical list has eight entries:

```
نشويات، لحوم، بحريات، مخبوزات، حلويات، سناكس، مشروبات، أطباق رئيسية
```

Everyday foods have nowhere to go: vegetables, fruit, dairy, eggs. The list is
**locked on purpose** (free-text categories would rot into
`خبز` / `مخبوزات` / `خبز عربي` / `مخبوزات / شعبي` within a week, and the whole
point of a category is that it groups things). The lock is right. **The list is
what's wrong.**

### The new list — exactly twelve

```
نشويات
لحوم
بحريات
مخبوزات
حلويات
سناكس
مشروبات
أطباق رئيسية
خضار
فواكه
ألبان وبيض
معلّبات
```

The first eight are **unchanged** — existing rows stay valid, so **no data
migration is required.**

### Implementation

- **Almost certainly no SQL migration is needed.** `foods.category` is a plain
  `text` column with **no CHECK constraint**; validation happens server-side in
  `app/actions.ts` against `lib/categories.ts`.
  - **Verify this before assuming it.** Inspect the actual constraints on
    `foods`. *If* a CHECK constraint does exist, then a migration **is** needed
    to widen it — and it must be a **new numbered migration**, never an edit to
    an applied one.
- Update `lib/categories.ts` — it stays the single source of truth.
- Update `CLAUDE.md` §3.5 with the new list of twelve.
- The category input stays a **locked dropdown**. No free text. Ever.
- Server-side validation must still reject any category outside the list.

---

## Problem 2 — Foods can never be removed

A food added by mistake (a typo, a duplicate) is stuck in the picker **forever**.
There is no way to remove it. That is a real defect.

### Why you must not just add a DELETE button

`entries.food_id` has **`ON DELETE RESTRICT`**. This is deliberate
(`CLAUDE.md` §3.1): the log records **what actually happened**, and deleting a
food must never be able to erase history.

**Do not change that foreign key. Do not switch it to CASCADE. Do not work
around it.** Postgres refusing the delete is the system working correctly.

### The solution: archive, don't delete

Add a soft-delete flag. Archived foods disappear from where they cause friction
(the meal picker) and stay where they are needed (history, and `/admin`).

#### Migration (new numbered file, e.g. `006_add_is_archived.sql`)

```sql
alter table foods
  add column is_archived boolean not null default false;
```

Also add an index if the food list grows — not needed yet at 11 rows, so skip it.

#### Behaviour

| Surface | Archived foods |
|---|---|
| Meal picker (`add-meal.tsx`) | **hidden** — this is the whole point |
| `/admin` main list | **hidden** from the active list |
| `/admin` archived section | **shown**, visually muted |
| Past `entries` on the home page | **unaffected** — name, grams, calories all display normally |

The join from `entries` to `foods` still resolves for archived foods, so history
renders exactly as before. Verify this rather than assuming it.

#### The two-step removal flow

**Revision to an earlier instruction:** a permanent delete **cannot be undone** —
once the row is gone from Postgres, there is nothing to restore. So "undo after
hard delete" is not implementable, and a confirmation modal violates
`DESIGN.md` §1.

**The flow below solves this without either.** The two steps *are* the safety.

**Step 1 — Archive.** Every food in the active `/admin` list gets an
`أرشفة` button.
- One tap. Immediate. **No confirmation dialog.**
- Show a quiet, non-blocking `تراجع` for a few seconds afterwards — it simply
  flips `is_archived` back to `false`. Fully reversible, so this is safe.

**Step 2 — Permanent delete (only from the archive).** In the archived section,
a food shows a `حذف نهائي` button **only if it has never been used in any
entry**.
- If the food **has** entries → **no delete button at all.** Show a quiet note
  instead: `مستخدمة في وجبات سابقة` — it stays archived, permanently. This is
  correct: its history depends on it.
- If the food has **zero** entries → `حذف نهائي` hard-deletes the row. Its
  `portions` disappear with it via `ON DELETE CASCADE`, which is intended.

**Why this is safe without a modal:** to destroy a food, you must archive it
*and then* delete it from a separate list. An accidental tap in the main list
only archives — and that is undoable. Nothing destructive is ever one tap away.

**Also add** `إلغاء الأرشفة` in the archived section, to restore a food to the
active list.

#### Determining "has entries"

`/admin` needs to know, for each food, whether any entry references it.

**Do not run one query per food.** With a growing catalogue that is an N+1 and
it will get slow. Fetch the used `food_id`s in **a single query** (e.g. select
`food_id` from `entries` and reduce to a set, or use an aggregate), then look
each food up against that set in memory.

---

## Rules that still apply

- **No confirmation dialogs.** They break the ten-second rule (`DESIGN.md` §1).
- **No red.** Not on `أرشفة`, not on `حذف نهائي`, not anywhere. `DESIGN.md` §3
  is absolute — a destructive action is still styled calmly. Use weight,
  placement, and the two-step flow to convey seriousness, never colour.
- Every Server Action begins with `await requireAuth()` — including the new ones
  (`archiveFood`, `unarchiveFood`, `deleteFood`).
- Server-side validation of `category` against the canonical list stays.
- All copy addresses the user in **Arabic feminine forms**.
- Touch targets ≥ 44px (`DESIGN.md` §7).

---

## Acceptance criteria

- [ ] `npm run build` passes, no type errors.
- [ ] The category dropdown offers exactly **twelve** options.
- [ ] A category outside the list is rejected **server-side**, not just hidden
      in the UI.
- [ ] Existing foods keep their categories — nothing was reassigned or lost.
- [ ] Archiving a food removes it from the **meal picker** immediately.
- [ ] Archiving shows a working `تراجع` that restores it.
- [ ] Past entries for an archived food **still display correctly** on the home
      page (name, grams, calories, time) — check with a food that has entries.
- [ ] A food **with** entries shows **no** `حذف نهائي` button.
- [ ] A food with **no** entries can be permanently deleted from the archive
      section, and its portions go with it.
- [ ] `/admin` issues **one** query to determine usage, not one per food.
- [ ] `grep -ri "red" app/` → no red classes or hex values.
- [ ] `entries.food_id` is still `ON DELETE RESTRICT` — unchanged.

---

## Out of scope

Do not touch: the design system, deployment, the daily-goal feature, PWA, or
backdated entries. Do not `git push`.

---

## Report back

1. Files created or modified, and why.
2. Whether a SQL migration was actually needed for the categories, and how you
   verified it either way.
3. Any acceptance criterion you could not verify yourself.

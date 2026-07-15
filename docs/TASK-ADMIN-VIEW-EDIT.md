# TASK: View / Edit pattern for the admin food list

> Read `CLAUDE.md` and `docs/DESIGN.md` first.
> Scope: **how each food is displayed in `/admin` only.** Do not touch the
> archive/delete logic, the schema, the meal picker, or deployment.

<!-- (نسخة محفوظة من مرفق المحادثة بتاريخ 2026-07-15 — النصوص العربية أُعيد
     ترميزها من المرفق الذي وصل بترميز مكسور) -->

---

## The problem

Every food in `/admin` currently renders as a **fully open edit form** — every
field writable, every button visible, all at once, for all foods.

Three real consequences:

1. **A long, heavy scroll.** 11 stacked forms today; it only gets worse. The
   list is meant to be *scanned*, not *edited*, most of the time.
2. **Accidental edits.** Every calorie field is live. Brushing one while
   scrolling changes a value.
3. **Silent data loss.** Type into a field, move to another food without
   pressing "save" — the edit is gone, with no warning. With many open forms at
   once, this *will* happen.

The visual design is fine. The **behaviour** is the problem.

---

## The solution: view mode by default, edit mode on demand

### View mode (default, for every food)

A calm, **read-only** row. Nothing writable. Show:

```
<name>  ·  <calories_per_100g>  ·  [تقديري if is_estimate]  ·  <category>
```

Plus, quietly:
- a **`تعديل`** button
- the **`أرشفة`** button (made clearly legible — see §Styling)
- portions listed **read-only** here (e.g. `صحن متوسط — 350غ`)

### Edit mode (one food at a time)

Pressing `تعديل` turns **that one card** into the writable form (the current
fields: name, category, calories, notes, is_estimate), with **`حفظ`** and
**`إلغاء`**.

- **`حفظ`** runs the existing `updateFood`, then returns the card to view mode.
- **`إلغاء`** discards local changes and returns to view mode — no write.
- Portions become add/remove-able **only** in edit mode.

### Only one card editable at a time

Opening edit on card B while card A is open in edit mode must **close A**.

- If A has **unsaved changes**, warn before discarding them (a small inline
  confirm is acceptable here — this is protecting against data loss, not adding
  routine friction, so it does not violate `DESIGN.md` §1). Do **not** silently
  throw away A's edits.
- If A has no changes, just close it.

---

## ⚠️ Technical details that will bite if missed

These are the parts that go wrong in practice. Handle each explicitly.

### 1. This needs client state — but keep the data server-rendered

`/admin` is a server component that reads foods. The view/edit toggle is
**client interactivity**. Do **not** convert the whole page to a client
component and refetch on the client.

Pattern: keep the page a server component that fetches the data, and extract a
**client component** (e.g. `FoodRow`) that receives one food (and its portions
and its `hasEntries` flag) as props and owns its own
`mode: "view" | "edit"` state. The "only one open at a time" rule is coordinated
by the parent list holding "which id is being edited", passed down.

### 2. `useState` initialised from props goes stale after save

A classic React trap. If the edit form seeds its fields with
`useState(food.calories_per_100g)`, then after `updateFood` +
`revalidatePath` the server sends fresh props — but the state **keeps the old
value**, because `useState`'s initial argument only applies on first mount.

Handle it deliberately. Acceptable approaches:
- On `حفظ` success, exit edit mode so view mode reads the fresh props; when
  re-entering edit, seed from the (now current) props, **or**
- key the edit form by the food's `updated` identity so it remounts with fresh
  props.

Do **not** leave the form reading stale local state after a save. State that
mirrors props is the bug source — minimise it.

### 3. Uncontrolled vs controlled inputs

Pick one and be consistent. If you use `defaultValue` (uncontrolled), read
values via the form on submit and remember they won't reflect prop changes
without a remount (see §2). If you use `value` + `onChange` (controlled), every
field needs an onChange or React warns and the field goes read-only. Mixing them
is where "my typing doesn't appear" bugs come from.

### 4. "Unsaved changes" detection must be real

To warn before discarding, compare **current field values against the original
props**, not against a separate copy that also drifts. Compare the actual live
inputs to `food` as received. If they're equal, there are no unsaved changes —
close silently.

### 5. Server actions still enforce auth and validation

No behavioural change here, just don't regress it: `updateFood` still begins
with `await requireAuth()` and still validates `category` against
`lib/categories.ts` server-side. The UI hiding fields is not a substitute.

### 6. Keys and focus

- Each `FoodRow` in the list needs a stable `key={food.id}` — not the array
  index, or React reconciliation will move state to the wrong row when the list
  reorders (e.g. after archive).
- When entering edit mode, moving focus to the first field is a nice touch, but
  **do not autofocus in a way that scrolls the page on mobile** unexpectedly.

---

## Styling (per DESIGN.md)

- View mode is visually **quiet** — it should read as information, not as a form
  begging to be filled.
- `تعديل`, `أرشفة`: legible, calm. **`أرشفة` is currently too faint to read —
  make it clearly readable.** Still no red, still no warning tone.
- Edit mode may use a subtle background shift on the active card so it's obvious
  which one is open — warm, not alarming.
- Touch targets ≥ 44px. Inputs ≥ 16px (iOS zoom, DESIGN.md §5/§7).
- The "add new food" form at the top of `/admin` is **unchanged**.

---

## Out of scope — do not touch

- Archive / unarchive / permanent-delete **logic** (only how the archive button
  looks).
- The database schema, the meal picker, the home page.
- Deployment, GitHub, the daily-goal feature, PWA.

---

## Acceptance criteria

- [ ] `npm run build` passes, no type errors.
- [ ] By default every food shows as a **read-only** row — no writable fields.
- [ ] `تعديل` opens exactly that card into an editable form.
- [ ] Opening a second card's edit closes the first; if the first had unsaved
      changes, the user is warned before they're discarded.
- [ ] After `حفظ`, the card shows the **new** value in view mode — re-opening
      edit shows the new value too (no stale state).
- [ ] `إلغاء` discards edits and writes nothing.
- [ ] Typing in any edit field actually appears (no controlled/uncontrolled
      mismatch).
- [ ] Portions are read-only in view mode, editable in edit mode.
- [ ] `أرشفة` is clearly legible.
- [ ] `updateFood` still calls `requireAuth()` and validates category server-side.
- [ ] `grep -ri "red" app/` — nothing.
- [ ] The "add new food" form is unchanged.

---

## Report back

1. Files created/modified and why.
2. How you handled the stale-state-after-save trap (§2) specifically.
3. Any acceptance criterion you couldn't verify yourself.
4. Do not `git push`.

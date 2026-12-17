# TASK: Searchable food picker + editing saved meals

> Read `CLAUDE.md` and `docs/TASK-SAVED-MEALS.md` before starting.
> Two independent improvements to the saved-meals feature, both surfaced by
> using it for real.

**No database migration is required for either part.** If you find yourself
writing SQL, stop and re-read this document.

---

## Part 1 — Replace the native `<select>` with a searchable picker

### The problem

The food picker is a native `<select>` with `<optgroup>` category headings. At
11 foods it is tolerable. The food list is expected to grow to 60–80 items as
the end user logs real meals, and a native select is unusable at that size.

### The constraint that shapes the solution

**This app lives on an iPhone home screen and is used one-handed, standing in a
kitchen.** On iOS, a native `<select>` opens the system wheel picker — large,
thumb-friendly, no keyboard. Whatever replaces it must not be *worse* on touch.

So: **do not build a text-input-first combobox that autofocuses and summons the
keyboard.** That would trade a good small-list experience for a good large-list
experience. Build one component that is acceptable at both sizes.

### Required behaviour

Build **one shared component** — `app/food-picker.tsx`, `"use client"` — used in
**both** places that currently have the native select:

- `app/meals/meal-builder.tsx` (every ingredient row)
- `app/add-meal.tsx` (the "أكلة مفردة" tab)

Do **not** write two implementations, and do **not** touch the search box in
`app/admin/food-list.tsx` — that one already works and is out of scope.

**Closed state:** a button, not an input. Shows the selected food name, or the
placeholder `اختاري أكلة…`. Full width, `min-h-11`, styled like the existing
inputs (`rounded-xl border border-line bg-surface`).

**Open state:** a panel containing:

1. A search field at the top. **`autoFocus` is forbidden** — see the constraint
   above. She taps it deliberately if she wants to type.
2. The food list below, **still grouped by category** with the category name as
   a quiet heading (`text-sm text-muted`). The grouping is useful and the
   current select already has it; do not flatten the list.
3. Each row shows the food name, and the `تقديري` marker where
   `is_estimate = true` — quiet, grey, small, no icon, no warning colour
   (`CLAUDE.md` §1 and §4).
4. Rows are `min-h-11` and full width. This is a touch target, not a menu item.

**Filtering:** use **`arabicIncludes` from `lib/arabic.ts`**. It already exists
and is already used by `app/admin/food-list.tsx`. Do **not** write new
normalisation logic — Arabic search needs `أ/إ/آ → ا`, `ة → ه`, `ى → ي`, and
diacritic stripping, and getting that subtly wrong produces a picker that
silently fails to find foods.

Filtering is **in memory only**. The full food list is already fetched by the
page; no queries fire while she types.

When the filter matches nothing: `لا فيه نتائج` (the same copy already used in
`admin/food-list.tsx` — stay consistent).

**Closing:** selecting a food closes the panel. Tapping outside closes it.
Pressing `Escape` closes it. Closing clears the search text so the next open
starts fresh.

### Do not add a dependency

No `headlessui`, no `downshift`, no `cmdk`, no `radix`. This is a button, a
filtered list, and a piece of state. The project has zero UI dependencies and
that is deliberate.

### Form integration — the trap

The current `<select>` has a `name` attribute and its value is read from
`FormData` by the Server Actions. A custom component **is not a form control**.

Render a `<input type="hidden" name="food_id" value={selectedId} />` inside the
component so `formData.get("food_id")` and `formData.getAll("food_id")` keep
working **unchanged**.

`addSavedMeal` pairs `getAll("food_id")` with `getAll("grams")` **by index**
(`docs/TASK-SAVED-MEALS.md` §4). If the hidden input is conditionally rendered —
e.g. omitted when nothing is selected — the two arrays fall out of sync and the
saved meal is **silently wrong**. **The hidden input must always render**, with
an empty value when nothing is selected. Server-side validation then rejects it.

---

## Part 2 — Edit a saved meal

### The problem

Fixing a typo or a gram value in a saved meal currently requires deleting it and
rebuilding it from scratch.

### What must not change

**Editing a saved meal must never affect already-logged `entries`.** This is
guaranteed by the design — `entries` rows never referenced `saved_meals`, they
were expanded into independent rows at log time (`CLAUDE.md` §3.1). Do not add a
sync, a backfill, or a cascade. If a previously logged breakfast keeps its old
numbers, **that is correct behaviour**, not a bug.

### `updateSavedMeal(formData)` in `app/actions.ts`

Starts with `await requireAuth();` — first line, no exceptions.

Takes `id`, `name_ar`, and the parallel `food_id` / `grams` arrays.

Strategy: **replace the items wholesale.** Do not diff.

```
1. Validate EVERYTHING first — name non-empty, ≥1 ingredient,
   arrays the same length, every grams finite and > 0, every
   food_id exists. Throw before touching the database.
2. Read the existing saved_meal_items rows into memory.
3. Update saved_meals.name_ar.
4. Delete the existing saved_meal_items for this meal.
5. Insert the new items in one array insert.
6. If step 5 fails, re-insert the rows from step 2 and throw.
```

Step 2 and step 6 are the manual rollback. **The Supabase JS client has no
transactions**, so a failure between the delete and the insert would leave an
empty meal. Validating first makes this nearly impossible; the rollback covers
the rest.

Then `revalidatePath("/meals")` and `revalidatePath("/")`.

Reuse the validation from `addSavedMeal` — extract it into a shared helper
rather than duplicating it. Two copies will drift.

### UI

**On each saved-meal card:** a `تعديل` button next to `حذف`. Same quiet styling
as `حذف` — it is not a primary action.

**In the builder**, when edit mode is active:

- Heading changes from `وجبة جديدة` to `تعديل: {اسم الوجبة}`. **This is not
  cosmetic.** Without it she cannot tell whether saving will overwrite an
  existing meal or create a new one.
- Name and ingredient rows are populated from the meal.
- The save button reads `تحديث الوجبة` instead of `احفظي الوجبة`.
- An `إلغاء` button appears, which clears the form back to new-meal mode.
- The submit calls `updateSavedMeal` instead of `addSavedMeal`.

**Scroll into view.** On mobile the builder sits *above* the saved list. Tapping
`تعديل` on a card lower down the page would appear to do nothing. Scroll the
builder into view when edit mode activates.

### The unsaved-work trap — handle this properly

If she is halfway through building a new meal and taps `تعديل` on an existing
one, the naive implementation silently destroys her work.

**This exact problem is already solved in `app/admin/food-list.tsx`** — it tracks
a `dirtyRef`, and when a switch is requested while there are unsaved edits it
shows a `فيه تعديلات غير محفوظة` prompt with a discard option instead of
switching.

**Follow that established pattern.** Do not invent a second, different mechanism
for the same problem in the same codebase.

The same guard applies when tapping `تعديل` on meal B while already editing
meal A.

### State hygiene

`app/admin/food-list.tsx` also documents the fix for a bug this project has hit
before: its edit form is **mounted only while editing and unmounted on exit**, so
fresh props are read on every entry. Stale-state-after-save is a repeat offender
here (`CLAUDE.md` §6). Whatever approach you take, verify that editing meal A,
cancelling, then editing meal B shows **B's** data — not A's.

---

## Arabic UI copy

Feminine forms throughout. Numbers and facts, no encouragement, no correction.

| Element | Copy |
|---|---|
| Picker placeholder | `اختاري أكلة…` |
| Picker search placeholder | `ابحثي…` |
| No search results | `لا فيه نتائج` |
| Edit button | `تعديل` |
| Builder heading, edit mode | `تعديل: فطور الصباح` |
| Save, edit mode | `تحديث الوجبة` |
| Cancel | `إلغاء` |
| Unsaved-work prompt | `فيه تعديلات غير محفوظة في الوجبة الحالية.` |
| Discard | `تجاهليها وافتحي الثانية` |

---

## Acceptance criteria

- [ ] `npm run build` passes with no type errors.
- [ ] `/meals` and `/` are still **`ƒ` (Dynamic)** in the build output.
- [ ] No new npm dependency was added.
- [ ] No SQL migration was created.
- [ ] `updateSavedMeal` has `await requireAuth()` as its first line.
- [ ] The picker's search field does **not** take focus when the panel opens.
- [ ] Typing `مرسه` (with `ه`) finds `مرسة` — i.e. `arabicIncludes` is actually
      being used.
- [ ] Category groupings are still visible in the open picker.
- [ ] The `تقديري` marker still appears where it did before.
- [ ] Saving a 3-ingredient meal through the new picker produces exactly 3
      `saved_meal_items` rows with the **correct** food/gram pairing.
- [ ] Editing a meal's name and grams updates the card, and today's total on the
      home page is **unchanged**.
- [ ] Logging the edited meal afterwards uses the **new** values.
- [ ] Editing meal A, cancelling, then editing meal B shows B's data.
- [ ] Tapping `تعديل` mid-build warns instead of silently discarding.
- [ ] The single-food logging flow on the home page still works.

---

## Out of scope

Macros, barcode scanning, meal suggestions, showing a projected day total before
logging, redesigning anything, or touching `admin/food-list.tsx`.

If something looks wrong outside this scope, **report it, do not fix it.**

---

## Report when done

1. Files created or modified, and why.
2. Anything noticed that looked wrong but was out of scope.
3. Whether `npm run build` passed, plus the route table from its output.

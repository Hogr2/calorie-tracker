# TASK: Instant search (meal picker + admin)

> Read `CLAUDE.md` and `docs/DESIGN.md` first.
> Scope: add client-side filtering in two places. No schema changes, no new
> queries, no deployment.

<!-- (نسخة محفوظة من مرفق المحادثة بتاريخ 2026-07-15 — النصوص العربية أُعيد
     ترميزها من المرفق الذي وصل بترميز مكسور) -->

---

## The problem

As the food catalogue grows, finding one food means scrolling — both in the
**add-meal picker** (on the critical "log a meal in 10 seconds" path) and in
**`/admin`**. A dropdown of 40 foods is unusable one-handed.

## The solution

Instant, as-you-type filtering. **Client-side only** — the foods are already
loaded on the page; filtering is done in memory. **Never** issue a database
query per keystroke.

### 1. Add-meal picker (higher priority — it's on the 10-second path)

- A search input that filters foods by name as she types.
- Selecting a result behaves **exactly** like selecting from the current
  dropdown does today: it sets the chosen food and reveals its portions + the
  grams field. Do not regress that flow.
- Keep results grouped/sorted sensibly (by category then name, as now).

### 2. `/admin`

- A search input at the top of the "all foods" list that filters the cards by
  name as she types.
- Filters the **active** list only. The archived section is not filtered by this
  box (leave it as-is).

---

## ⚠️ Arabic-specific traps — get these right or search silently fails

This is where a naive `String.includes` breaks on real Arabic data. Handle each.

### Trap 1 — Substring, not prefix

Match **anywhere in the name**, not just the start. `دجاج` must find both
`كبسة دجاج` and `صدر دجاج`. Use `includes`-style contains matching on the
normalised strings, not `startsWith`.

### Trap 2 — Normalisation (the big one)

Arabic text has many visually-equal-but-different-codepoint forms. Without
normalising **both** the query and the food name before comparing, obvious
searches return nothing. Write one `normalizeArabic(s)` helper and run both
sides through it. It must handle:

- **Diacritics (tashkeel/harakat):** strip the combining marks in the
  `ً`–`ْ` range (fatha, damma, kasra, shadda, sukun, tanwin, etc.).
  Also strip tatweel `ـ` (ـ).
- **Alef variants:** `أ إ آ ٱ` → `ا`. Someone typing `احمر` must match `أحمر`.
- **Ta marbuta / ha:** `ة` ~ `ه`. `كبسه` should match `كبسة`.
- **Alef maqsura / ya:** `ى` ~ `ي`. `مرسى` vs `مرسي`.
- **Case + whitespace:** lowercase (for any Latin), and collapse/trim spaces.

Recommended approach: use Unicode NFC/NFD normalisation to separate combining
marks, strip them by range, then apply the letter-folding above. Do **not**
hand-maintain a giant character map when `String.prototype.normalize` does most
of the work.

> Put `normalizeArabic` in a shared module (e.g. `lib/arabic.ts`) so the picker
> and `/admin` use the **same** logic. Two divergent copies is a future bug.

### Trap 3 — Don't break composition / IME

Filter on the input's `value` via `onChange`. Do not intercept per-keystroke in a
way that interferes with Arabic input or mobile autocorrect. A controlled input
with `onChange` reading `e.target.value` is correct.

### Trap 4 — Keep it controlled and stable

- The search field is a controlled input (`value` + `onChange`) — no
  controlled/uncontrolled mixing (see the admin edit work).
- Filtering must not lose the currently-selected food in the picker: if she has
  already chosen a food and its grams, changing/clearing the search must not
  silently reset her selection. Decide the behaviour deliberately and keep it
  predictable.

---

## Empty state

No matches → a quiet line: `لا فيه نتائج`. Grey, calm, no warning tone, no red,
no icon.

## Styling / touch (DESIGN.md)

- Search input **≥ 16px font** (or iOS Safari zooms on focus) and **≥ 44px**
  tall.
- A clear/reset affordance (e.g. a small ✕) is welcome but optional; if added it
  is also ≥ 44px tappable and not red.
- RTL. Placeholder like `ابحثي عن أكلة…` in feminine form.
- No red anywhere.

---

## Performance

At today's scale (tens of foods) plain `.filter()` on every render is completely
fine — **do not** add debouncing, memoised indexes, or a search library. That
would be over-engineering. Keep it a simple in-memory filter.

---

## Out of scope — do not touch

Schema, server actions, the archive/delete logic, the meal-logging calculation,
deployment, GitHub, PWA, daily goal.

---

## Acceptance criteria

- [ ] `npm run build` passes, no type errors.
- [ ] Typing `دجاج` in the picker shows **both** `كبسة دجاج` and
      `صدر دجاج` (substring, not prefix).
- [ ] Searching `كبسه` (ha) matches `كبسة` (ta marbuta) — normalisation works.
- [ ] Searching a name with no tashkeel matches a stored name that has tashkeel.
- [ ] Selecting a search result in the picker still reveals portions + grams and
      logs correctly (flow not regressed).
- [ ] `/admin` search filters the active cards; archived section unaffected.
- [ ] No database query fires on keystroke (filtering is in memory).
- [ ] `normalizeArabic` lives in one shared module, used by both places.
- [ ] Empty state shows a calm `لا فيه نتائج`.
- [ ] Search input is ≥16px and ≥44px; `grep -ri "red" app/` — nothing.

---

## Report back

1. Files created/modified and why.
2. The exact `normalizeArabic` implementation, and which Arabic forms it folds.
3. Any criterion you couldn't verify yourself.
4. Do not `git push`.

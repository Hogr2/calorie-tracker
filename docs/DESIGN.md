# DESIGN.md — calorie-tracker

> The visual system. Read this before changing anything the user can see.
> It exists so the design does not drift every time a new session starts.

---

## 1. The governing constraint

> **A meal must be logged in under 10 seconds, one-handed, without thinking.**

Every visual decision is measured against this. If a change makes the app more
beautiful but adds a tap, a scroll, or a moment of hesitation — **it is the
wrong change.**

This is the whole design brief. Everything below is downstream of it.

---

## 2. What this app is, and what it is not

The palette is inspired by a café website the developer built
(`edgecafefullweb.vercel.app`): warm beige, brown, cream, generous spacing,
soft-cornered cards, total visual calm.

**But the two products are opposites in purpose**, and copying the layout would
be a mistake:

| Café site | This app |
|---|---|
| a **showcase** — you look at it | a **tool** — you use it |
| visited once | opened **~5× a day** |
| large hero, big imagery | you want to be **done** |
| the photos are the star | **one number** is the star |
| viewed on a laptop, unhurried | used **one-handed, in a kitchen** |

**Take from it:** the colours, the spacing, the soft cards, the calm.
**Do not take:** the large hero, the big images, the long scroll, anything
decorative that sits between the user and the act of logging a meal.

A beautiful app that is annoying to use five times a day is a failed app.

---

## 3. Tone — the hard rules

This app is a **gift**, not a diet product. These rules are not stylistic
preferences; they are the reason the app exists.

- **No red. Anywhere. Ever.** Not for errors, not for validation, not for a
  high total, not for anything.
- No warning icons, no alert triangles, no exclamation marks.
- No progress bars that fill and change colour.
- No streaks, no shaming, no "you should", no corrective copy.
- A large calorie number is **information**, not a verdict. It gets no visual
  reaction whatsoever.
- Error messages are **quiet and grey** — e.g. `ما نجحت الإضافة، جرّبي مرة ثانية`.
  Never alarming.

> If a design choice makes you reach for red, stop. The answer is grey.

All copy addresses the end user in **Arabic feminine forms**.

---

## 4. Colour

Light mode. Warm, not clinical.

| Role | Intent |
|---|---|
| Background | warm cream — not white, not grey |
| Surfaces / cards | white, lifted gently off the cream |
| Text | deep warm brown — **never pure black** |
| Secondary text | muted warm grey-brown |
| Accent / primary action | amber / caramel |
| Borders | very low contrast, warm |

**Never used:** red, orange-as-warning, any saturated alert colour.

### 🔒 Settled: light mode only. No dark mode.

**Decision made. Do not revisit without an explicit instruction.**

A dark variant was built (following `prefers-color-scheme`) but **was never
requested and never tested**. It has been removed.

The reasoning:

1. **It would ship untested.** If her phone is set to dark, she would see a
   theme nobody ever looked at on a real device.
2. **It read as gloomy.** The developer's first reaction to it was that it
   looked bad — and he was right. Dark makes food look grim.
3. **The palette is built for light.** Cream, brown and amber depend on a warm
   light ground. Inverted, they lose their point.
4. **Two half-supported themes are worse than one good one.**

**Implementation rule:** no `prefers-color-scheme: dark` block anywhere. The app
renders light regardless of the device setting.

Dark mode can be added later — properly, and tested — **if she asks for it.**

### Wide screens

The app is designed for a 390px column. On a desktop monitor, a cream background
stretched edge to edge becomes a **wall of light** — harsh and unpleasant.

Make the page background slightly deeper **outside** the `max-w-md` content
column, so the column sits *on* a surface rather than flooding the screen.

**On phones nothing changes** — the column fills the viewport, so the outer tone
is never seen. This is a desktop-only correction.

---

## 5. Typography

- **`IBM Plex Sans Arabic`** via `next/font/google`, weights 400 / 500 / 700.
- The old `Geist` was a Latin face with no real Arabic support — Arabic silently
  fell back to a system font and looked poor. Do not reintroduce it.
- `dir="rtl"` and `lang="ar"` belong on the **`<html>` element** in
  `layout.tsx` — not on an inner `div`.
- **Inputs must be ≥ 16px.** Below that, iOS Safari auto-zooms on focus and the
  layout jumps. This is not a preference; it is an iOS behaviour.

---

## 6. Layout

**Mobile first. 390px is the design target** (iPhone). Desktop is an
afterthought, not the other way round.

- Content column: `max-w-md`, centred.
- **The daily total is the single visual hero.** Large (`text-6xl`), at the top,
  in its own card, with nothing competing for attention and no judgement around
  it.
- Below it: the add-meal form. Below that: today's entries.
- **No hero image. No decorative header. No long scroll.** The primary action
  should be reachable without scrolling.

---

## 7. Touch

This is used one-handed, standing, possibly with greasy fingers.

| Element | Minimum |
|---|---|
| Any tappable target | **44px** height |
| Inputs and selects | **48px** height, **16px** font |
| Portion buttons | 44px+ pills, soft amber fill when selected |

Generous spacing between tappable things. A mis-tap in a kitchen is guaranteed
otherwise.

---

## 8. Interaction rules

### Never disable a button silently

A greyed-out button with no explanation reads as **broken**. The developer
himself thought the app was broken when the add button silently disabled itself.

**The rule:** the add button is **always tappable**. Pressing it with nothing
selected shows a calm grey hint (`اختاري أكلة أولاً`), never silence.

The only acceptable disabled state is **during submission**, with a label that
explains it (`لحظة…`).

### Reset the form as one unit

After a meal is added, clear **everything together**: the food selection, the
portion buttons, the grams field, the `تقديري` marker, and any hint.

Previously the dropdown reset but the portion buttons and estimate marker stayed
behind — leaving a confusing half-state on screen.

### The `تقديري` marker

Small, grey, quiet. It marks a calorie value that is a **guess**, not a fact.

It is **not** a warning. It is not orange, not red, not an icon. It is a fact
about where the number came from — the app being honest rather than confidently
wrong.

---

## 9. ⚠️ Known issue: destructive delete

The delete button on each entry **deletes immediately, with no confirmation.**

On a phone, in a kitchen, this **will** be mis-tapped.

**Do not solve this with a confirmation dialog** — a modal every time is exactly
the kind of friction that violates §1.

**Preferred solution: undo, not confirm.** Delete instantly, then show a quiet,
non-blocking `تراجع` for a few seconds. Fast for the intentional case, forgiving
for the accidental one.

---

## 10. Checklist before calling a design change done

- [ ] Tested at **390px width**, not on a desktop browser.
- [ ] Tested on a **real phone, via the deployed URL** — not over the LAN.
      *(LAN access to the dev server is blocked by the Windows firewall, and
      more importantly it is plain HTTP: the PWA cannot install and push
      notifications cannot work without HTTPS. The deployed site is the only
      honest test surface.)*
- [ ] A meal can be logged in **under 10 seconds, one-handed**.
- [ ] Checked in **light mode only** — there is no dark mode (§4).
- [ ] `grep -ri "red" app/` finds no red classes or hex values.
- [ ] No button disables itself without an explanation.
- [ ] Every tappable target is ≥ 44px.
- [ ] Inputs are ≥ 16px (no iOS zoom on focus).
- [ ] `npm run build` passes.
- [ ] Re-read §3. It is very easy to drift back into diet-app tone without
      noticing.

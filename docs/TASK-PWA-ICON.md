# TASK: App icon + PWA setup (iPhone install, iOS 26)

> Read `CLAUDE.md` and `docs/DESIGN.md` first.
> Scope: icon + manifest + install metadata **only**. Do not touch any feature,
> query, or the internal design. Do not `git push` — the developer reviews first.

<!-- (نسخة محفوظة من مرفق المحادثة بتاريخ 2026-07-15) -->

## Goal

Right now, installing the site to the iPhone home screen shows a **pixelated
Next.js logo**, and launching it flashes a black pixelated splash. Fix both, and
make it install cleanly as a home-screen app on **iOS 26** (latest — do not
assume older-version behaviour).

Source image: `public/icon-source.png` — a warm-toned sandwich-with-dumbbell
logo that matches the app's cream/brown palette.

---

## ⚠️ Two facts that break iOS icons if missed

These are the exact traps. Verified against current (2026) guidance.

### Trap A — iOS ignores the manifest for the home-screen icon

Safari on iPhone/iPad **does not read `manifest.json` icons** for the home-screen
icon. It reads **`<link rel="apple-touch-icon">` from the HTML `<head>`**. If
that tag is missing, iOS uses a **blurry screenshot of the page** — which is
exactly the current bug. This tag is mandatory, not optional.

### Trap B — the apple-touch-icon must have NO transparency

iOS renders a **transparent** apple-touch-icon on a **black box**. The 180×180
PNG must have a **solid background** (use the app's cream, not black, not
transparent). iOS adds its own rounded corners automatically — do not pre-round
or pre-pad it. `icon-source.png` may have transparency; **flatten it onto a solid
cream background** when generating the 180×180.

---

## Steps

### 1. Generate the icon set from `public/icon-source.png`

Use `sharp` (install if needed). Produce, in `public/`:

| File | Size | Notes |
|---|---|---|
| `apple-touch-icon.png` | 180×180 | **solid cream background, no alpha** (Trap B) |
| `icon-192.png` | 192×192 | manifest, `purpose: "any"` |
| `icon-512.png` | 512×512 | manifest, `purpose: "any"` |
| `icon-512-maskable.png` | 512×512 | `purpose: "maskable"` — logo inside the inner **80% safe zone** (≈51px padding each side on 512), solid cream fill so the mask crop looks intentional |
| `favicon.ico` | 32×32 (+16) | browser tab |

Do **not** combine `any` and `maskable` on one entry — they must be **separate**
icon files/entries. Keep PNG (iOS/Android don't reliably accept SVG manifest
icons).

### 2. `public/manifest.json`

```json
{
  "name": "<Arabic name>",
  "short_name": "<short Arabic name>",
  "display": "standalone",
  "start_url": "/",
  "background_color": "<cream from DESIGN.md>",
  "theme_color": "<cream from DESIGN.md>",
  "icons": [
    { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "/icon-512-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

- `background_color` fixes the **black pixelated splash** — it must be the warm
  cream from `DESIGN.md`, never black.
- Pick a short, warm Arabic `name`/`short_name` (this is the label under the
  home-screen icon — keep it short so iOS doesn't truncate it).

### 3. Head metadata (Next.js App Router — `app/layout.tsx`)

Prefer the Next.js `metadata` export where it maps cleanly; drop to raw `<link>`
tags for anything it doesn't cover. Must end up in the rendered `<head>`:

- `<link rel="apple-touch-icon" href="/apple-touch-icon.png">` — **Trap A**, the
  single most important line. In App Router, placing
  `apple-icon.png` (180×180) in `app/` auto-emits this; either that convention
  **or** an explicit link is fine — verify the tag is actually in the rendered
  HTML.
- `<link rel="manifest" href="/manifest.json">`
- `<link rel="icon" href="/favicon.ico" sizes="32x32">`
- `<meta name="apple-mobile-web-app-capable" content="yes">`
- `<meta name="apple-mobile-web-app-status-bar-style" content="default">`
- `<meta name="apple-mobile-web-app-title" content="<short Arabic name>">`
- `<meta name="theme-color" content="<cream from DESIGN.md>">`
- **Remove** any leftover default Next.js favicon/icon (e.g. the default
  `app/favicon.ico` or `icon` if it still points at the Next.js logo).

Do not reintroduce dark mode; `theme-color` is the cream, single value.

### 4. Do not let middleware/proxy block the icons

The auth `proxy.ts`/middleware must **not** intercept or redirect:
`/manifest.json`, `/apple-touch-icon.png`, `/icon-192.png`, `/icon-512.png`,
`/icon-512-maskable.png`, `/favicon.ico`. If any of these require a session, iOS
can't fetch them and the icon silently falls back to the screenshot. Confirm they
are in the public-asset exclusions and return **200 without auth**.

---

## Verify before reporting

- [ ] `npm run build` passes.
- [ ] Rendered `<head>` actually contains the `apple-touch-icon` link (view
      source / curl the built page, don't just assume the metadata export worked).
- [ ] `apple-touch-icon.png` is exactly 180×180 and has **no alpha** (solid
      background). State how you verified this.
- [ ] `manifest.json` validates in Chrome DevTools → Application → Manifest with
      no installability errors, and `background_color`/`theme_color` are the
      cream, not black.
- [ ] All icon files + `/manifest.json` return **200 without a session** (not
      redirected to `/login` by the proxy).
- [ ] No Next.js default logo remains anywhere in the icon chain.

---

## Out of scope

No features, no design changes, no dark mode, no deployment, no `git push`.
(iOS splash-screen `apple-touch-startup-image` sets are optional and NOT required
here — the manifest `background_color` already removes the black flash. Skip them
for now.)

## Report back

1. Files created/modified.
2. How you confirmed the 180×180 has no alpha and the apple-touch-icon link is in
   the rendered head.
3. The Arabic name you chose for `name` / `short_name` / title.
4. Any check you couldn't perform yourself.

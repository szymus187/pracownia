# Pracownia: rules for agents

Offline PWA with tools for designing clothes on an iPad (Safari, added to the home screen). Vanilla HTML/CSS/JS, no build, no npm, no framework. Polish UI. Hosted on GitHub Pages. Several agents often work in this tree at the same time.

Read first:
- `ARCHITEKTURA.md`: every page, shared module API, storage-key registry, data flows, service worker, known inconsistencies.
- `DESIGN.md`: the „Arkusz” look, page template, components, copy rules.

## Privacy: this repository is public

- Never write the end user's name, any personal name, e-mail address, phone number, school name, home-directory path (Windows, macOS or Linux user folders) or device name anywhere in the repo. That covers code, comments, docs, test fixtures and commit messages. In docs she is „użytkowniczka”.
- The same applies to generated files committed to the repo or produced by the app:
  - PDF: set `Title`, `Creator` and `Producer` explicitly, and leave `Author` empty. The one exception is Portfolio, where `Author` is whatever she types.
  - ZIP, `.brushset`, `.swatches`: no comments and no paths.
  - PSD: layer names only.
  - PNG and JPEG: no text chunks or EXIF.
- Planning notes live outside the repo (`../pracownia-plany/`) and contain personal data. Never copy them in verbatim.
- No analytics, no accounts, no runtime requests to other origins (fonts, scripts, images, CDN). User data never leaves the device except through the share sheet or a download she starts.
- Before committing, run `python3 dev/prywatnosc.py --indeks`. It needs the private word list via `--slowa` or `PRACOWNIA_ZAKAZANE`. For files you generated but have not staged yet, use `--pliki`. A hit blocks the commit.

## Design

`DESIGN.md` is binding. Use `pracownia.css` classes and tokens. A page `<style>` is for tool-specific layout only.

Forbidden:
- gradients, shadows, rounded corners;
- pink fills on buttons at rest; more than one yellow (`--kreda-zolta`) per screen;
- letter-spaced ALL-CAPS eyebrow labels, „A · B · C” strings, „→” glued to buttons or links;
- one word of a heading highlighted with italic or colour; 01/02/03 numbering unless it is a real sequence;
- colours outside the tokens, emoji, auto-playing motion or entrance animations, external resources;
- an icon where a thumbnail of the real result would fit.

Also:
- Touch targets are at least 44 px (buttons 48 px).
- Canvases and previews stay white (`#fff`) in dark mode.
- Pink text under 24 px uses `--fuksja`, never `#FF2E93`.
- The accent is per device: pink or tiffany (`DESIGN.md`, „Kolor aplikacji”). Never hard-code `#FF2E93`, `#D6006E`, `#FFE1EF` and friends: CSS uses the tokens (`var(--plotno-…)` on white previews), canvases call `Kolor.plotno()` at draw time.
- The start screen rules are in `DESIGN.md` („Ekran startowy”): without scrolling, in both orientations and at 1024 × 768, the tab bar with search, „Nowy look”, the daily challenge, Plan na 30 dni, the looks (or the invitation) and the headers of the six stage columns are visible; every value comes from real data or is a drawing, never an example number. Check with `../pracownia-plany/uklad-dowody/B8/test_b8.py` after any change.

## Adding a page or a tool

1. **Template.** Copy the page template from `DESIGN.md`: charset, CSP, viewport, title, icon, manifest, apple-touch-icon, both `theme-color` metas, `pracownia.css` followed by `<script src="kolor.js">` in `<head>`, the 56 px tool bar `header.pasek` (`a.wroc`, `h1` equal to the start-screen row name, optional `.pasek-stan` and `.pasek-akcje` with the export), the first-run note `p.wstep[data-wstep="<file name>"]`, `<script src="arkusz.js">` and the two SW lines. Confirmations go through `Arkusz.potwierdz` / `Arkusz.zapytaj`, never `confirm()`, `prompt()` or `alert()`. Every `:hover` rule sits inside `@media (hover:hover)`; no text under 14 px.
2. **Exports.** Send every file through `Aplikacje.wyslijPlik(blob, name, {wznow, opis, tagi})`. That gives Teczka (history) and points for free.
   - Build the blob before the tap: either prepare it in advance or use `Aplikacje.przyciskWysylki` („Przygotowuję…”, then „Wyślij gotowy …”). Rules are in `ARCHITEKTURA.md` §7.
   - Label: „Wyślij <what>” with `data-wyslij` (`Aplikacje.etykiety()` turns it into „Pobierz …” where there is no share sheet); toast `Aplikacje.komunikat(wynik, 'PNG')`. „Zapisz” only for saving inside Pracownia. Verb table in `DESIGN.md`, „Teksty”.
   - Pass `wznow` (a same-origin URL that reopens the tool in the same state) when the state fits in a URL.
   - The integrator adds the tool to `NARZEDZIA`, and to `PUNKTY` if it should earn points, in `aplikacje.js`.
3. **Storage.**
   - Prefix every localStorage key and IndexedDB database with `pracownia-`, so `kopia.js` backs it up automatically.
   - Open IndexedDB with an explicit version. Store binary data as `{buf: ArrayBuffer, typ}`, never as a Blob.
   - Give records a time field (`zmiana` or `kiedy`) so the backup merge can tell which copy is newer.
   - Wrap every localStorage access in try/catch.
   - Add the key or database to the registry in `ARCHITEKTURA.md` §2, and its display name to `NAZWY_KLUCZY` / `NAZWY_BAZ` in `kopia.js`.
4. **Shared modules before new code.** Use `swatches.js` (palettes, ZIP STORE, CRC-32), `psd.js`, `wklej.js`, `pomiary-store.js`, `kolory-nazwy.js` and `postepy.js` instead of writing another ZIP, PDF-encoding or colour helper. API reference is in `ARCHITEKTURA.md` §4.
5. **Offline.**
   - Track the new file in git first, so `git ls-files` sees it.
   - Then run `python3 dev/zbuduj_sw.py --pisz`. It rewrites `PLIKI` in `sw.js` (one file per line) and leaves `WERSJA` alone; `python3 dev/zbuduj_sw.py` only checks.
   - Never bump `WERSJA` on a feature branch. The integrator runs `python3 dev/zbuduj_sw.py --wydanie` once, right before pushing to main; the `dev/hooks/pre-push` hook refuses a push to main without it. If `sw.js` conflicts in a merge, take either side and rerun `--pisz`.
   - A file listed in `PLIKI` but missing on the server breaks the whole offline install.
   - Pages that are not part of the app (demos, test pages) must not be precached or linked.
6. **Links.** Run `python3 dev/sprawdz_linki.py`. Every local `href`, `src`, `fetch`, `import` and cross-page anchor must point at a tracked file.
7. **Start-screen entry.** Do not add it yourself. Write an integration note `../pracownia-plany/<tool>-integracja.md` with the exact entry (stage column in `ETAPY`, pictogram id, search row in `NARZEDZIA` with a ≤60-character description, formats PNG/PDF/PSD/SVG only and search synonyms for `data-szukaj`), the `sw.js` / `aplikacje.js` / `kopia.js` entries, and any `index.html` script. The integrator adds it (rows are generated by `../pracownia-plany/uklad-dowody/B8/buduj_index.py`).
8. **Tests and evidence.** See Testing below. Then update `ARCHITEKTURA.md` (page table, registry, flows) in the same change.

## Commits and shared files

- Commit only when asked. Branch first if you are on the default branch and the task calls for a PR.
- Several agents share one working tree:
  - Stage explicit paths only: `git add path/a path/b`. Never `git add -A`, `git add .` or `git commit -a`.
  - Never run `git stash`, `git reset --hard`, `git checkout -- .`, `git clean`, or rebase or amend commits you did not make.
  - Never revert or reformat a file you did not change. Check `git status` and `git diff --cached` before committing.
- Untracked scratch files (e.g. `formy-fs-demo.html`) are not yours to commit or delete.
- **Integrator only:** `index.html`, `ostatnie.js`, `sw.js`, `pracownia.css`, `arkusz.js`, `DESIGN.md`, `manifest.webmanifest`, and the shared tables in `aplikacje.js` (`NARZEDZIA`, `PUNKTY`) and `kopia.js` (`PRZEDROSTKI`, `NAZWY_*`, `BAZY_ZNANE`). Feature agents propose these changes in an integration note. A page needs a shared class? Use a local `<style>` and propose it in the note; do not write local `[hidden]` rules, menu `stopPropagation` hacks or scripts that grey out black buttons during a confirmation (the system does all three).
- Commit messages are in Polish: one sentence describing the user-visible change, like the existing `git log`.
- If a pre-commit hook exists (`dev/`), never bypass it with `--no-verify`. Fix what it reports.

## Testing

- Use Python Playwright, Chromium **and** WebKit, at viewports 1180×820 and 820×1180, in light and dark (`color_scheme`).
- Start your own server inside the test and stop it at the end:
  - `ThreadingHTTPServer` on a free port, serving the repo with `Cache-Control: no-store`;
  - never reuse another agent's port or a long-running server.
- Use `service_workers="block"` for page tests. Test `sw.js` separately (install succeeds, offline reload works).
- Fail on any `console.error` or `pageerror`.
- Share sheet:
  - exercise the download path with an init script that removes `navigator.share` / `canShare`;
  - exercise the share path with a stubbed `canShare` / `share`;
  - check that the toast is silent after a cancelled share (`AbortError`).
- Keep test scripts and screenshots in `../pracownia-plany/<tool>-dowody/`, never in the repo. If `dev/test_dym.py` exists, run it before committing.
- Desktop engines do not reproduce iPad Safari. List every device-only behaviour as **unverified on iPad** in your report instead of claiming it works:
  - share sheet and „Zapisz w Plikach”;
  - import into Procreate, Goodnotes or Affinity;
  - clipboard paste from Procreate, Apple Pencil input;
  - canvas memory and size limits;
  - storage eviction and `persist()`;
  - iCloud file picker, camera `capture`, URL schemes, standalone mode.

## Copy (Polish UI)

- Sentence case („Tabela rozmiarów”), informal „ty”, factual, no exclamation marks, no apologies.
- Buttons use plain imperative verbs: „Wyślij PNG”, „Dodaj rysunek”, never „OK” or „Zatwierdź”. The toast echoes the same verb: „Wysłano PNG”. Touch is „Dotknij”, never „Stuknij” or „Kliknij”.
- The same action has the same name everywhere.
- An error says what happened and how to fix it. An empty state invites the next step („Najpierw wybierz zdjęcie.”).
- Start-screen description: one sentence of up to about 60 characters saying what you get.

## Known device pitfalls (details in `ARCHITEKTURA.md` §7)

- Call `navigator.share` synchronously in the tap with a prebuilt blob. After any `await`, Safari rejects it and `wyslijPlik` silently downloads instead.
- `Aplikacje.wyslij` returns `true` on cancel. Check `Aplikacje.ostatniWynik === 'anulowano'`.
- Canvas limit is 16,777,216 px per canvas (A3 at 300 dpi does not fit). Oversized canvases fail silently (`toBlob` gives `null`). Size them down first and free them after use (`width = height = 0`).
- `drawImage` with a source rect: clamp the rect to the image bounds, or WebKit draws nothing. See `rysujWycinek` in `portfolio.html`.
- Load fonts with `FontFace` / `document.fonts.load` before drawing canvas text. SVG used as an `<img>` cannot see page fonts.
- IndexedDB: store ArrayBuffer, not Blob. localStorage can throw.
- iOS greys out files in the picker when `accept` lists an unknown extension.
- `input[type=color]` fires `input`/`change` on every move in the system picker, so an „add colour” field must add one swatch per opening: `click` starts a session, the first `change` adds, later events only update that swatch (`kolorZPola` in `moodboard.html`, `kolekcja.html`, `portfolio.html`, `narzedzia-paleta.js`).
- Polish letters in PDFs use Helvetica with a `/Differences` encoding. Reuse an existing implementation, do not write a fourth one.

# Spike: herdr-architect on Herdr app 0.1.21

Date: 2026-12-11. Herdr app 0.1.21, hc 0.1.23, macOS. Spike mod: `spike/mod/architect-spike/`.
Raw evidence log written by the mod: `spike/tmp/evidence.log` (gitignored). Screenshots: `spike/shots/`.

**D2 status:** this file had a D2-less first pass. A second pass, after the user installed d2 0.11.0
(`/opt/homebrew/bin/d2`), replaced question 3 with real D2 output and added sections B–G. The proxy SVG
(`spike/samples/proxy-arch.svg`) from the first pass is now only historical. Second-pass shots are numbered 20–41.

**Recommended renderer, in one line:** run `d2` with `--font-regular/--font-bold/--font-italic/--font-semibold` pointing at
a static macOS system TTF (Arial in this spike), strip the embedded `@font-face` and rename the font family to that same font,
then show the SVG with `image()`. Use a PNG from rsvg-convert only for zoom, and strip d2's label masks first. Details in B and F.

## 1. Dev loop: symlink or copy

**Verdict: works with a caveat. A symlink loads but never hot-reloads, so use a real copy and a sync script.**

- A symlink `~/.config/herdr-app/mods/architect-spike -> <repo>/spike/mod/architect-spike` loads, passes
  `herdr-app check` and opens (shots 01, 02).
- Editing `main.js` through the symlink did **not** reload the mod. A visible marker (`[build B]`)
  never appeared, and no new `INIT` line was logged (`spike/tmp/reload-symlink.png`).
- With a real folder (rsync copy), the same edit reloaded within ~2.5 s (`[build C]`). The reload
  **wipes instance state**: `counter` went from 3 to 0 and `init` ran again (`spike/tmp/reload-copy.png`).
  Hidden copies (a tab in the background) reload too.
- `herdr-app check` writes `jsconfig.json` and `gpui-kit.d.ts` (830 KB) into the checked folder, including
  the repo source folder. Both are now in `.gitignore`.
- Recommended: keep the source in the repo and copy it with `spike/sync.sh` (rsync --delete, then `herdr-app check`).
  The real-folder test used this same `rsync` step. The script file itself was written afterwards and never run.

## 2. Opening as a tab or a split, and learning where it was opened from

**Verdict: works. The mod gets no automatic origin, so the opener must pass it in props.**

- CLI full tab (verified): `herdr-app do tab.new --name architect --mod architect-spike --props '{"section":"images"}'`
  prints `{space, tab, pane}`.
- CLI split (verified): `herdr-app do pane.split --direction right --pane <pane> --mod architect-spike --props '{...}'`
  prints `{pane}` (shot 14, right pane, `origin: cli-split`).
- From a mod (verified for tab.new): `run("tab.new", {name, mod, props, focus: false})`. Its copy shows
  `props().origin === "mod-tab.new"`. `run("pane.split", {direction, pane, mod, props})` was written but not executed.
- Origin facts:
  - `props()` is exactly what the opener passed. It survives hot reloads and is saved with the tab.
  - `focused()` read in `init` returned the origin terminal (`t1kc`, its pane and cwd) only on the first CLI open.
    After a hot reload, or for a `focus: false` tab (its copy only starts when first shown), `init` reads
    whatever is focused at that moment: the spike tab itself, or the user's current pane (evidence log, lines `INIT`).
  - `panes()` did not list the mod's own pane during the first `init` (`myPanes=[]`). It did list it later.
- Recommended: whoever opens the view passes `{originTerminal: $HC_TERMINAL_ID, originTab, cwd, plan}` in props.
  The agent's shell has `HC_TERMINAL_ID`; `herdr-app --skill` notes it is a terminal, not a pane id.
  Fallback: `agents().filter(a => a.tab === props().originTab)`.
- Driving a mod from outside: `herdr-app do architect-spike.<cmd>` delivers `<cmd>` to `nextCommand()`.
  It reaches **shown copies only**. Commands sent while the tab was hidden produced no log line.
  It reaches **every** shown copy: with two copies on screen, one `newtab` command opened two tabs.

## 3. Rendering D2 (A: fidelity per diagram type)

**Verdict: works, but only once the font problem is fixed as described in B.** Untouched D2 output loses its fonts
(serif fallback, no bold) both in `image()` and in rsvg-convert.

Samples in `spike/samples/`: `01-nested-containers` (imports `styles.d2`), `02-sequence`, `03-sql-table`, `05-elk`,
`06-dark-theme` (theme 200), `07-sketch`, `08-herdr-theme`, `09-large`, `10-features`, `fonttest`.
All rendered with d2 0.11.0, exit code 0.

| Diagram | SVG via `image()` | PNG via rsvg-convert `-z 2` | Shot |
|---|---|---|---|
| nested containers + imported classes | correct: containers, cylinder, queue, dashed edges, status classes | same as the SVG | 30 |
| sequence diagram | lifelines, self-message, labels all correct; small at fit width (748 px wide) | same | 31 |
| sql_table | header row, types, PK/FK constraints, FK arrow all correct | same | 31 |
| ELK layout | correct, orthogonal routing (`vars.d2-config.layout-engine: elk`) | same | 32, 33 |
| dark theme 200 (Dark Mauve) | correct | same | 32, 33 |
| sketch mode | hand-drawn strokes and hachure fill render | same | 32, 33 |

- With the Arial route (B3), SVG and PNG looked the same at 1x (crop `spike/tmp/crisp1x.png`).
  They differ only when zoomed (F).
- Untouched D2 SVG (embedded woff2 `@font-face` named `d2-<hash>-font-regular`):
  - `image()`: falls back to a **serif** font and **drops bold**.
  - rsvg-convert: falls back to a sans font and also drops bold.
- Paths: `image()` only loads files under `~/.config/herdr-app`. A symlink in there pointing at the worktree works.
  The second pass used `data/architect-spike/proj -> spike/tmp` throughout.
- d2's own PNG export was not tried. It needs a headless browser, which d2 would download, and no install beyond d2 was approved.
- d2 compile time per diagram: 48–90 ms with the default fonts, 104–208 ms with `--font-*` flags (loading the TTFs).
  Each run is a new process, so there is no cold/warm difference worth measuring.
  rsvg `-z 2`: 250–550 ms for normal diagrams. Large diagrams cost far more (F).
- Warning seen: `theme-id` is deprecated in 0.11; use `theme`.

## 4. Live refresh

**Verdict: works with a caveat. The view updates only when the file name changes.**

- `image()` caches by path. Overwriting `data/architect-spike/live.png` kept showing version 1 after versions 2 and 3
  were written, and after the mod reloaded (shots 04, 05, cell 1). A cached image kept showing after its file was deleted.
- A new name per render (`live-<n>.png`) updated at once (shots 03–05, cell 2), also through the symlink (cell 5).
- Writing a PNG into the mod's own real folder (`mods/architect-spike/gen/live.png`) **reloads the mod and loses its state**.
  `INIT` was logged after each write, and the render that wrote the file never finished.
  Writing under `data/` did not reload it: the counter stayed at 2 over three renders.
- Recommended: render to content-hashed names (`<sha>.png`) in a renders folder outside `mods/`
  (`data/<mod>/renders/`, or a symlink to the worktree's `.architect/renders/`), prune old files,
  and keep anything that must survive a reload in props or localStorage.

- **Re-checked with real D2 (second pass):** the mod watches `<worktree>/.architect/`, runs
  `exec("d2", [...fontFlags, "plan.d2", tmp.svg])`, rewrites the fonts in JS and writes `live-<n>.svg` with `writeTextFile`
  through the `data/` symlink. It then shows the new name.
  - From file edit to new image on screen: 410 ms and 469 ms (150 ms debounce, ~120 ms d2, rest watch and write).
  - In-memory state survived: `counter` stayed 2 over three renders. Log lines `LIVE n=…` in the evidence log; shots 40, 41.
  - `writeTextFile` through a symlink inside the app folder to a path outside it works.

## 5. Watching

**Verdict: works.**

- `watchFolder` on `<repo>/.architect` (a dot folder in a git repo) and on `spike/tmp/watch` both fired.
- Latency from the start of a shell write to the promise resolving: 221, 180, 111 and 65 ms. This includes spawning `sh`.
- It kept firing while the tab was hidden.
- One write gave two events 154 ms apart, so coalesce events (about 150–250 ms).
- Not tested: a worktree under `~/.herdr/worktrees`, a gitignored folder (AGENTS.md says macOS watches ignored folders too),
  and remote machines (`watchFolder` is local only, per the docs).

## 6. hc send

**Verdict: works. It submits, and it uses paste mode on its own when the program asked for it.**

Tested on my own scratch terminals running `cat -v` in raw mode (`--no-parent --no-notify`), killed and removed afterwards:

- Without bracketed paste: `hello^M`. The text arrives as typed, then CR (Enter).
- Multi-line text: the newlines inside arrive as **LF**, not CR, so they do not submit line by line. One CR comes at the end.
- Target with bracketed paste on (`ESC[?2004h`): `^[[200~line1\nline2...^[[201~^M`. hc wraps the text in paste markers by itself.
- No shell expansion: `$HOME` and backticks arrived literally.
- 400 lines / ~18 KB arrived intact in 299 ms.
- From the mod: `hc(["send", "--json", addr, text])` gave code 0 in 216 ms. Output for a plain program: `{"started":null,"status":null,"turn":0}`.
- From `hc send --help` and `hc --skill`, not tested: it waits while the person has an unfinished draft
  (up to 60 s, `draft_wait`), it refuses a `blocked` target unless `--force`, `--if idle|working` only types in that state,
  and `--wait` waits for the turn it starts.
- Not tested against Claude Code itself: I did not send to any terminal I had not started. Claude Code is expected to enable
  bracketed paste, which would make a multi-line comment one message.
- Targeting: `props().originTerminal` (see 2). Check `agents()` status before sending, so a `blocked` agent is not forced.

## 7. Click regions over the image

**Verdict: works for placement. A real pointer click was not tested.**

- Node boxes come from the SVG with `readTextFile` plus a regex on `<g class="<base64 id>"><g class="shape"><rect x y width height>`, then `atob`.
  The parsed result is logged as `PARSED` in the evidence log.
- Each box becomes an `.absolute().left((x - vb.x) * s).top((y - vb.y) * s).w(w * s).h(h * s)` child inside a `.relative()` box
  of the image's displayed size, where `s = displayedWidth / viewBox.width`.
- Shot 07: the selected overlay sits exactly on `api` at scale 0.952.
- Not tested:
  - A real `on_click`. Pointer automation on the person's display is off limits, so selection was set through a command
    that changes the same state. The `on_click` and `on_hover` handlers pass `check`.
  - Non-rect shapes (the cylinder is a path, so the parser skipped it).
  - D2's real SVG structure.
  - The 1 MiB `readTextFile` limit against D2 SVGs with embedded fonts.

- **Re-checked with real D2 SVGs:** see E. The first-pass regex is too narrow for real d2 output:
  - The group class carries extra classes (`class="<b64> service changed"`).
  - `opacity` arrives as a `style` attribute on the group.
  - Ids are HTML-escaped before base64 (`-&gt;`).
  - The `<mask>` sits after the last group.

  The parser in `spike/mod/architect-spike/d2hits.js` handles all four, and its placement is verified in shots 35 and 36.
  A real pointer click is still not tested.

## 8. Text: markdown, selection, comment input

**Verdict: rendering works. Selection and typing were not tested.**

- `TextView.markdown` rendered the heading, numbered list, blockquote, table and fenced code with its language label (shot 10).
  `highlight_range` painted the right span (the first "worker").
  Bold and italic did not look clearly different from plain text in the screenshot. Check by eye.
- `on_selection_change` (range and position) was not tested, because it needs a mouse drag.
- A `Textarea` in an `openOverlay({kind: "dialog"})` from the same mod (`props.kind = "comment"`) renders,
  and a multi-line `set_value` shows correctly (shot 11). `focus()` was called. Typing was not tested (no key automation).
  The `popup` placed at a selection position was not tested either.

## 9. Zoom and pan

**Verdict: works with a caveat.**

- An absolutely placed `image()` in an `overflow_hidden` viewport, with scale and offset in state, draws correctly (shots 08, 09, 12).
- `on_scroll_wheel` (pan, or zoom with ctrl/cmd) and `on_pinch` are wired. Their event shapes are in `gpui-kit.d.ts`
  (`delta`, `local_position`, `touch_phase`). Real gestures were not tested.
- The image goes blurry past its own resolution, so re-render at a higher `-z` once the zoom settles (or pre-render 3–4x).
- Every `cx.notify()` redraws the whole window, so updating on every gesture event at 60 Hz has a cost I did not measure. Throttle it.

- **Re-checked with real D2 output (F, shot 37):**
  - At 2x zoom, `image()` of the SVG is soft: it is rasterised at its own size.
  - PNG `-z 2` is slightly soft at 2x; PNG `-z 4` is crisp.
  - Large diagrams cannot simply be pre-rendered at a high scale (F).

## 10. AGENTS.md constraints that shape the product

- `exec` timeout: 30 s by default, at most 600 s. Pass `timeout` for big ELK renders. Output is capped at 8 MiB.
- `close(cx)` gets at most 250 ms (shared across copies on quit). Do no render work at close.
- Redraw cost: every mod redraw redraws the whole window. No timer-driven animation: use `.frames`, `.spin`, `.loop`.
  Gate polling on `window()?.visible`.
- Never keep a `cx`. No `setTimeout` (use `cx.timer`), no top-level `await`. Module scope is shared by copies.
- `init()` runs for real during `herdr-app check`: guard side effects with `checking()`.
- Commands from keys or `herdr-app do <mod>.<cmd>` reach shown copies only, and all of them.
- Keyboard: text states take the keyboard with `focus()` and give it back with `blur()`.
  A pane mod needs `"focusable": true` to be reached with `pane.go`.
- `readTextFile` reads at most 1 MiB. `writeTextFile` needs the previous content (compare-and-swap).
  Writes through `fs` are limited to `~/.config/herdr-app`. `exec` can write anywhere.
- `watchFolder`: at most 64 folders with pending watches. Idle watches can be reclaimed, so reload when (re)starting one.
  Cancel the handle when the folder is no longer shown.
- Shipped mods and layouts are read-only, and edited copies are moved aside on start. Put personal notes in `AGENTS.local.md`.
- Sharing (herdr.dev/mods) expects `RECIPE.md` plus `preview.png`, and asks you to say when a mod runs programs or reads files outside its folder.

## B. Fonts: the main risk

**Answer: the only route that gave correct text was 3, measuring and drawing with the same installed font.** That means:

1. `d2 --font-regular /System/Library/Fonts/Supplemental/Arial.ttf --font-bold ".../Arial Bold.ttf" --font-italic ".../Arial Italic.ttf" --font-semibold ".../Arial Bold.ttf"`
   (plus `--font-mono` with Courier New if code is used).
2. Post-process the SVG: delete every `@font-face{…}` block, and replace `font-family:d2-<n>-font-regular|bold|semibold|italic`
   with `font-family:"Arial"` plus `font-weight:bold`, `font-weight:600` or `font-style:italic`. That is six regex replacements, about 1 ms.
3. Show the result with `image()`, or send it to rsvg-convert.

Every label fits its box, bold and italic are right, and Markdown inline runs are spaced correctly (shots 23, 24, 22).

What each route did on `samples/fonttest.d2` (long labels, WWW/iii widths, a Markdown node):

| Route | `image()` SVG | rsvg PNG |
|---|---|---|
| 1. untouched | serif fallback, **bold lost**, `WWW…` label spills out of its box | sans fallback, bold lost, same overflow |
| 2. strip `@font-face` and rename to an installed font (Helvetica Neue) | bold back, but `WWW…` overflows, and Markdown runs collide ("Some**bold** and*italic*") because d2 places each run at measured x offsets | same |
| 2. rename to **Geist** (the Herdr UI font) | **does not work**: GPUI's SVG renderer cannot see Herdr's bundled Geist and falls back to serif | rsvg falls back too |
| **3. d2 measures with Arial TTF + rename to Arial** | **correct** | **correct** |
| 4a. d2's default font (Source Sans Pro) via a private `FONTCONFIG_FILE` for rsvg | n/a | **does not work**: the only Source Sans Pro TTF on this Mac (Android SDK copy) has a corrupt family name, and rsvg on macOS draws the text with a system sans font even with the alias in place |

- Cost of route 3: d2 takes ~120 ms instead of ~55 ms (loading the TTFs). The SVG gets smaller (no embedded woff2: 7.5 KB vs 12.8 KB).
  No install is needed: `/System/Library/Fonts/Supplemental/` ships static TTFs with macOS
  (Arial, Verdana, Tahoma, Trebuchet MS, Georgia, Courier New).
- Not possible with what is installed:
  - Helvetica Neue and SF Pro are `.ttc` or variable fonts, and d2's flags take one `.ttf` each.
  - Geist and Inter have no TTF on this Mac. Herdr ships Geist but not as a file.
  - Matching the Herdr UI font would mean bundling a static Geist or Inter TTF with the mod and passing it to d2. GPUI would then also need to know
    that family for `image()` SVGs. That is untested: AGENTS.md says fonts in a mod's `fonts/` folder load "at start and on the next look change",
    and I could not restart the app or change the user's look to try it. A PNG via rsvg would also need the font installed.
- No d2 flag avoids embedding, and d2 has no text-to-path output. No text-to-path tool is installed.
- Herdr theme colours with route 3: shot 34.

## C. Theming to match Herdr

**Verdict: works.** Shot 34 uses the user's current theme (`ink`: background `#111720`, accent `#91b6ee`), read from `theme()` in the mod.

- d2 themes: light 0–8, 100–105, 300–303; dark 200 (Dark Mauve) and 201. `--dark-theme` only works through a CSS media query,
  which a static renderer does not evaluate, so pick the theme yourself from `settings().dark`.
- `vars: { d2-config: { theme: 200, theme-overrides: { N1…N7, B1…B6, AA2/AA4/AA5, AB4/AB5 } } }` maps the palette.
  Mapping used:
  - N1 = foreground, N2 = muted, N3 = dim, N4 = border, N5 = raised, N6 = popover, N7 = background.
  - B1/B2 = accent, B4/B5/B6 = raised/popover/canvas.

  The result matches the panel (shot 34).
- **The `vars` block can live in the imported style file** (`spike/mod/architect-spike/d2/herdr.d2`), and the importing plan picks it up.
  So the mod can generate `herdr.d2` from `theme()` (and regenerate it when the theme changes), and plan files never mention colours.
- The legend (`vars.d2-legend`) ignores the theme: white box, black swatches (shot 39). See G.

## D. Change-status vocabulary and imports

**Verdict: works.**

- One shared file defines kinds (`service`, `store` = cylinder, `queue`, `person`) and statuses (`new`, `changed`, `removed`, `unchanged`).
  Plan authors write `{class: [service; new]}` on a node, or `{class: new}` on an edge (shot 34).
- Status classes must be theme-aware. First-pass dark fills on a light theme made labels unreadable (shots 20, 30).
  The working version sets stroke and `font-color` only from theme colours: green / yellow / red, `removed` adds `stroke-dash: 4` and `opacity: 0.6`.
- The applied classes reach the SVG: `<g class="<b64 id> service changed">`. So hit regions can read a node's status without reading the `.d2` file.
- Imports from a project worktree to the mod's style file:
  - Relative works: `...@../../../mod/architect-spike/d2/herdr`.
  - **Absolute works**: `...@/Users/…/mod/architect-spike/d2/herdr`.
  - Both were rendered from `spike/tmp/wt/.architect/plan-*.d2`.
  - The import path goes without `.d2`, and `--allow-local-files` is on by default.

  Recommended: an absolute import of a file the mod writes under its data folder, or let the mod inject the import line itself when rendering.

## E. Node hit regions from real D2 SVG

**Verdict: works for shapes, connections and sequence messages. Connection boxes are coarse.**

- Structure in d2 0.11 SVG:
  - Every object is a `<g class="<base64(id)>[ applied classes…]"[ style='opacity:…']>`. The base64 decodes to the D2 path with HTML entities (`-&gt;`).
  - Shape geometry is the first element inside `<g class="shape">` (rect, path for cylinder/queue/person, svg for Markdown).
  - Connections look like `(a -> b)[0]` or `container.(a -> b)[0]`, drawn as `path.connection`, with an `edge-label-wash` rect for the label.
  - Sequence lifelines are `(agent -- )[0]`. Messages are ordinary connections `(agent -> mod)[0]`, a self-message is `(mod -> mod)[0]`.
  - Coordinates live in the inner `<svg viewBox="minX minY W H">`. Display position = `(x - minX) * displayWidth / W`.
- `spike/mod/architect-spike/d2hits.js` (~70 lines) parses a real SVG in 1–5 ms inside the mod.
  The plan gives 14 objects: 8 shapes (including the container and the person) and 6 connections.
  The sequence diagram gives 3 actors, 3 lifelines and 4 messages. Overlays line up (shots 35, 36). The selected edge and message are red.
- Caveats:
  - A curved connection's box includes its Bézier control points, so it is larger than the line and overlaps nodes.
    Hit-test on the label rect, or on distance to the flattened path, rather than the box.
  - Horizontal messages have zero height, so pad them (±6 px used).
  - A container's box excludes its label above.
- Better source than the SVG: none found in the CLI.
  - `d2 validate --json` gives diagnostics only.
  - There is no layout or JSON export command. `d2 serve` renders the same formats.
  - Multi-board output writes a `.d2-board-output-manifest-v1.json` (paths and sha256 only).

  SVG parsing is the practical source. A Go helper using d2's library could emit JSON, but that means building and shipping a binary (not tried).

## F. Sharpness, zoom, file sizes, render times

- Recommended scale: rsvg `-z 2` for the fit-to-panel view on a Retina screen. A display scale of 2 is assumed from the 2x screenshots; Herdr's scale factor was not read.
  Re-render at `-z 4` when the user zooms to ≥1.5x (shot 37: `-z 4` crisp at 2x, `-z 2` soft, SVG softest).
  An `image()` SVG is fine up to 1x display.
- Plan diagram (1557×727), rsvg time and PNG size by scale:

  | Scale | Time | PNG size |
  |---|---|---|
  | `-z 1` | 388 ms | 62 KB |
  | `-z 2` | 520 ms | 140 KB |
  | `-z 3` | 809 ms | 223 KB |
  | `-z 4` | 1221 ms | 313 KB |

  d2 with Arial flags takes 126–188 ms. The SVG is 8 KB.
- Large diagram (`09-large.d2`: 8 containers × 8 nodes, 77 labelled edges; 4287×3223 with dagre, 2130×13941 with ELK):
  - d2: 119–208 ms, SVG 67–70 KB.
  - **rsvg `-z 2`: 18.2 s (dagre) and 39.4 s (ELK), PNG 1.0–1.4 MB.** The cost is d2's label `mask`:
    - Stripping the `mask="url(…)"` attributes brings dagre `-z 2` down to **1.6 s**.
    - The labels still have their `edge-label-wash` background, so the visual difference is small (shot 38 compares them).
  - `image()` of the same masked SVG appeared within 1 s, and the app stayed responsive (`herdr-app status` 44 ms).
  - A full PNG at `-z 4` of 4287×3223 would be 17148×12892 px. Do not pre-render big boards at high scale:
    render the visible region only, or cap the scale. rsvg-convert's region options were not tested.
- Cold vs warm: d2 is a fresh process each run and showed no warm-up effect (first plan run 188 ms, then 128 and 126 ms).
  rsvg also showed none.

## G. D2 0.11 features for plan authors

Rendered in `samples/10-features.d2` (shot 39; Arial route, Herdr theme):

| Feature | Result in Herdr | Advice |
|---|---|---|
| layers / scenarios / steps | d2 writes a folder: `index.svg`, `layers/<n>.svg`, `scenarios/<n>.svg`, `steps/<n>.svg`, plus a manifest. Each renders correctly | expose as tabs or a board picker in the mod. Steps and scenarios are good for "before/after" |
| grid (`grid-columns`) | correct | allow |
| `near: top-center` / `bottom-right` on text shapes | correct (title, note) | allow (titles, notes) |
| Markdown in nodes | correct with route 3 (heading, bold, list, inline code) | allow |
| icons (`icon:` + `shape: image`, local file) | embedded as a data URI, renders | allow local icons; remote icon URLs need network at render time |
| tooltip / link | d2 draws a link and an info glyph on the node. The tooltip text is only an SVG `<title>`, the link an `<a href>`. **Neither works inside `image()`** | the mod can read them from the SVG (next to the hit regions) and show its own tooltip and open link |
| legend (`vars.d2-legend`) | renders as a **white box with black swatches** that ignores the theme and the class colours | forbid; draw the legend in the mod instead |
| sketch | renders in both routes | allow as an option |
| ELK | renders; much taller for this large sample | offer, but dagre is the default |
| animated / multi-board SVG (`--animate-interval`), video, gif | not tried | forbid in plans; Herdr shows a static frame at best |

Also likely to render badly in Herdr: any remote images or icons (network at render time, not tried), and very large single boards
(the rsvg time in F). Suggest splitting large plans into layers.

## Surprises

1. A symlinked mod loads but never hot-reloads.
2. Writing any file inside the mod's own real folder hot-reloads it and wipes its state, generated PNGs included.
3. `image()` caches by path, even after the file changes or is deleted.
4. `image()` silently draws nothing for absolute paths or `../` paths. A symlink inside the app folder does work.
5. Embedded `@font-face` fonts are ignored by GPUI's SVG loader and by rsvg-convert.
6. An SVG is not re-rasterised when shown larger.
7. One `<mod>.<cmd>` goes to every shown copy.
8. `focused()` in `init` only tells you the origin on the very first open.
9. D2 text measured with one font and drawn with another breaks Markdown inline spacing as well as box fit.
   Only measure-and-draw with the same static TTF fixes both.
10. Herdr's own UI font (Geist) is not visible to the SVG renderer inside `image()`.
11. rsvg-convert spends 90% of its time on d2's label masks for large diagrams (18 s down to 1.6 s without them).
12. d2 HTML-escapes ids before base64-encoding them into the SVG class.
13. The `vars.d2-config` theme overrides work from an imported file.

## Open risks

- Fonts:
  - Arial is a fallback choice, not the Herdr look.
  - Matching Geist or Inter means shipping a static TTF with the mod, and making GPUI's SVG renderer see it (fonts in `fonts/`, untested),
    or showing the rsvg PNG with that font installed. Both are untested.
- Large boards: rsvg time (strip masks), and memory for high-scale PNGs. Region rendering is untested.
- Real input was never exercised: clicks, hover, text selection, typing in the comment box, wheel and pinch.
  A manual 5-minute pass in the spike mod covers them.
- `hc send` to a live Claude Code session: bracketed paste and the draft wait are expected, not observed.
- Image cache growth: every render is a new file and cached image. How long Herdr keeps old ones in memory is unknown.
- d2's PNG export (headless browser) is untested. It is not needed with route 3.

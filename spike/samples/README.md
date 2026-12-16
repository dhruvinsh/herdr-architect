# Spike samples

Rendered with d2 0.11.0 during the spike (second pass). See docs/internal/SPIKE.md sections 3 and B–G.

- `styles.d2`: first-pass shared classes (fills that only suit a dark background). The theme-aware version is
  `../mod/architect-spike/d2/herdr.d2` (Herdr "ink" theme overrides, kinds and status classes).
- `01-nested-containers`, `02-sequence`, `03-sql-table`, `05-elk`, `06-dark-theme`, `07-sketch`, `08-herdr-theme`:
  the diagram types compared in shots 30–33.
- `fonttest.d2`: the label-width and Markdown test for the font routes (shots 22–24).
- `09-large.d2`: the timing and mask test (F).
- `10-features.d2`: boards, grid, near, Markdown, icon, tooltip, link and legend (G). It uses `icons/agent.svg`.
- `proxy-arch*.svg/png`: first-pass hand-made stand-in for D2 output, kept for history.

The recommended render command is

    d2 --omit-version --font-regular /System/Library/Fonts/Supplemental/Arial.ttf \
       --font-bold "/System/Library/Fonts/Supplemental/Arial Bold.ttf" \
       --font-italic "/System/Library/Fonts/Supplemental/Arial Italic.ttf" \
       --font-semibold "/System/Library/Fonts/Supplemental/Arial Bold.ttf" plan.d2 out.svg

followed by stripping `@font-face` and renaming the `d2-*-font-*` families to Arial (see `rewriteFonts` in SPIKE.md B).

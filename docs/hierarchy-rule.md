# Accadon hierarchy rule

The single base rule for every Accadon screen. One ranked ladder, eleven levels. Every element belongs to exactly one level. If an element does not fit a level, the element is wrong, not the ladder.

**Sources, and nothing else.** The approved kit (`webellzinnovation.github.io/Accadon/ui-kit.html`, 2026-12-05), the live token layer (`src/kit-tokens.css` plus the UR layer at the end of `src/roam-theme.css`), and his spec sheet of 2026-12-15 (type scale, spacing scale, radius by class). No new size, weight, colour or step is introduced here. Where the kit states a different number than the level needs, the row is marked **proposed** and uses the nearest existing step.

## 1. The ladder

| # | Level | Size | Role and weight | Colour | Space above | Space below | It is |
|---|---|---|---|---|---|---|---|
| 1 | Page title | 44 | display 800, uppercase, -0.01em | black `#111111` | 0 | 12 (md) | the name of the screen |
| 2 | Section heading | 34 | display 800, uppercase, -0.01em | black `#111111` | 40 (3xl) | 16 (lg) | opens a section |
| 3 | Panel heading | 24 | display 800, uppercase, -0.01em | black `#111111` | 32 (2xl) | 12 (md) | opens a card or panel |
| 4 | Group heading | 20 | display 800, uppercase, -0.01em | black `#111111` | 24 (xl) | 8 (sm) | opens a group inside a panel |
| 5 | Eyebrow | 12 | mono 700, uppercase, 0.06em (**proposed** weight) | muted `#475569` (**proposed** colour) | 16 (lg) | 8 (sm) | the group marker above a heading |
| 6 | Label | 14 | sans 500 | muted `#475569` (**proposed** colour) | 12 (md) | 4 (xs) | names the value under it |
| 7 | Value | 17 | sans 700, tabular figures | black `#111111` | 4 (xs) | 12 (md) | the number or answer |
| 8 | Body | 17 | sans 400, line-height 1.6 | black `#111111` | 8 (sm) | 8 (sm) | running text |
| 9 | Metadata | 12 | mono 400, uppercase, 0.06em | muted `#475569` (**proposed** colour) | 8 (sm) | 8 (sm) | facts about the item: date, count, venue, ID |
| 10 | Action label | 17 | sans 700 (**proposed**; kit says 600) | white `#FFFFFF` on black | inside the control | inside the control | inside a button, 48px tall (52 large, 42 dense), hit area at least 44 |
| 11 | Footnote | 12 | sans 400 | muted `#475569` (**proposed** colour) | 16 (lg) | 0 | the last line of a surface: demo data, disclaimer, source |

**Muted text is `#475569`, marked proposed.** The ten colours carry one grey, `#9998A6`, at 2.85:1 on white; that cannot carry text at 12 to 17px. `#64748b` measures 4.42:1, just under the 4.5 floor. `#475569` is already the project's secondary-button text colour.

**How to tell two levels apart when they share a size.** 5 and 9 are both 12 mono: 5 is 700 and sits *above* a heading, 9 is 400 and sits *with* a value. 7 and 10 are both 17/700: 7 sits on a card, 10 sits on the action fill. 8 and 11 differ by size only. Those three pairs are the only places a size repeats.

**15 is not a level.** `--text-small` (15) is the body step for a second paragraph inside the same panel. It never replaces a heading, label, value, metadata or footnote.

**The display role** is Funnel Display, uppercase, tracking -0.01em (`--ur-display`). **sans** is Funnel Sans. **mono** is the meta role. **serif italic** (Georgia, cobalt `#4169F5`) is emphasis inside a title and is never a level of its own.

## 2. The rules that follow from the ranking

1. **One element, one level.** An element that fits no level is a defect in the element, not a reason for a twelfth level.
2. **One focal point per screen.** Exactly one level 1 per screen. At most one level 2 in the viewport. Two 44s is a defect.
3. **One primary action per screen.** Exactly one control in the action fill. Every other action is secondary: outline or plain. Two black buttons on one screen is a defect.
4. **A control that filters is never styled like the primary action.** A count, a filter, a tab or a chip reads one step below the title. The black count pill is a control, not the action.
5. **A label is never shaped like a tab.** If it does not switch content it is not a tab. A chip that only groups something is level 6, not a control.
6. **Two elements at the same level are never separated by a third level.** A block steps down 24 → 20 → 17, never 24 → 17 → 20. A heading never contains a bigger heading; a card never contains a page title.
7. **One accent per screen.** Lime appears once: the action, or the live marker, never both, never twice.
8. **Adjacent runs never touch.** No two inline runs may sit with a zero gap. A number and its label each get their own element, with a separator from the spacing scale between them. `10 minWarm-up` and `Served11811910` are this rule broken.
9. **Nothing below level 11.** No text smaller than 12. No invented step, no 9px, no 10px, no 11px.
10. **A level may not be restyled by a page.** A page reads the tokens. A page that writes its own size, weight, colour or gap is the defect.

## 3. Structure

1. **Proportionate radius.** Smaller control, smaller radius: input and control 12, card 24, a control that must read as a pill 999. Never one radius everywhere.
2. **Concentric radius.** Inner radius = outer radius − the gap between them. A panel inside a card inside a page has three radii, not one.
3. **No one-side colour line on a tile.** State is a whole-tile glow or shadow, never a coloured stripe down one edge. A hairline divider between rows inside one card is the pattern and is not a stripe.
4. **Even spacing.** Only 4, 8, 12, 16, 24, 32, 40, 48, 64. No 5, 7, 10, 13, 18, 22, 26.
5. **No native browser control.** No `<select>`, no `input[type=date]`, no raw file input, no default scrollbar.
6. **No clipped border.** Nothing touches a radius. Padding from the scale on all four sides.
7. **Text always readable on its card.** 4.5:1 for every level from 6 to 11. 3:1 only for a 24px or larger heading and for non-text marks. Never text on an image without a scrim.
8. **Hit areas at least 44px.** Motion at or under 300ms, eased, off under reduced motion.
9. **One shell per role.** Once signed in, no site header and no site footer. The console and the academy workspace are one app.

## 4. The check, before any screen goes to him

Run at **320, 390 and 1280**. Static rows run in `npm run design:check` (`tests/design-rules.mjs`) on every build. Walk rows run in `scripts/design-check.mjs`, which already loads the app at the same three widths. A screen is done when every row passes at all three.

| Check | How it is measured |
|---|---|
| H1 sizes | every computed `font-size` is one of 12, 14, 15, 17, 20, 24, 34, 44 |
| H2 spacing | every `margin`, `padding`, `gap` is one of 4, 8, 12, 16, 24, 32, 40, 48, 64; auto margins for centring are the only exception |
| H3 radii | every `border-radius` is 12, 24 or 999, or a named circle |
| H4 no side stripe | no card or tile declares a single-side border in a colour other than the hairline |
| H5 one action | exactly one element in the action fill per route |
| W1 no touching runs | zero adjacent inline runs with a computed gap of 0 |
| W2 focal points | exactly one element at 44 per route; at most one at 34 in the viewport |
| W3 level order | per block, the level sequence is monotone non-increasing |
| W4 no sideways scroll | `documentElement.scrollWidth` at or under the width, at all three |
| W5 no clipped text | `scrollWidth <= clientWidth + 1` on every text element |
| W6 hit areas | every button, link and control at least 44 by 44 |
| W7 contrast | every level from 6 to 11 reaches 4.5:1 against its surface; 3:1 only for a 24px or larger heading and for non-text marks |
| W8 concentric | for every nested box, inner radius = outer − gap, within 1px |
| W9 filter not action | no filter, count or tab control uses the action fill |

## 5. Open items

- **Muted text colour.** The ten colours carry one grey, `#9998A6`, at 2.85:1 on white, below the readable floor for 12 to 17px text; `#64748b` is 4.42:1, just under. This rule uses `#475569`, already the project's secondary-button text colour, until the token layer adds a text step. It is the one place the rule asks for a change instead of codifying what ships.
- **Card radius.** His 12-15 spec sheet says cards 24–48 and inputs 24–30; the live token layer ships card 24, input 12, button 999. This rule codifies what ships. If he wants the larger card radius, one token moves.
- **Action label weight.** The kit's button spec says 17px/600. The weight scale has 400, 500, 700, 800. Level 10 uses 700 and is marked proposed until he says otherwise.
- **The gate disagrees with the tokens.** `tests/design-rules.mjs` rejects a 999px radius outside its circle allowlist, while the token layer sets every button to 999. One of the two has to move before the next screen ships.
- **`docs/ui-rules.md` is stale.** It still describes the pre-roam kit: orange `#fb6400` primary, 12px buttons, purple fields. It needs reconciling with this rule, or retiring in its favour.

## 6. Where this lives

- Page: `ui-hierarchy.html` on the `gh-pages` branch, beside `ui-kit.html`, at `webellzinnovation.github.io/Accadon/ui-hierarchy.html`.
- This file: `docs/hierarchy-rule.md`.
- Tokens it reads: `src/kit-tokens.css`, the UR layer in `src/roam-theme.css`.

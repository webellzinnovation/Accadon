# Accadon UI design rules (from the approved UI kit)

Single source of truth for controls. `tests/ui-rules-visual.ts` measures
computed styles on every key page at 1440 and 390 and fails on any
deviation. When a UI error is reported, fix the root cause across all
instances and add the case to that test. Reference: ui-kit.html (gh-pages).

## Buttons (kit .btn)

- Geometry, every button, primary or secondary: radius 12px, min-height
  52px, padding 12px 28px, font 17px / 600, inline-flex centered, gap 8px.
- Primary (.button.primary): orange #fb6400, white text, weight 700, shadow
  0 6px 16px rgba(251,100,0,.35). Hover: brightness(1.05), no translate.
- Secondary (.live-secondary, .button without .primary): white, 1px
  #e2e8f0 border, #475569 text, weight 600. Hover: #a3e635 border,
  #4d7c0f text. On dark login surfaces: transparent, #644681 border,
  #d2c0e3 text (kit .btn.secd).
- Danger (.live-danger): white, #fecdd3 border, #be123c text.
- Dense rows (record action rows and bracket card actions like
  Result/Fixture): kit small size, 42px, padding 8px 20px, 15px / 600
  (kit .btn.sm). Nothing else may invent a size.
- Paired dialog/form buttons (.live-form-actions): identical height,
  radius, font size and padding, and equal width (flex 1).
- One CSS block owns all of this (end of app-theme.css). No per-instance
  button CSS anywhere else; kit classes are .button / .button.primary /
  .live-secondary / .live-danger.
- Chips (.tf-et event-type pills) are a separate segmented component:
  pill radius, white with #cbd5e1 border; selected = orange fill.

## Fields (text input, select, textarea, date, dropdown/date triggers)

- Fill: linear-gradient(120deg, #f4ecfc, #eaddf5). Border: 1px #d6bee9.
- Radius 12px, min-height 48px, font 14px / 500, text #61417d, padding
  12px 14px. Placeholder #a58bbf. Focus: #9a6cbd border.
- Labels: 13px / 600, #74528d, gap 6px.
- Dark auth surfaces (.live-login): same geometry, dark colors
  (#1c102c fill, #583c70 border, #f2e9ff text, #8f6fae placeholder).
- Compact 38px white editors exist ONLY inside the draw panel.
- One shared rule owns this; per-component overrides are forbidden.

## Brackets (every bracket: app WttBracket, kit, test pages)

- Balanced tree only. Round headers sit in ONE row at the top of
equal-width columns; every later-round card is vertically centred
between the cards that feed it (centre of the card, not the node).
- Connectors are SVG elbows drawn card-edge to card-edge: horizontal
out of the source card's right-edge centre, ONE shared vertical trunk
x per column pair, horizontal into the target card's left-edge centre.
No stubs, no border-trick approximations, no hand-placed flex stacks.
- Cards keep one consistent size per bracket; card action buttons
  (Result / Fixture) use the kit small button (42px / 15px, see
  Buttons > Dense rows) and share width equally when paired.
- Cards keep one consistent size per bracket; the winner row is bold
with an orange score; a link turns orange ("hot") once its source
match has a certified winner who advances, otherwise grey.
- Small screens: fixed-width columns with horizontal scroll
(app: 208px columns under 640px; scroll-snap on preview pages). The
page itself never scrolls horizontally.
- The app's WttBracket component is the reference implementation
(centring pass + card-centre correction pass + shared trunk). Any new
bracket port copies that algorithm, never re-invents the layout.

## Text reveal

- Every page load and every workspace view change decodes its headings and
  eyebrow labels: text settles from scrambled glyphs, left to right, in about
  600ms. One implementation, `src/text-reveal.tsx`, called from App (routes)
  and LiveWorkspace (views). No per-page copies.
- Per text node, same-case glyphs, so <em>, <br> and nested spans keep their
  styling and line breaks do not reflow. Headings only: never inputs, buttons,
  links, table cells or dialog content.
- Skipped entirely under prefers-reduced-motion (final text renders as-is).
- Each text animates once; re-renders and repeat scans skip it. Never blocks
  pointer events or focus.

## Dialogs

- AppDialog is the only modal host (native <dialog>, portal, Escape and
  backdrop close, focus owned). Content uses the form classes above.

## Layout and surfaces

- Workspace content stays white (#f8fafc page, white cards, slate text).
  Glass is the sidebar only. Radius: cards 14px, controls 12px.
- Public pages use the same kit buttons and fields.

## Verification

- tests/ui-rules-visual.ts: computed-style assertions at 1440 and 390 on
  login (both), public tournament page, tournaments list, creation form,
  register dialog, plus bracket geometry (header row alignment,
  feeder centring, shared trunk x, card-edge elbows) on a generated
  draw. tests/bracket-balance-visual.ts covers 8/16/32-player draws and
  odd byes. Extend both to every new page and every reported error.
- Never claim done from code: measure, then look at the screenshots.

# Harness notes

Where a probe has cost time before, so it does not cost it twice.

## Reaching a page at phone width (390, 320)

- The console's tabs are **not** in the top bar at phone width. `nav.tb-nav` is
  collapsed: the only visible navigation is `.rm-dock` (four items) and the
  `Menu` button, which opens `.tb-drawer` with the rest.
- A `getByRole('button', {name: 'Academies'})` click at 390 therefore times out,
  and a `querySelector('.tb-nav button')` click finds an element with a zero-size
  box. Both look like "the page did not navigate"; neither is a bug in the page.
- Use the dock (`.rm-dock button`) or open the drawer and click there.
- Same shape on the workspace: at 390 the sidebar becomes a drawer.

## Dialogs

- `AppDialog` renders a native `<dialog class="app-dialog">`. `[role=dialog]`
  does **not** match it: that selector looks for the attribute, not the implicit
  role. Query `dialog.app-dialog`, or use Playwright's `getByRole('dialog')`.

## The plan form

- `tests/plan-form-shot.mjs` opens it with real mouse clicks and asserts the
  stored values land in the inputs. Run it after touching `PlanForm`.

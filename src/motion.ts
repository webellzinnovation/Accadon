/* One motion vocabulary for the console. Every duration and curve in the app
   comes from here so a single review can see the whole system, and so the build
   check has one list to test rather than a hunt through stylesheets.

   Values are the reference library's own, with one deliberate departure: UI
   feedback is capped at 300 ms. The library uses 450 ms and up for interactions
   that a working tool repeats all day, and a person who opens a page fifty
   times does not want a 450 ms acknowledgement on the fiftieth. */

export const EASE = {
  /* the house curve: entrances, bars growing, pills sliding */
  expo: [0.16, 1, 0.3, 1],
  /* sweeps and draws: gauges, sparklines, bracket lines */
  inOut: [0.65, 0, 0.35, 1],
  /* overshoot, used sparingly: badge pops, dot pops */
  back: [0.22, 1, 0.36, 1],
  /* soft: row reveals, hover lift */
  soft: [0.22, 1, 0.36, 1],
} as const;

export const DUR = {
  /* feedback: hover, press, cross-fade, badge tick - never above 300 */
  feedback: 0.12,
  quick: 0.2,
  fast: 0.25,
  short: 0.3,
  /* entrance: card landing, row reveal */
  enter: 0.6,
  land: 0.9,
  /* data: count-up, sparkline draw, bracket draw */
  count: 1.2,
  draw: 1.3,
} as const;

/* The cap the build check enforces. Anything that acknowledges a user action
   has to be at or under this. */
export const FEEDBACK_CEILING_MS = 300;

/* One gate for the whole system. Every primitive reads this, so
   prefers-reduced-motion turns all of it off at once rather than per component. */
export function reducedMotion():boolean{
  return typeof window!=='undefined'&&!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/* Stagger is capped at ten items: past that the last item arrives after the user
   has already read it, which is the same as not animating it at all. */
export const STAGGER_MAX = 10;
export function staggerDelay(index:number,step=0.07):number{
  return Math.min(index,STAGGER_MAX-1)*step;
}

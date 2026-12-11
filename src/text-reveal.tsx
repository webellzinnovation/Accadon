/* Text reveal (decode): text settles from scrambled glyphs, left to right, once per
   piece of text. Applies to headings and eyebrow labels on every page of the app,
   per text node, so <em>, <br> and nested spans keep their own styling and line
   breaks never reflow.
   - Off entirely under prefers-reduced-motion: final text renders as-is.
   - Headings only: never inputs, buttons, links, table cells or dialog content.
   - Same-case glyphs, so widths stay close and nothing jumps while it decodes.
   - One mechanism for every route and every view: a MutationObserver reveals text
     that arrives after the first paint (data loads, workspace tab changes, console
     tabs) and each text animates once. Re-renders that repeat the same text skip it.
   - Never blocks pointer events, focus or scrolling. */
import {useEffect} from 'react';

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const DIGIT = '0123456789';
const SELECTOR = 'h1,h2,h3,.eyebrow';
const MAX_CHARS = 90;
const inflight = new WeakSet<HTMLElement>();

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const pool = (ch: string) => (/\d/.test(ch) ? DIGIT : /[A-Z]/.test(ch) ? UPPER : /[a-z]/.test(ch) ? LOWER : '');

function animate(nodes: {node: Text; final: string; delay: number}[], onDone: () => void) {
  let pending = nodes.length;
  if (!pending) { onDone(); return; }
  for (const {node, final, delay} of nodes) {
    const per = Math.min(24, Math.max(11, 520 / Math.max(final.length, 1)));
    const start = performance.now() + delay;
    const step = (now: number) => {
      if (now < start) { requestAnimationFrame(step); return; }
      const t = now - start;
      let out = '';
      let done = true;
      for (let i = 0; i < final.length; i++) {
        const ch = final[i];
        const p = pool(ch);
        if (!p || t >= i * per + 90) { out += ch; continue; }
        done = false;
        out += p[(Math.random() * p.length) | 0];
      }
      node.nodeValue = out;
      if (!done) { requestAnimationFrame(step); return; }
      if (--pending === 0) onDone();
    };
    requestAnimationFrame(step);
  }
}

/* Decode every heading in view inside root. Safe to call repeatedly. */
export function revealIn(root: ParentNode | null | undefined) {
  if (!root || reduced()) return;
  let index = 0;
  root.querySelectorAll<HTMLElement>(SELECTOR).forEach(el => {
    if (inflight.has(el)) return;
    if (el.closest('[aria-hidden="true"],[data-no-reveal],dialog')) return;
    const box = el.getBoundingClientRect();
    if (box.bottom < -200 || box.top > (window.innerHeight || 0) + 200) return;
    const text = el.textContent ?? '';
    if (text.trim().length < 2) return;
    if (el.dataset.revealFinal === text) return;
    const nodes: Text[] = [];
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const v = n.nodeValue;
      if (v && v.trim() && v.length <= MAX_CHARS) nodes.push(n as Text);
    }
    if (!nodes.length) return;
    el.dataset.revealFinal = text;
    const stagger = Math.min(210, index++ * 70);
    inflight.add(el);
    animate(nodes.map((node, k) => ({node, final: node.nodeValue ?? '', delay: stagger + k * 90})), () => {
      inflight.delete(el);
      el.dataset.revealFinal = el.textContent ?? '';
    });
  });
}

/* Watch the document for heading text that arrives after the first paint. One
   observer for the whole app; each piece of text is revealed once. */
let observer: MutationObserver | null = null;
let queued = 0;
const nearHeading = (node: Node | null): boolean => {
  const el = node?.nodeType === 1 ? (node as Element) : node?.parentElement ?? null;
  if (!el || !el.closest) return false;
  if (el.closest(SELECTOR)) return true;
  return !!(el.matches?.(SELECTOR) || el.querySelector?.(SELECTOR));
};
function watch() {
  if (observer || typeof MutationObserver === 'undefined' || !document.body) return;
  observer = new MutationObserver(records => {
    if (queued || !records.some(r => nearHeading(r.target) || Array.from(r.addedNodes).some(nearHeading))) return;
    queued = requestAnimationFrame(() => { queued = 0; revealIn(document.body); });
  });
  observer.observe(document.body, {subtree: true, childList: true, characterData: true});
}

/* Page load and every route change: scan once now, then let the observer pick up
   anything that arrives with the data. */
export function useRouteReveal(key: unknown) {
  useEffect(() => {
    if (reduced()) return;
    watch();
    const first = requestAnimationFrame(() => revealIn(document.body));
    return () => cancelAnimationFrame(first);
  }, [key]);
}

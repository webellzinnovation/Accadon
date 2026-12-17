import { useEffect } from 'react';

/* One shared piece for every surface: the page headline resolves out of scrambled
   characters on load.

   Rules this file holds to:
   - Headline and eyebrow only: the first <h1> and the first .eyebrow inside <main>.
     Nothing else is ever touched, so body copy, cards, forms and tables stay readable.
   - Under 700ms, resolving left to right so the eye reads the real word early.
   - The layout never moves. The real element keeps its box and is only hidden while
     the animation runs; the scrambled text lives in a layer this file owns and
     positions over it, so React never sees a mutated node.
   - Once per page load. A re-render, a tab switch or a route change does not replay
     it; a real reload does.
   - Off entirely under prefers-reduced-motion.
   - Digits are never scrambled, so a figure that is real data settles instantly and a
     screenshot taken mid-animation cannot show a wrong number.
*/

const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ#/\\*+=<>';
const DURATION = 620;
const SKIP = 'form,table,.live-record,.rk-scramble-off';

type Slot = { span: HTMLSpanElement; ch: string; fixed: boolean };

const COPY: (keyof CSSStyleDeclaration)[] = [
  'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing',
  'textTransform', 'color', 'textAlign', 'whiteSpace', 'wordSpacing',
] as (keyof CSSStyleDeclaration)[];

function run(el: HTMLElement) {
  if (el.dataset.rkScrambled) return;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const original = el.innerHTML;
  if (!original.trim()) return;
  el.dataset.rkScrambled = '1';

  const layer = document.createElement('div');
  layer.className = 'rk-scramble-layer';
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = original;
  const cs = window.getComputedStyle(el);
  const style = layer.style;
  style.position = 'absolute';
  style.left = `${rect.left + window.scrollX}px`;
  style.top = `${rect.top + window.scrollY}px`;
  style.width = `${rect.width}px`;
  style.margin = '0';
  style.pointerEvents = 'none';
  style.zIndex = '5';
  for (const key of COPY) style[key as 'color'] = cs[key] as string;
  document.body.appendChild(layer);

  const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);
  const slots: Slot[] = [];
  for (const t of texts) {
    const value = t.nodeValue || '';
    if (!value) continue;
    const frag = document.createDocumentFragment();
    for (const ch of value) {
      const span = document.createElement('span');
      span.className = 'rk-sc';
      span.textContent = ch;
      span.style.display = 'inline-block';
      span.style.whiteSpace = 'pre';
      frag.appendChild(span);
      slots.push({ span, ch, fixed: /\d/.test(ch) || ch.trim() === '' });
    }
    t.replaceWith(frag);
  }
  if (!slots.length) {
    layer.remove();
    return;
  }
  for (const s of slots) {
    const w = s.span.getBoundingClientRect().width;
    if (w > 0) {
      s.span.style.width = `${w}px`;
      s.span.style.textAlign = 'center';
    }
  }

  el.style.visibility = 'hidden';
  const finish = () => {
    layer.remove();
    el.style.visibility = '';
  };
  const moving = slots.filter((s) => !s.fixed).length;
  if (!moving) {
    finish();
    return;
  }
  const started = performance.now();
  const tick = (now: number) => {
    const progress = Math.min(1, (now - started) / DURATION);
    const resolved = Math.floor(progress * moving);
    let index = 0;
    for (const s of slots) {
      if (s.fixed) continue;
      if (index < resolved) {
        if (s.span.textContent !== s.ch) s.span.textContent = s.ch;
      } else {
        s.span.textContent = GLYPHS[(index * 7 + Math.floor(now / 45)) % GLYPHS.length];
      }
      index += 1;
    }
    if (progress < 1) requestAnimationFrame(tick);
    else finish();
  };
  requestAnimationFrame(tick);
}

function heads(): HTMLElement[] {
  const main = document.querySelector('main');
  if (!main) return [];
  const candidates: (HTMLElement | null)[] = [
    main.querySelector('.eyebrow') as HTMLElement | null,
    main.querySelector('h1') as HTMLElement | null,
  ];
  return candidates.filter(
    (e): e is HTMLElement =>
      !!e && !e.closest(SKIP) && !e.dataset.rkScrambled && !!e.textContent?.trim(),
  );
}

export function ScrambleHead() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (document.documentElement.dataset.rkScramble) return;
    let done = false;
    const attempt = () => {
      if (done) return;
      const found = heads();
      if (!found.length) return;
      done = true;
      document.documentElement.dataset.rkScramble = '1';
      observer.disconnect();
      found.forEach(run);
    };
    const observer = new MutationObserver(attempt);
    attempt();
    if (!done) observer.observe(document.body, { childList: true, subtree: true });
    const giveUp = window.setTimeout(() => {
      observer.disconnect();
      attempt();
    }, 3000);
    return () => {
      observer.disconnect();
      window.clearTimeout(giveUp);
    };
  }, []);
  return null;
}

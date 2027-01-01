/* Design-rules check. One command, one table, non-zero exit on any violation.
   Every rule below traces to something he stated; the source is named per row. */
import { chromium } from 'playwright';
import { spawn, execSync } from 'node:child_process';

const cwd = process.argv[2] || process.cwd();
const port = 9101;
/* the academy side is half the product and sat outside every row until now. It lives
   inside the console as tabs, so it is reached by clicking, as an academy admin. */
const ACADEMY_TABS = ['batches','players','attendance','fees'];
const PROOF_RUNS = [
  { route:'#/app/tournaments/t1' },
  { route:'#/app' },
  ...ACADEMY_TABS.map(tab => ({ route:'#/app', tab, role:'academy_admin' })),
];
const ALL_ROUTES = [
  '#/app', '#/app/tournaments/t1', '#/app/login', '#/superadmin', '#/partner',
  '#/academy/dashboard', '#/academy/players', '#/academy/assessments', '#/academy/subscriptions', '#/academy/account',
  '#/', '#/tournaments', '#/t/t1', '#/inquiry', '#/privacy', '#/partner/register', '#/partner/onboarding', '#/onboarding',
];
const ROUTES_ALL = process.env.CHECK_ALL ? ALL_ROUTES.map(route => ({ route })) : PROOF_RUNS;
/* The whole walk in one command runs past the tool limit here, so it can be sliced:
   ONLY_ROUTE and ONLY_WIDTH run one cell at a time and the cells are summed by hand. */
const ONLY_ROUTE = process.env.ONLY_ROUTE || '';
const ONLY_WIDTH = Number(process.env.ONLY_WIDTH || 0);
const ROUTES = ONLY_ROUTE ? ROUTES_ALL.filter(r => r.route === ONLY_ROUTE) : ROUTES_ALL;
const WIDTHS = ONLY_WIDTH ? [ONLY_WIDTH] : [320, 390, 1280];

const T1 = { id:'t1', name:'Whitefield Smash Open 2026', sport:'table_tennis', format:'knockout', status:'published', venue:'SmashCrafters Hall A', city:'Bengaluru', state:'Karnataka', academy_id:'a1', academy_name:'SmashCrafters Academy', entry_fee_paise:50000, starts_on:'2026-12-20', ends_on:'2026-12-21', registration_closes:'2026-12-18' };
const names = ['Aarav Menon','Ishaan Rao','Diya Nair','Kabir Shetty','Meera Pillai','Rohan Iyer','Sara Kulkarni','Vihaan Gupta','Anaya Bose','Neel Joshi'];
let entries = names.map((n,i)=>({id:'e'+i,tournament_id:'t1',status:i<8?'accepted':'submitted',player_name:n,participant_name:n,category_id:i%2?'c2':'c1',seed:i<4?i+1:null,created_at:'2026-12-05T10:00:00Z',updated_at:'2026-12-06T09:15:00Z'}));
const matches = [];
for(let i=0;i<4;i++)matches.push({id:'m1'+i,round:1,position:i+1,player_a_name:names[i*2],player_b_name:names[i*2+1],winner_name:i<2?names[i*2]:null,score_a:i<2?3:null,score_b:i<2?1:null,sets:i<2?[{a:11,b:7},{a:9,b:11},{a:11,b:6},{a:11,b:8}]:null,result_type:i<2?'played':null,status:i<2?'completed':'scheduled',scheduled_at:'2026-12-20T04:30:00Z',court:'Table 1'});
for(let i=0;i<2;i++)matches.push({id:'m2'+i,round:2,position:i+1,player_a_name:i===0?names[0]:null,player_b_name:i===0?names[2]:null,winner_name:null,score_a:null,score_b:null,sets:null,result_type:null,status:'scheduled',scheduled_at:'2026-12-21T05:00:00Z',court:'Table 1'});
const FX = {'/me':{user:{id:'u1',email:'o@x.in',display_name:'Vikram Shetty',role:'organizer',academy_id:'a1'},academy:{id:'a1',name:'SmashCrafters Academy'}},'/tournaments':{tournaments:[T1]},'/partner/subscription':{plan:null},'/notifications':{notifications:[]},'/notification-email-log':{log:[]},'/notification-prefs':{},'/me/officiating':{officiating:[]},'/notifications/unread-count':{unread:2},'/auth/config':{demo_panel:false},'/sports':{sports:[]},'/venues':{places:[]},'/academy-roles':{roles:[],features:[]},'/users':{users:[]},'/activity':{sections:[]},'/academies':{academies:[]},'/tournaments/t1/categories':{categories:[{id:'c1',label:'Under-19 Boys',event_type:'singles',fee_paise:50000,max_entries:32,entries:6,format:'single_elimination'},{id:'c2',label:'Under-15 Girls',event_type:'singles',fee_paise:40000,max_entries:16,entries:4,format:'single_elimination'}],tournament_prizes:[]},'/tournaments/t1/draw':{matches,draw:{format:'single_elimination'}},'/tournaments/t1/results':{format:'single_elimination',complete:false,rounds:[{round:1,matches:matches.filter(m=>m.round===1)}],played:matches.filter(m=>m.status==='completed')},'/tournaments/t1/courts':{courts:['Table 1']},'/tournaments/t1/staff':{staff:[]},'/tournaments/t1/sponsors':{sponsors:[]}};

/* academy endpoints the console calls on its own tabs; without them the page throws and
   renders nothing, which reads as a coverage failure rather than a missing stub */
FX['/batches'] = { batches: [] };
FX['/assessments'] = { assessments: [] };
FX['/memberships'] = { memberships: [] };
FX['/console'] = {};
FX['/academy/players'] = { players: [], counts: { players: 0, parents: 0 }, packages: [], categories: [], package_options: [] };
FX['/academy/dashboard'] = {};
FX['/academy/assessments'] = { rows: [], totals: {} };
FX['/academy/subscriptions'] = { rows: [], totals: {} };
FX['/academy/account'] = {};

const server = spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','--directory',cwd+'/dist'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,1200));

const collect = () => {
  const scale = [44,34,24,20,17,15,14,12];
  const spacing = [4,8,12,16,24,32,40,48,64];
  const radii = [0,8,11,12,999];
  const palette = ['rgb(35, 17, 57)' /* --shell-sidebar, a kit token */,'rgb(17, 17, 17)','rgb(247, 245, 239)','rgb(255, 255, 255)','rgb(241, 239, 230)','rgb(231, 228, 217)','rgb(107, 103, 94)','rgb(215, 255, 53)','rgb(47, 91, 255)','rgb(182, 76, 36)','rgb(176, 0, 32)','rgb(71, 85, 105)' /* --rm-ink-soft, the muted-text grey: #475569, the one step that clears 4.5:1 at 12-17px */];
  const v = { type: [], spacing: [], radius: [], colour: [], gap: [], badge: [], hit: [], table: [], column: [], action: [], rule: [], label: [], transition: [], align: [], bleed: [], clip: [], empty: [], overlap: [], stray: [], stacked: [], occlude: [], facts: [], placeholder: [], coverage: [] };
  const seen = new Set();
  for (const el of Array.from(document.querySelectorAll('body *'))) {
    const cs = getComputedStyle(el);
    const devChrome = !!el.closest('.skip-link, [aria-hidden="true"], .sr-only');
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) continue;
    const ownText = Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim());
    // the wordmark is a mark, not a type step: his logo is never redrawn
    const isMark = !!el.closest('.brand, .tb-brand, [class*="wordmark"], [class*="logo"], .rk-brand');
    if (ownText && !isMark) {
      const size = parseFloat(cs.fontSize);
      if (!scale.includes(Math.round(size * 100) / 100)) v.type.push({sel: String(el.className || el.tagName).slice(0,40), size: +size.toFixed(2), tag: el.tagName});
      const col = cs.color;
      if (!palette.includes(col)) v.colour.push({sel: (el.className||el.tagName).toString().slice(0,40), color: col});
    }
    // his spec sheet: cards 24-48, inputs 24-30, buttons fully round, nested radius = parent radius - gap
    const bt = parseFloat(cs.borderTopLeftRadius);
    if (bt > 0 && !devChrome) {
      const w = r.width, h = r.height;
      const isBtn = /^(BUTTON|A)$/.test(el.tagName);
      const isInput = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName);
      const isCardEl2 = el.namespaceURI === 'http://www.w3.org/1999/xhtml' && !cs.display.startsWith('inline') &&
        (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(cs.borderTopWidth) > 0) && w > 120 && h > 60;
      if (isBtn) {
        if (bt < Math.min(w, h) / 2 - 0.5 && bt < 20) v.radius.push({sel:String(el.className||el.tagName).slice(0,40), r: bt, want:'fully round'});
      } else if (isInput) {
        if (bt < 24 || bt > 30) v.radius.push({sel:String(el.className||el.tagName).slice(0,40), r: bt, want:'input 24-30', name:(el.getAttribute('name')||el.getAttribute('type')||'').slice(0,18), where:(el.closest('form')||{}).className||''});
      } else if (isCardEl2) {
        if (bt < 24 || bt > 48) v.radius.push({sel:String(el.className||el.tagName).slice(0,40), r: bt, want:'card 24-48'});
      }
      // concentric: a child sitting near its parent's edge takes parent radius minus the gap
      const parent = el.parentElement;
      if (parent) {
        const pcs = getComputedStyle(parent);
        const pr = parseFloat(pcs.borderTopLeftRadius) || 0;
        // a pill (>=900) has no corner to be concentric with, so it is not a concentric pair
        if (pr > 0 && pr < 900 && bt < 900) {
          const prr = parent.getBoundingClientRect();
          const pl = prr.left + parseFloat(pcs.borderLeftWidth), pt2 = prr.top + parseFloat(pcs.borderTopWidth);
          const prt = prr.right - parseFloat(pcs.borderRightWidth), pb = prr.bottom - parseFloat(pcs.borderBottomWidth);
          const gap = Math.min(r.left - pl, r.top - pt2, prt - r.right, pb - r.bottom);
          if (gap >= 0 && gap <= 8) {
            const want = Math.max(0, pr - gap);
            if (Math.abs(bt - want) > 2) v.radius.push({sel:String(el.className||el.tagName).slice(0,24), r: bt, want:'parent-gap ' + Math.round(want), parent:String(parent.className||parent.tagName).slice(0,24), pR: pr, gap: Math.round(gap), pPad: getComputedStyle(parent).padding.slice(0,18)});
          }
        }
      }
    }
    const inApp = !!el.closest('.live-main, .live-shell, .tour-page-card, .tour-page-table, .wttx-bracket, .draw-panel, .rk-card, .rk-table, .tour-ws-round, .live-form-card, .live-record, .live-list');
    const boxy = !cs.display.startsWith('inline');
    const filled = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(cs.borderTopWidth) > 0;
    const isCardEl = el.namespaceURI === 'http://www.w3.org/1999/xhtml' && boxy && filled && parseFloat(cs.borderTopLeftRadius) >= 4;
    const isCtlEl = /^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || (el.tagName === 'A' && el.getAttribute('role') === 'button');
    // scope: a box that holds content (card) and a control. Padding on a bare text span is line spacing, not a spacing step.
    if (inApp && !devChrome && (isCardEl || isCtlEl)) {
      for (const p of ['paddingTop','paddingRight','paddingBottom','paddingLeft','gap']) {
        const n = parseFloat(cs[p]);
        if (n && !spacing.includes(Math.round(n))) v.spacing.push({sel:(el.className||el.tagName).toString().slice(0,40), prop:p, val:n});
      }
    }
    const isControl = /^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName) ||
      (el.tagName === 'A' && (el.getAttribute('role') === 'button' || /btn|button|tab|cta/.test(el.className)));
    const isLabel = el.classList && (el.classList.contains('ui-chip') || el.getAttribute('role') === 'status');
    if (isControl && inApp && !devChrome && !isLabel && (r.width < 44 || r.height < 44) && r.width > 0) {
      v.hit.push({sel:(el.className||el.tagName).toString().slice(0,40), txt:(el.innerText||"").trim().slice(0,16), parent:(el.parentElement && el.parentElement.className||"").toString().slice(0,24), w: Math.round(r.width), h: Math.round(r.height)});
    }
  }
  // gaps between adjacent element siblings in flex/grid stacks
  for (const el of Array.from(document.querySelectorAll('*'))) {
    const cs = getComputedStyle(el);
    if (!/flex|grid/.test(cs.display)) continue;
    const kids = Array.from(el.children).filter(k => {
      const kcs = getComputedStyle(k);
      return k.getClientRects().length && kcs.position !== 'absolute' && kcs.position !== 'fixed';
    });
    if (kids.length < 2) continue;
    const col = cs.flexDirection.startsWith('column');
    const isControl = k => /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(k.tagName);
    const isCard = k => {
      if (k.namespaceURI !== 'http://www.w3.org/1999/xhtml') return false;
      const kcs = getComputedStyle(k);
      const filled = kcs.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(kcs.borderTopWidth) > 0;
      const boxy = !kcs.display.startsWith('inline');
      return filled && boxy && parseFloat(kcs.borderTopLeftRadius) >= 4;
    };
    for (let i = 1; i < kids.length; i++) {
      const A = kids[i-1], B = kids[i];
      // scope: controls next to anything, and card next to card. Line spacing inside a tile is not a gap between controls.
      if (!(isControl(A) || isControl(B) || (isCard(A) && isCard(B)))) continue;
      const a = A.getBoundingClientRect(), b = B.getBoundingClientRect();
      const gap = col ? b.top - a.bottom : b.left - a.right;
      if (gap < 4 && gap > -40) v.gap.push({parent:(el.className||el.tagName).toString().slice(0,40), pair: (A.className||A.tagName).toString().slice(0,20)+'|'+(B.className||B.tagName).toString().slice(0,20), gap: Math.round(gap)});
    }
  }
  // table columns: no cell's text box touches or overlaps a neighbouring cell's text
  for (const tr of Array.from(document.querySelectorAll('table tbody tr'))) {
    const cells = Array.from(tr.children).filter(c => c.getClientRects().length);
    for (let i = 1; i < cells.length; i++) {
      const stacked = getComputedStyle(tr).display === 'block';
      if (stacked) break;
      const box = el => {
        // the text itself, not the cell: cells expand to fit, so cell boxes never prove separation
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let minL = Infinity, maxR = -Infinity;
        while (walker.nextNode()) {
          const t = walker.currentNode;
          if (!t.textContent.trim()) continue;
          const rg = document.createRange(); rg.selectNodeContents(t);
          const rr = rg.getBoundingClientRect();
          if (!rr.width) continue;
          minL = Math.min(minL, rr.left); maxR = Math.max(maxR, rr.right);
        }
        if (minL === Infinity) { const r = el.getBoundingClientRect(); return { left: r.left, right: r.left }; }
        return { left: minL, right: maxR };
      };
      const a = box(cells[i-1]), b = box(cells[i]);
      if (b.left - a.right < 1) v.column.push({row:(tr.innerText||'').slice(0,24).replace(/\s+/g,' '), gap:+ (b.left-a.right).toFixed(1), why:'columns touch'});
      // content must stay inside its own cell, and no cell may overflow its row's height
      const ca = cells[i-1], cb = cells[i];
      for (const cell of [ca, cb]) {
        const ccs = getComputedStyle(cell);
        const cr = cell.getBoundingClientRect();
        const inner = { left: cr.left + parseFloat(ccs.paddingLeft), right: cr.right - parseFloat(ccs.paddingRight) };
        if (cell.scrollWidth > cell.clientWidth + 1) v.column.push({row:(tr.innerText||'').slice(0,24).replace(/\s+/g,' '), why:'content wider than cell'});
        if (cell.scrollHeight > cell.clientHeight + 1) v.column.push({row:(tr.innerText||'').slice(0,24).replace(/\s+/g,' '), why:'content taller than row'});
        for (const child of Array.from(cell.children)) {
          const kr = child.getBoundingClientRect();
          if (kr.left < inner.left - 1 || kr.right > inner.right + 1) { v.column.push({row:(tr.innerText||'').slice(0,24).replace(/\s+/g,' '), why:'child outside cell'}); break; }
        }
      }
    }
  }
  // row actions: an action belongs to its row, centre inside it, no intersection with another row
  for (const tr of Array.from(document.querySelectorAll('table tbody tr'))) {
    const trr = tr.getBoundingClientRect();
    for (const btn of Array.from(tr.querySelectorAll('button,a.button'))) {
      const br = btn.getBoundingClientRect();
      const centre = br.top + br.height/2;
      const inside = centre >= trr.top && centre <= trr.bottom;
      let other = false;
      for (const sib of Array.from(tr.parentElement.children)) {
        if (sib === tr) continue;
        const sr = sib.getBoundingClientRect();
        if (!(br.right <= sr.left || br.left >= sr.right || br.bottom <= sr.top || br.top >= sr.bottom)) { other = true; break; }
      }
      if (!inside || other) v.action.push({row:(tr.innerText||'').slice(0,24).replace(/\s+/g,' '), inside, overOtherRow: other});
    }
  }
  // dock and bottom-bar labels must fit their own cell: no overflow, no clipping, no ellipsis
  for (const dock of Array.from(document.querySelectorAll('.rm-dock'))) {
    for (const cell of Array.from(dock.children)) {
      const label = cell.querySelector('span, small');
      if (!label) continue;
      const cr = cell.getBoundingClientRect();
      const lr = label.getBoundingClientRect();
      const cs2 = getComputedStyle(label);
      const overflows = lr.right > cr.right + 1 || lr.left < cr.left - 1 || label.scrollWidth > label.clientWidth + 1;
      const ellipsis = cs2.textOverflow === 'ellipsis' && label.scrollWidth > label.clientWidth + 1;
      if (overflows || ellipsis) v.label.push({text: (label.textContent || '').trim().slice(0, 16), cell: Math.round(cr.width), label: Math.round(lr.width), why: overflows ? 'overflows its cell' : 'ellipsis'});
    }
  }
  // grouping rules: a table row is separated by a hairline, a section heading by a rule
  for (const tr of Array.from(document.querySelectorAll('table tbody tr'))) {
    const cs = getComputedStyle(tr);
    const first = tr.querySelector('td,th');
    const fcs = first ? getComputedStyle(first) : null;
    const has = parseFloat(cs.borderBottomWidth) > 0 || (fcs && parseFloat(fcs.borderBottomWidth) > 0);
    if (!has) v.rule.push({sel:'tr', sample:(tr.innerText||'').slice(0,20).replace(/\s+/g,' ')});
  }
  for (const h of Array.from(document.querySelectorAll('.tour-page-card>h2, .tour-page-card>h3, .tour-page-card-head h2, .tour-page-card-head h3, .live-form-card>h2, .live-list-heading h2, .live-page-heading h2'))) {
    const cs = getComputedStyle(h);
    if (parseFloat(cs.borderBottomWidth) === 0) v.rule.push({sel:'heading', sample:(h.innerText||'').slice(0,20), cls:h.tagName+'.'+String(h.className).slice(0,30), parent:String(h.parentElement&&h.parentElement.className).slice(0,30)});
  }
  // every pair of adjacent rendered boxes in one container, whatever the layout mode
  for (const el of Array.from(document.querySelectorAll('body *'))) {
    const kids = Array.from(el.children).filter(k => { const kcs = getComputedStyle(k); return k.getClientRects().length && kcs.visibility !== 'hidden' && kcs.position !== 'absolute' && kcs.position !== 'fixed'; });
    if (kids.length < 2) continue;
    const rects = kids.map(k => k.getBoundingClientRect());
    const isControl2 = k => /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(k.tagName);
    for (let i = 1; i < kids.length; i++) {
      const a = rects[i-1], b = rects[i];
      const shareRow = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4;
      const shareCol = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4;
      if (shareRow) {
        const gap = b.left - a.right;
        if (gap < 4 && gap > -80 && (isControl2(kids[i-1]) || isControl2(kids[i]))) {
          v.gap.push({parent:(el.className||el.tagName).toString().slice(0,36), pair:(kids[i-1].textContent||'').trim().slice(0,12)+'|'+(kids[i].textContent||'').trim().slice(0,12), gap: Math.round(gap), mode:'row'});
        }
      } else if (shareCol) {
        const gap = b.top - a.bottom;
        if (gap < 4 && gap > -80 && (isControl2(kids[i-1]) || isControl2(kids[i]))) {
          v.gap.push({parent:(el.className||el.tagName).toString().slice(0,36), pair:(kids[i-1].textContent||'').trim().slice(0,12)+'|'+(kids[i].textContent||'').trim().slice(0,12), gap: Math.round(gap), mode:'col'});
        }
      }
    }
    // clipping: a label cut by its container while the container does not scroll, or scrolls with no end padding
    const cs = getComputedStyle(el);
    const scrolls = /auto|scroll/.test(cs.overflowX);
    const box = el.getBoundingClientRect();
    const lastEl = kids[kids.length - 1];
    const lastCs = getComputedStyle(lastEl);
    const hidden = /sr-only|visually-hidden|screen-reader/.test(lastEl.className || '') || lastCs.clip !== 'auto' || lastEl.getBoundingClientRect().height < 2;
    const last = lastEl.getBoundingClientRect();
    if (hidden) continue;
    const insideControl = el.tagName === 'BUTTON' || !!el.closest('button');
    if (last.right > box.right + 1 && !insideControl) {
      const pad = parseFloat(cs.paddingRight) || 0;
      if (!scrolls) v.gap.push({parent:(el.className||el.tagName).toString().slice(0,36), pair:'clipped|'+(kids[kids.length-1].textContent||'').trim().slice(0,12), gap: Math.round(last.right - box.right), mode:'clip'});
      else if (pad < 4) v.gap.push({parent:(el.className||el.tagName).toString().slice(0,36), pair:'scroll-no-pad|'+(kids[kids.length-1].textContent||'').trim().slice(0,12), gap: 0, mode:'clip'});
    }
  }
  // block flow: cards and controls stacked by margins rather than flex gap
  for (const el of Array.from(document.querySelectorAll('*'))) {
    const cs = getComputedStyle(el);
    if (/flex|grid/.test(cs.display)) continue;
    const kids = Array.from(el.children).filter(k => {
      const kcs = getComputedStyle(k);
      return k.getClientRects().length && kcs.position !== 'absolute' && kcs.position !== 'fixed' && !kcs.display.startsWith('inline');
    });
    if (kids.length < 2) continue;
    const isControl2 = k => /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(k.tagName);
    const isCard2 = k => {
      if (k.namespaceURI !== 'http://www.w3.org/1999/xhtml') return false;
      const kcs = getComputedStyle(k);
      const filled = kcs.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(kcs.borderTopWidth) > 0;
      return filled && parseFloat(kcs.borderTopLeftRadius) >= 4;
    };
    for (let i = 1; i < kids.length; i++) {
      const A = kids[i-1], B = kids[i];
      if (!(isControl2(A) || isControl2(B) || (isCard2(A) && isCard2(B)))) continue;
      const a = A.getBoundingClientRect(), b = B.getBoundingClientRect();
      const gap = b.top - a.bottom;
      if (gap < 4 && gap > -40) v.gap.push({parent:(el.className||el.tagName).toString().slice(0,40), pair:(A.className||A.tagName).toString().slice(0,20)+'|'+(B.className||B.tagName).toString().slice(0,20), gap: Math.round(gap), flow:'block'});
    }
  }
  // badges: any element whose text is a number and which sits over a glyph
  for (const b of Array.from(document.querySelectorAll('b,span'))) {
    const t = (b.textContent || '').trim();
    if (!/^\d{1,3}$/.test(t)) continue;
    const br = b.getBoundingClientRect();
    if (br.width > 40 || br.height > 40 || !br.width) continue;
    const icon = b.parentElement && b.parentElement.querySelector('svg');
    if (!icon) continue;
    const ir = icon.getBoundingClientRect();
    const dx = Math.max(0, Math.max(ir.left - br.right, br.left - ir.right));
    const dy = Math.max(0, Math.max(ir.top - br.bottom, br.top - ir.bottom));
    const clear = Math.hypot(dx, dy);
    if (clear < 2) v.badge.push({sel:(b.className||b.tagName).toString().slice(0,40), clearance: +clear.toFixed(1)});
  }
  // row alignment (row 14): one row is one row - every column's divider at the same y.
  // Measured from rendered boxes, not from CSS.
  for (const tr of Array.from(document.querySelectorAll('table tr'))) {
    if (getComputedStyle(tr).display !== 'table-row') continue;
    const cells = Array.from(tr.children).filter(c => getComputedStyle(c).display !== 'none');
    if (cells.length < 2) continue;
    const bots = cells.map(c => Math.round(c.getBoundingClientRect().bottom * 10) / 10);
    const spread = Math.round((Math.max(...bots) - Math.min(...bots)) * 10) / 10;
    if (spread > 1) v.align.push({ table: String((tr.closest('table') && tr.closest('table').className) || '').slice(0,20), cols: cells.map(c => c.dataset.label || c.tagName).join('/').slice(0,44), spread, bottoms: bots.join(' ') });
  }
  /* stacked phone list (row 17): a stacked item is one item.
     - its divider belongs to it and sits at one offset from its content, same for every item
     - every label/value pair starts on the same two columns as the item above it
     - the gap between items is one value from his spacing scale */
  if (innerWidth <= 650) {
    const scaleGap = [0, 4, 8, 12, 16, 24, 32, 40, 48, 64];
    const textLeft = (el) => {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!n.textContent.trim()) continue;
        const rg = document.createRange(); rg.selectNodeContents(n);
        const r = rg.getBoundingClientRect();
        if (r.width) return Math.round(r.left * 10) / 10;
      }
      return null;
    };
    /* the value column starts where the cell's content starts: the first child box
       if there is one (a chip has its own padding), otherwise the text itself */
    const valueX = (c) => {
      const t = textLeft(c);
      const first = Array.from(c.children).find(x => { const r = x.getBoundingClientRect(); return r.width && r.height; });
      const b = first ? Math.round(first.getBoundingClientRect().left * 10) / 10 : null;
      if (t === null) return b;
      if (b === null) return t;
      return Math.min(t, b);
    };
    for (const tb of Array.from(document.querySelectorAll('table.is-stacked'))) {
      const items = Array.from(tb.querySelectorAll('tbody > tr')).filter(tr => getComputedStyle(tr).display !== 'table-row');
      if (items.length < 2) continue;
      const rows = items.map(tr => {
        const cells = Array.from(tr.children).filter(c => getComputedStyle(c).display !== 'none');
        const labelled = cells.filter(c => c.dataset.label);
        const valueXs = labelled.map(valueX).filter(v => v !== null);
        const lastBottom = Math.max(...cells.map(c => { const r = c.getBoundingClientRect(); return r.bottom; }));
        const trr = tr.getBoundingClientRect();
        return { tr, cells, labelled, valueXs, dividerOffset: Math.round((trr.bottom - lastBottom) * 10) / 10, bottom: trr.bottom, top: trr.top };
      });
      // one value column per item, and the same columns down the list
      const spreadOf = (arr) => arr.length > 1 ? Math.round((Math.max(...arr) - Math.min(...arr)) * 10) / 10 : 0;
      for (const r of rows) {
        const sp = spreadOf(r.valueXs);
        if (sp > 1.5) v.stacked.push({ why: 'value column moves inside one item', spread: sp, cols: r.labelled.map(c => c.dataset.label).join('/').slice(0,40) });
      }
      const labels = [...new Set(rows.flatMap(r => r.labelled.map(c => c.dataset.label)))];
      for (const lab of labels) {
        const xs = rows.map(r => { const c = r.labelled.find(x => x.dataset.label === lab); return c ? valueX(c) : null; }).filter(x => x !== null);
        const sp = spreadOf(xs);
        if (sp > 1.5) v.stacked.push({ why: 'same label starts at a different column between items', label: lab, spread: sp, xs: xs.slice(0,6).join(' ') });
      }
      // divider offset identical on every item
      const offs = rows.map(r => r.dividerOffset);
      const offSpread = spreadOf(offs);
      if (offSpread > 1.5) v.stacked.push({ why: 'divider sits at a different offset from its content', spread: offSpread, offsets: offs.slice(0,8).join(' ') });
      // item gap from his scale
      for (let i = 1; i < rows.length; i++) {
        const gap = Math.round((rows[i].top - rows[i - 1].bottom) * 10) / 10;
        if (!scaleGap.some(g => Math.abs(g - gap) <= 0.5)) v.stacked.push({ why: 'gap between items is off the spacing scale', gap });
      }
    }
  }
  // box bleed: a painted box must not extend past the padding box of the card that holds it
  for (const el of Array.from(document.querySelectorAll('.live-card *, .tour-page-card *, .rk-card *, .live-form-card *'))) {
    const parent = el.parentElement; if (!parent) continue;
    const cs = getComputedStyle(el), pcs = getComputedStyle(parent);
    const painted = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(cs.borderTopWidth) > 0;
    if (!painted) continue;
    const r = el.getBoundingClientRect(), pr = parent.getBoundingClientRect();
    if (!r.width || !pr.width) continue;
    const over = Math.max((pr.left + parseFloat(pcs.paddingLeft)) - r.left, r.right - (pr.right - parseFloat(pcs.paddingRight)));
    if (over > 1.5) v.bleed.push({ sel: String(el.className || el.tagName).slice(0,36), parent: String(parent.className || parent.tagName).slice(0,24), over: +over.toFixed(1) });
  }
  // clip: content cut by an ancestor's hidden overflow (scroll strips are his own pattern, so auto/scroll is exempt)
  for (const el of Array.from(document.querySelectorAll('body *'))) {
    const cs = getComputedStyle(el);
    if (!/(hidden|clip)/.test(cs.overflowX) || /(auto|scroll)/.test(cs.overflowX)) continue;
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) v.clip.push({ sel: String(el.className || el.tagName).slice(0,36), scrollW: el.scrollWidth, clientW: el.clientWidth });
  }
  // empty cell: a cell with nothing in it while its row has content elsewhere (a human decides)
  for (const tr of Array.from(document.querySelectorAll('table tr'))) {
    if (getComputedStyle(tr).display !== 'table-row') continue;
    const cells = Array.from(tr.children).filter(c => getComputedStyle(c).display !== 'none');
    const rowHasText = cells.some(c => (c.innerText || '').trim().length > 0);
    if (!rowHasText) continue;
    for (const c of cells) {
      const has = (c.innerText || '').trim().length > 0 || c.querySelector('img,svg,input,select,button,a,canvas');
      if (!has) v.empty.push({ table: String((tr.closest('table') && tr.closest('table').className) || '').slice(0,20), col: c.dataset.label || c.tagName, rowText: (tr.innerText || '').trim().slice(0,30) });
    }
  }
  // tables: stacked tables must actually stack on a phone
  for (const t of Array.from(document.querySelectorAll('table.is-stacked'))) {
    const cs = getComputedStyle(t);
    const r = t.getBoundingClientRect();
    const overflow = Math.round(r.width) > innerWidth - 2;
    if (innerWidth <= 650 && (cs.display !== 'block' || overflow)) {
      v.table.push({sel:'table.is-stacked', display: cs.display, w: Math.round(r.width), vw: innerWidth});
    }
  }
  // overlap: two painted boxes side by side may not intersect unless one contains the other
  for (const parent of Array.from(document.querySelectorAll('.tour-page-card, .live-card, .live-record, .rk-card, .live-form-card, .rm-dock'))) {
    const kids = Array.from(parent.children).filter(e => {
      const cs = getComputedStyle(e);
      return cs.display !== 'none' && cs.visibility !== 'hidden' && (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(cs.borderTopWidth) > 0 || (e.innerText || '').trim());
    });
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
      const a = kids[i].getBoundingClientRect(), b = kids[j].getBoundingClientRect();
      const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox <= 1 || oy <= 1) continue;
      const contains = (a.left <= b.left && a.top <= b.top && a.right >= b.right && a.bottom >= b.bottom) || (b.left <= a.left && b.top <= a.top && b.right >= a.right && b.bottom >= a.bottom);
      if (contains) continue;
      if (ox * oy < 16) continue;
      v.overlap.push({ parent: String(parent.className || parent.tagName).slice(0,24), a: String(kids[i].className || kids[i].tagName).slice(0,24), b: String(kids[j].className || kids[j].tagName).slice(0,24), x: Math.round(ox), y: Math.round(oy) });
    }
  }
  // stray: text rendered with no card, table, dock or named section owning it
  for (const el of Array.from(document.querySelectorAll('body *'))) {
    const ownText = Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (!ownText) continue;
    if (el.closest('.skip-link, [aria-hidden="true"], .sr-only')) continue;
    if (el.closest('table, .live-card, .tour-page-card, .rk-card, .live-form-card, .live-record, .rm-dock, header, footer, nav, .live-page-heading, .tour-page-head, section, article, li, dl, form, dialog')) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    v.stray.push({ sel: String(el.className || el.tagName).slice(0,32), text: (el.innerText || '').trim().slice(0,24) });
  }
  /* fact list (row 19): on a phone a fact list is one list - every label on one edge,
     every value on the next, the same two edges on every row, measured from the boxes. */
  if (innerWidth <= 650) {
    for (const list of Array.from(document.querySelectorAll('.tour-ws-facts, .pub-t-facts, .ap-sheet-facts, .ap-acct-facts, dl:not([class]), .onboarding-review'))) {
      const rowSel = list.matches('.pub-t-facts') ? 'li' : 'div';
      const labSel = list.matches('.pub-t-facts') ? 'span' : 'dt';
      const valSel = list.matches('.pub-t-facts') ? 'b' : 'dd';
      const rows = Array.from(list.querySelectorAll(':scope > ' + rowSel));
      if (rows.length < 2) continue;
      const labs = [], vals = [], pairs = [];
      for (const r of rows) {
        const l = r.querySelector(labSel), v = r.querySelector(valSel);
        if (!l || !v) continue;
        const lr = l.getBoundingClientRect(), vr = v.getBoundingClientRect();
        if (!lr.width || !vr.width) continue;
        labs.push(Math.round(lr.left * 10) / 10);
        vals.push(Math.round(vr.left * 10) / 10);
        pairs.push({ ll: lr.left, vl: vr.left, vt: vr.top, db: lr.bottom });
      }
      if (labs.length < 2) continue;
      const spread = (a) => Math.round((Math.max(...a) - Math.min(...a)) * 10) / 10;
      const ls = spread(labs), vs = spread(vals);
      const cls = String(list.className || '').slice(0,24);
      /* stacked mode: the value sits under its label on the same left edge. Then there is
         one edge to hold, not two, and the 40px column rule does not apply. */
      const stacked = pairs.every(p => p.vt >= p.db - 2);
      if (stacked) {
        if (ls > 1.5) v.facts.push({ list: cls, mode: 'stacked', why: 'stacked labels do not share one left edge', spread: ls, xs: labs.slice(0,6).join(' ') });
        if (vs > 1.5) v.facts.push({ list: cls, mode: 'stacked', why: 'stacked values do not share one left edge', spread: vs, xs: vals.slice(0,6).join(' ') });
        continue;
      }
      if (ls > 1.5) v.facts.push({ list: cls, why: 'labels start on different edges', spread: ls, xs: labs.slice(0,6).join(' ') });
      if (vs > 1.5) v.facts.push({ list: cls, why: 'values start on different edges', spread: vs, xs: vals.slice(0,6).join(' ') });
      if (Math.min(...vals) - Math.min(...labs) < 40) v.facts.push({ list: cls, why: 'label and value columns too close to read as two columns', gap: Math.round(Math.min(...vals) - Math.min(...labs)) });
    }
  }
  /* a placeholder is a hint inside a field: if the hint does not fit, the field is
     telling the person a truncated sentence. Flag anything within 4px of the edge,
     not only what already clips. */
  for (const el of Array.from(document.querySelectorAll('input[placeholder],textarea[placeholder]'))) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const inner = el.clientWidth - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0);
    if (!(inner > 0) || !el.placeholder) continue;
    const c = document.createElement('canvas').getContext('2d');
    c.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const need = c.measureText(el.placeholder).width;
    if (need > inner - 4) { const par = el.parentElement, gp = par && par.parentElement; v.placeholder.push({ ph: el.placeholder.slice(0,28), need: Math.round(need), inner: Math.round(inner), room: Math.round(inner - need), parent: String((par && par.className) || '').slice(0,32), cols: par ? getComputedStyle(par).gridTemplateColumns : '', gparent: String((gp && gp.className) || '').slice(0,32), gcols: gp ? getComputedStyle(gp).gridTemplateColumns : '' }); }
  }
  /* what this run actually looked at: a zero because nothing was measured
     must not read like a zero because the screen is clean */
  v.measured = {
    tables: document.querySelectorAll('table').length,
    rows: Array.from(document.querySelectorAll('table tr')).filter(t => getComputedStyle(t).display === 'table-row').length,
    controls: document.querySelectorAll('button,a,input,select,textarea').length,
    textNodes: Array.from(document.querySelectorAll('body *')).filter(e => Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim())).length,
    dockCells: document.querySelectorAll('.rm-dock>button').length,
  };
  return v;
};

const results = [];
const measuredRuns = [];
let buildHash = 'unknown';
try { buildHash = execSync('git rev-parse --short HEAD', { cwd }).toString().trim(); } catch {}
console.log(`dist measured: branch ${buildHash} · ${ROUTES.length} route(s) · widths ${WIDTHS.join('/')} · ${new Date().toISOString().slice(0,16).replace('T',' ')}Z`);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const width of WIDTHS) {
  for (const run of ROUTES) {
    const route = run.route;
    const p = await browser.newPage({ viewport: { width, height: 900 } });
    const asAcademy = run.role === 'academy_admin';
    await p.route('**/api/live/**', async r => {
      const path = new URL(r.request().url()).pathname.replace('/api/live','');
      const hit = Object.keys(FX).sort((a,b)=>b.length-a.length).find(k => path === k || path.startsWith(k));
      const me = asAcademy
        ? { user: { ...FX['/me'].user, role:'academy_admin', display_name:'Anita Rao' }, academy: FX['/me'].academy }
        : FX['/me'];
      if(!hit&&path!=='/entries'&&path!=='/me')console.error('UNMATCHED',path);
      const body = path === '/entries' ? { entries } : path === '/me' ? me : (hit ? FX[hit] : (/s$/.test(path) ? [] : {}));
      await r.fulfill({ status:200, contentType:'application/json', body: JSON.stringify(body) });
    });
    if(process.env.DUMP_ERRORS){p.on('pageerror',e=>console.error('PAGEERROR',e.message.slice(0,200)));p.on('console',m=>{if(m.type()==='error')console.error('CONSOLE',m.text().slice(0,200))});}
    await p.goto(`http://127.0.0.1:${port}/${route}`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(900);
    if (run.tab) {
      /* more than one control carries the same label (console tab and legacy nav); click
         them in turn and keep the one that actually renders a page, never assume the first */
      const label = new RegExp('^' + run.tab + '$', 'i');
      const n = await p.locator('button', { hasText: label }).count();
      for (let i = 0; i < n; i++) {
        if (i) { await p.goto(`http://127.0.0.1:${port}/#/app`, { waitUntil: 'networkidle' }); await p.waitForTimeout(600); }
        await p.locator('button', { hasText: label }).nth(i).click({ timeout: 4000 }).catch(()=>{});
        await p.waitForTimeout(700);
        /* the page must also still be the console: a control that navigates to another
           route has not opened the tab, it has left the screen being measured */
        const st = await p.evaluate(() => ({ len: document.body.innerText.trim().length, hash: location.hash }));
        if (st.len > 80 && st.hash === '#/app') break;
        if (st.len > 80) { await p.goto(`http://127.0.0.1:${port}/#/app`, { waitUntil: 'networkidle' }); await p.waitForTimeout(500); }
      }
      await p.waitForTimeout(1000);
    }
    if (route.includes('tournaments')) {
      await p.locator('.tour-page-tabs button', { hasText: 'Participants' }).first().click().catch(()=>{});
      await p.waitForTimeout(700);
    }
    if (process.env.CHECK_BREAK_FACTS) {
      await p.addStyleTag({ content: 'html .tour-ws-facts>div{display:flex!important;justify-content:space-between!important;gap:12px!important}' });
      await p.waitForTimeout(200);
    }
    if (process.env.CHECK_BREAK_OCCLUDE) {
      await p.addStyleTag({ content: 'html .tour-page-table table.is-stacked tbody tr:last-child{transform:translateY(260px)}' });
      await p.waitForTimeout(200);
    }
    if (process.env.CHECK_BREAK_DOCK) {
      await p.addStyleTag({ content: 'html body:has(.rm-dock){padding-bottom:0!important}' });
      await p.waitForTimeout(200);
    }
    if (process.env.CHECK_BREAK_STACKED) {
      await p.addStyleTag({ content: 'html .tour-page-table table.is-stacked td[data-label]{display:block!important}' });
      await p.waitForTimeout(300);
    }
    if (process.env.CHECK_BREAK_ALIGN) {
      await p.addStyleTag({ content: 'html .tour-page-table .tour-page-decide{display:flex!important}' });
      await p.waitForTimeout(300);
    }
    if (process.env.CHECK_BREAK) {
      await p.addStyleTag({ content: 'html .tour-page-table th,html .tour-page-table td{padding:0!important;white-space:normal!important}html .tour-page-table table{table-layout:auto!important}' });
      await p.waitForTimeout(300);
    }
    // route transition: a view change must actually animate
    let moved = 0;
    let rapidFail = '';
    if (route.includes('tournaments')) {
      const before = await p.evaluate(() => document.querySelector('.tour-page-tabs button[aria-selected="true"]')?.textContent?.trim() || '');
      const target = before.startsWith('Schedule') ? 'Participants' : 'Schedule';
      await p.locator('.tour-page-tabs button', { hasText: target }).first().click().catch(()=>{});
      await p.waitForTimeout(40);
      moved = await p.evaluate(() => {
        const anims = document.getAnimations ? document.getAnimations() : [];
        return anims.filter(a => {
          const t = a.effect && a.effect.target;
          if (!t || !t.closest || !t.closest('.live-main, .tb-main')) return false;
          const d = (a.effect.getTiming && a.effect.getTiming().duration) || 0;
          return a.playState === 'running' && d > 0;
        }).length;
      });
      await p.waitForTimeout(500);
      // rapid switches during the transition: five in a row, then no stale frame
      const tabs = await p.locator('.tour-page-tabs button').all();
      const order = [];
      for (let i = 0; i < 5 && tabs.length; i++) { const t = tabs[i % tabs.length]; order.push((await t.textContent() || '').trim()); await t.click().catch(()=>{}); await p.waitForTimeout(45); }
      await p.waitForTimeout(450);
      const stale = await p.evaluate((want) => {
        const main = document.querySelector('.tb-main');
        if (!main) return { bad: 1, why: 'no view container' };
        const sel = document.querySelector('.tour-page-tabs button[aria-selected="true"]');
        const shown = (sel && sel.textContent || '').trim();
        // a stale frame is the view container itself left translucent, or an animation still running long after its 200ms
        const mainOpacity = parseFloat(getComputedStyle(main).opacity);
        const stillRunning = (document.getAnimations ? document.getAnimations() : []).filter(a => {
          const t = a.effect && a.effect.target;
          return t === main && a.playState === 'running';
        }).length;
        const leftovers = (mainOpacity < 0.99 ? 1 : 0) + stillRunning;
        return { bad: (shown === want ? 0 : 1) + (leftovers ? 1 : 0), why: 'shown=' + shown + ' want=' + want + ' leftovers=' + leftovers };
      }, order[order.length - 1]);
      if (stale.bad) rapidFail = stale.why;
    }
    // measure the entries table itself: the transition test leaves another tab active
    if (route.includes('tournaments')) {
      await p.locator('.tour-page-tabs button', { hasText: 'Participants' }).first().click().catch(()=>{});
      await p.waitForTimeout(700);
    }
    const v = await p.evaluate(collect);
    /* occlusion (row 18): a fixed bar may sit over the page only if every item can be
       scrolled clear of it. So the check is reachability, not "no overlap at rest":
       at the bottom of the page nothing may sit under the dock, at the top nothing
       may sit under the header. */
    const occl = async (where) => p.evaluate((w) => {
      const bars = Array.from(document.querySelectorAll('body *')).filter(e => {
        const cs = getComputedStyle(e), r = e.getBoundingClientRect();
        return (cs.position === 'fixed' || cs.position === 'sticky') && cs.display !== 'none' && r.height > 20 && r.width > 150 && !e.classList.contains('skip-link');
      });
      const items = Array.from(document.querySelectorAll('table.is-stacked tbody tr, .live-record, .tour-page-card > p, main li'));
      const out = [];
      for (const it of items) {
        const ir = it.getBoundingClientRect();
        if (!ir.width || !ir.height) continue;
        for (const bar of bars) {
          if (bar.contains(it)) continue;
          const br = bar.getBoundingClientRect();
          /* a bar at the bottom of the screen is checked at the bottom of the page;
             a bar at the top is checked at the top. Content passing under a sticky
             header mid-scroll is the pattern, not the fault. */
          const zone = br.top > innerHeight / 2 ? 'bottom' : 'top';
          if (zone !== w) continue;
          const ox = Math.min(ir.right, br.right) - Math.max(ir.left, br.left);
          const oy = Math.min(ir.bottom, br.bottom) - Math.max(ir.top, br.top);
          if (ox <= 1 || oy <= 1) continue;
          out.push({ where: w, item: String(it.className || it.tagName).slice(0,20), text: (it.innerText || '').trim().slice(0,16), bar: String(bar.className || bar.tagName).slice(0,18), overlapY: Math.round(oy) });
        }
      }
      return out;
    }, where);
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(500);
    v.occlude = await occl('bottom');
    if (process.env.DUMP === 'dock') console.error('GEOM', width, route, JSON.stringify(await p.evaluate(() => {
      const d = document.querySelector('.rm-dock');
      const items = Array.from(document.querySelectorAll('table.is-stacked tbody tr, .live-record'));
      const last = items[items.length - 1];
      return { dockTop: d ? Math.round(d.getBoundingClientRect().top) : null, n: items.length, lastBottom: last ? Math.round(last.getBoundingClientRect().bottom) : null, scrollY: Math.round(window.scrollY), docH: Math.round(document.documentElement.scrollHeight), vh: innerHeight };
    })));
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(400);
    v.occlude = v.occlude.concat(await occl('top'));
    if (route.includes('tournaments') && moved === 0) v.transition.push({sel:'view change', running: 0});
    if (rapidFail) v.transition.push({sel:'rapid switch', why: rapidFail});
    const activeTab = await p.evaluate(() => { const b = document.querySelector('.tour-page-tabs button[aria-selected="true"]'); return b ? (b.textContent || '').trim() : ''; }).catch(() => '');
    /* a proof route that rendered nothing is not a pass, it is a blind spot */
    if (!v.measured.textNodes) v.coverage.push({ route: route + (run.tab ? ' /' + run.tab : ''), width });
    measuredRuns.push({ width, route: route + (run.tab ? ' /' + run.tab : ''), tab: activeTab, ...v.measured });
    for (const [rule, list] of Object.entries(v)) { if (rule === 'measured') continue; results.push({ rule, width, route, count: list.length, sample: list[0] ? JSON.stringify(list[0]) : '', all: list }); }
    if (process.env.DUMP === 'dock') console.error('DOCK', width, route, await p.evaluate(() => getComputedStyle(document.body).paddingBottom + ' | dock=' + (document.querySelector('.rm-dock') ? getComputedStyle(document.querySelector('.rm-dock')).display : 'none')));
    if (process.env.DUMP === 'colour') { console.error('COLOUR', width, route, JSON.stringify(v.colour.slice(0,12))); }
    if (process.env.DUMP === 'radius') { console.error('RADIUS', width, route, JSON.stringify(v.radius.slice(0,16))); }
    if (process.env.DUMP === 'gap') { console.error('GAPS', width, route, JSON.stringify(v.gap.slice(0,14))); }
    if (process.env.DUMP === 'spacing') { const agg = {}; for (const t of v.spacing) { const k = t.prop + ':' + t.val + ' ' + t.sel; agg[k] = (agg[k]||0)+1; } console.error('SPACING', width, route, JSON.stringify(Object.entries(agg).sort((a,b)=>b[1]-a[1]).slice(0,25))); }
    if (process.env.DUMP === 'type') { const agg = {}; for (const t of v.type) { const k = t.size + ' ' + t.sel; agg[k] = (agg[k]||0)+1; } console.error('TYPE', width, route, JSON.stringify(Object.entries(agg).sort((a,b)=>b[1]-a[1]).slice(0,40))); }
    await p.close();
  }
}
await browser.close(); server.kill();

const RULES = {
  type: 'type steps 44/34/24/20/17/15/14/12 (his scale)',
  spacing: 'spacing scale on cards and controls only (4/8/12/16/24/32/40/48/64)',
  radius: 'his radius sheet: cards 24-48, inputs 24-30, buttons round, nested = parent-gap',
  colour: 'ten colours only (roam palette)',
  gap: 'adjacent controls and card-to-card gap >= 4px',
  badge: 'count badge clear of its icon glyph',
  hit: '44px hit area on interactive controls (status chips excluded)',
  table: 'stacked table must stack at phone width',
  transition: 'a route change runs a real transition',
  rule: 'a rule at every grouping change (row hairline, heading rule)',
  label: 'a dock or bottom-bar label fits its own cell at 320 and 390',
  column: 'table columns separated (no cell touching its neighbour)',
  action: 'a row action sits inside its own row and over no other row',
  align: 'one row is one row: every column divider at the same y, measured from the rendered boxes',
  bleed: 'no painted box extends past the padding box of the card that holds it',
  clip: 'no content cut by a hidden-overflow ancestor',
  empty: 'no empty cell in a row that has content elsewhere (flagged for review, not silently passed)',
  overlap: 'no two painted boxes in a row intersect unless one contains the other',
  stray: 'no text rendered outside a card, table, dock or named section that owns it',
  stacked: 'a stacked phone item is one item: divider at one offset, label/value columns aligned down the list, item gap on the scale',
  occlude: 'nothing readable sits under a fixed or sticky bar (dock, header) at any width',
  facts: 'a fact list on a phone is one list: labels on one edge, values on the next, the same two edges on every row',
  placeholder: 'a placeholder fits its field with room at the edge (4px minimum)',
  coverage: 'every proof route renders something (a route with no text is a blind spot, not a pass)',
};
const rows = Object.keys(RULES).map(rule => {
  const hits = results.filter(r => r.rule === rule);
  const total = hits.reduce((a,b)=>a+b.count,0);
  const worst = hits.slice().sort((a,b)=>b.count-a.count)[0];
  if (rule === 'rule' || rule === 'type' || rule === 'spacing' || rule === 'radius') console.error('RULE-DETAIL', rule, JSON.stringify(hits.filter(h=>h.count).map(h=>[h.width,h.route,h.count,h.sample])));
  return { rule: RULES[rule], violations: total, worst: worst && worst.count ? `${worst.width}px ${worst.route} x${worst.count} ${worst.sample}` : '' };
});
const pad = (s,n) => String(s).padEnd(n).slice(0,n);
const totals = measuredRuns.reduce((a, m) => ({ tables: a.tables + m.tables, rows: a.rows + m.rows, controls: a.controls + m.controls, textNodes: a.textNodes + m.textNodes, dockCells: a.dockCells + m.dockCells }), { tables: 0, rows: 0, controls: 0, textNodes: 0, dockCells: 0 });
const MEASURED = `tables ${totals.tables} · rows ${totals.rows} · controls ${totals.controls} · text ${totals.textNodes} · dock ${totals.dockCells}`;
for (const m of measuredRuns) console.log('  measured ' + pad(m.route, 26) + pad(m.width + 'px', 8) + (m.tab ? 'tab ' + pad(m.tab, 14) : 'tab -             ') + `tables ${m.tables} rows ${m.rows} controls ${m.controls} text ${m.textNodes} dock ${m.dockCells}`);
console.log('\n' + pad('RULE',46) + pad('VIOLATIONS',12) + pad('MEASURED (this run)',34) + 'WORST');
console.log('-'.repeat(140));
for (const r of rows) console.log(pad(r.rule,46) + pad(r.violations,12) + pad(MEASURED,34) + r.worst);
/* advisory rows are reported for a human to accept or reject; they never gate the build */
const ADVISORY = ['empty'];
const gating = rows.filter(r => !ADVISORY.some(a => RULES.empty === r.rule && a === 'empty'));
const failed = gating.filter(r => r.violations > 0).length;
console.log('-'.repeat(110));
console.log(`${gating.length - failed}/${gating.length} rules pass` + (rows.length - gating.length ? ` (+${rows.length - gating.length} advisory row reported, does not gate)` : ''));
process.exit(failed ? 1 : 0);

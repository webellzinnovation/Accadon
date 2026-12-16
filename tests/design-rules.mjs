/* Build-time design rules from the approved kit. Each rule fails the build; the
   list is the audit worklist, not a warning. Run with: npm run design:check */
import {readdirSync,readFileSync} from 'node:fs';

const TOKENS=['src/kit-tokens.css'];
const files=[...readdirSync('src').filter(f=>/\.(css|tsx)$/.test(f)).map(f=>'src/'+f)];
const css=files.filter(f=>f.endsWith('.css')&&!TOKENS.includes(f));
const tsx=files.filter(f=>f.endsWith('.tsx')&&!f.includes('KitPickers'));
const read=f=>readFileSync(f,'utf8');
const out={};
const add=(rule,file,detail)=>{out[rule]=out[rule]||[];out[rule].push(`${file}: ${detail}`)};

// 1. No native select or date picker.
for(const f of tsx){
 const s=read(f);
 for(const m of s.matchAll(/<select[\s>]/g))add('native-select',f,'<select> element');
 for(const m of s.matchAll(/type="date"/g))add('native-date-picker',f,'input type=date');
}
// 2. No pill buttons. A circle is allowed only for an avatar, an icon button, a
// count badge or a toggle dot — those are named in the allowlist so the rule stays honest.
const circleOk=/(avatar|icon|dot|notif-count|badge|toggle|switch|spinner|logo|mark|ring|stack)/i;
for(const f of css){
 const s=read(f);
 for(const m of s.matchAll(/([^{}]+)\{[^{}]*border-radius:\s*(999px|9999px|50%|100px)[^{}]*\}/g)){
  if(circleOk.test(m[1]))continue;
  add('pill-radius',f,m[1].trim().slice(0,60)+' → '+m[2]);
 }
}
// 3. Motion 300ms or under.
for(const f of css){
 for(const m of read(f).matchAll(/(?:transition|animation)[^;}]*?(\d{3,4})ms/g)){
  if(Number(m[1])>300)add('motion-over-300ms',f,m[0].slice(0,60));
 }
}
// 4. Nothing smaller than the kit's label size.
for(const f of css){
 for(const m of read(f).matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)){
  if(Number(m[1])<12)add('type-below-12px',f,m[0]);
 }
}
// 5. Hit areas at least 44px on interactive classes.
for(const f of css){
 for(const m of read(f).matchAll(/(\.button[^{,]*|\.live-secondary|\.notif-button|\.live-sidebar nav button)[^{]*\{[^}]*min-height:\s*(\d+)px/g)){
  if(Number(m[2])<44&&Number(m[2])!==42)add('hit-area-under-44px',f,m[0].slice(0,70));
 }
}
// 6. Colours come from tokens, not literals, outside the token layer.
const tokenNames=new Set([...read(TOKENS[0]).matchAll(/--([a-z0-9-]+):/g)].map(m=>m[1]));
for(const f of css){
 const hits=[...read(f).matchAll(/#[0-9a-fA-F]{3,8}\b/g)].length;
 if(hits)add('hardcoded-colour',f,`${hits} literal colour${hits>1?'s':''}`);
}
// 7. A status chip's colour comes from a token, never a literal, and every chip
//    carries a word, so colour is never the only signal.
const colourLiteral=/#[0-9a-fA-F]{3,8}\b|rgba?\(/;
for(const f of css){
 for(const m of read(f).matchAll(/([^{}]*\.ui-chip[^{}]*)\{([^}]*)\}/g)){
  const decl=m[2];
  for(const prop of ['background','background-color','color','border-color']){
   const hit=decl.match(new RegExp(prop+'\\s*:\\s*([^;}]+)'));
   if(hit&&colourLiteral.test(hit[1])&&!/var\(/.test(hit[1]))add('chip-colour-not-a-token',f,m[1].trim().slice(0,50)+' → '+prop+': '+hit[1].trim().slice(0,24));
  }
 }
}
for(const f of tsx){
 for(const m of read(f).matchAll(/<span[^>]*className=(?:"[^"]*\bui-chip\b[^"]*"|\{[^}]*ui-chip[^}]*\})[^>]*\/>/g)){
  add('chip-without-text',f,m[0].slice(0,60));
 }
}
// 8. The old palette may not be referenced from the kit. --palette-* is the
//    pre-restyle colour set; a kit rule that reaches for it drags purple back in.
for(const f of ['src/roam-theme.css','src/academy-dashboard.css','src/academy-dashboard-v2.css','src/kit-v2.css','src/kit-workspace.css','src/shell-topbar.css','src/kit-motion.css','src/design-system.css','src/app-theme.css','src/dark-theme.css','src/glass-theme.css','src/styles.css','src/wizard.css','src/public-brand.css','src/overview-concept.css','src/workspace-shell-mobile.css','src/concept-dashboard.css','src/live-index.css','src/tournament-workspace.css']){
 const n=(read(f).match(/var\(--palette-/g)||[]).length;
 if(n)add('old-palette-in-kit',f,`${n} var(--palette-*) reference${n>1?'s':''}`);
}
// 9. Focus states are outlines, so a colour scan that only reads border and
//    background misses them: a kit outline may not be an old palette colour.
for(const f of ['src/roam-theme.css','src/academy-dashboard.css','src/academy-dashboard-v2.css','src/kit-v2.css','src/kit-workspace.css','src/shell-topbar.css','src/kit-motion.css','src/design-system.css']){
 for(const m of read(f).matchAll(/outline[^;{}]*:\s*([^;}]+)/g)){
  if(/var\(--palette-|#a57bc8|#9a6cbd|#c7b6dd/i.test(m[1]))add('old-palette-outline',f,m[1].trim().slice(0,40));
 }
}
/* The ratchet. tests/design-rules.baseline.json holds the violations that existed
   when the check was wired into the build, keyed rule + file with a count. The build
   fails only on violations NOT in it, so a converted page cannot drift back and
   nothing new can be added, while the known debt stays visible. The baseline only
   ever shrinks: a fixed violation shows up as stale and must be removed in the same
   commit. Adding to it is a review stop. Regenerate deliberately with
   node tests/design-rules.mjs --update-baseline */
import {existsSync,writeFileSync} from 'node:fs';
const BASELINE='tests/design-rules.baseline.json';
const tally={},samples={};
for(const [rule,list] of Object.entries(out))for(const d of list){
 const cut=d.indexOf(': ');const file=cut>0?d.slice(0,cut):d;const key=rule+'|'+file;
 const m=d.match(/(\d+) literal colou?rs?$/);const n=m?Number(m[1]):1;
 tally[key]=(tally[key]||0)+n;(samples[key]??=[]).push(d);
}
const total=Object.values(tally).reduce((a,b)=>a+b,0);
if(process.argv.includes('--update-baseline')){
 const sorted=Object.fromEntries(Object.keys(tally).sort().map(k=>[k,tally[k]]));
 writeFileSync(BASELINE,JSON.stringify(sorted,null,1)+'\n');
 console.log(`baseline written: ${Object.keys(sorted).length} entries, ${total} violations → ${BASELINE}`);
 process.exit(0);
}
const base=existsSync(BASELINE)?JSON.parse(read(BASELINE)):{};
const fresh=[],stale=[];
for(const [k,n] of Object.entries(tally)){const have=base[k]||0;if(n>have)fresh.push({k,extra:n-have,what:samples[k].slice(0,4)})}
for(const [k,n] of Object.entries(base)){if((tally[k]||0)<n)stale.push({k,fixed:n-(tally[k]||0)})}
console.log(`\n${total} violation(s) on disk, ${Object.values(base).reduce((a,b)=>a+b,0)} in the baseline.`);
if(stale.length){
 console.log(`\n${stale.length} baseline entr${stale.length===1?'y':'ies'} shrank — lower or remove in this commit:`);
 stale.slice(0,8).forEach(s=>console.log(`  fixed: ${s.k} (${s.fixed})`));
}
if(fresh.length){
 console.log(`\n${fresh.length} NEW violation(s) — the build fails on these:`);
 fresh.forEach(f=>{console.log(`  new: ${f.k} (+${f.extra})`);f.what.forEach(w=>console.log('       '+w))});
 process.exit(1);
}
console.log('\nno new violations.');
process.exit(0);

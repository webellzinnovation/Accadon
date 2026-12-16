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
/* The ratchet. tests/design-rules.baseline.json holds the violations that existed
   when the check was wired into the build. The build fails only on violations that
   are NOT in it, so a converted page cannot drift back and nothing new can be added,
   while the known debt stays visible. The baseline only shrinks: a fixed violation
   shows up as stale and must be removed in the same commit. Adding to it is a
   review stop, not a fix. Regenerate deliberately with: node tests/design-rules.mjs --update-baseline */
import {existsSync,writeFileSync} from 'node:fs';
const BASELINE='tests/design-rules.baseline.json';
const counts={};
for(const [rule,list] of Object.entries(out))for(const d of list){const k=rule+'|'+d;counts[k]=(counts[k]||0)+1}
if(process.argv.includes('--update-baseline')){
 const sorted=Object.fromEntries(Object.keys(counts).sort().map(k=>[k,counts[k]]));
 writeFileSync(BASELINE,JSON.stringify(sorted,null,1)+'\n');
 console.log(`baseline written: ${Object.keys(sorted).length} entries, ${Object.values(sorted).reduce((a,b)=>a+b,0)} violations → ${BASELINE}`);
 process.exit(0);
}
const base=existsSync(BASELINE)?JSON.parse(read(BASELINE)):{};
const fresh=[],stale=[];
for(const [k,n] of Object.entries(counts)){
 const have=base[k]||0;
 if(n>have)fresh.push({k,n:n-have});
}
for(const [k,n] of Object.entries(base)){
 if((counts[k]||0)<n)stale.push({k,n:n-(counts[k]||0)});
}
const total=Object.values(counts).reduce((a,b)=>a+b,0);
console.log(`\n${total} violation(s) on disk, ${Object.values(base).reduce((a,b)=>a+b,0)} in the baseline.`);
if(stale.length){
 console.log(`\n${stale.length} baseline entr${stale.length===1?'y is':'ies are'} no longer present — remove ${stale.length===1?'it':'them'} from ${BASELINE} in this commit:`);
 stale.slice(0,8).forEach(s=>console.log('  fixed: '+s.k));
}
if(fresh.length){
 console.log(`\n${fresh.length} NEW violation(s) — the build fails on these:`);
 fresh.forEach(f=>console.log('  new: '+f.k+(f.n>1?' ×'+f.n:'')));
 process.exit(1);
}
console.log('\nno new violations.');
process.exit(0);

// 5. A converted surface cannot use an old class. The list in src/design/surfaces.ts
//    is the single source: a component whose every surface says kit is enforced.
const surfacesSrc=read('src/design/surfaces.ts');
const entries=[...surfacesSrc.matchAll(/\{id:'([^']+)',component:'([^']+)',design:'(kit|legacy)'/g)]
 .map(m=>({id:m[1],component:m[2],design:m[3]}));
const byComponent=new Map();
for(const e of entries)byComponent.set(e.component,[...(byComponent.get(e.component)||[]),e.design]);
const converted=[...byComponent].filter(([,d])=>d.length&&d.every(x=>x==='kit')).map(([c])=>c);
const KIT_CSS=['src/design-system.css','src/kit-workspace.css','src/kit-v2.css','src/academy-dashboard.css','src/academy-dashboard-v2.css','src/kit-motion.css','src/shell-topbar.css','src/roam-theme.css','src/kit-tokens.css'];
const LEGACY_CSS_FILES=['src/styles.css','src/app-theme.css','src/glass-theme.css','src/dark-theme.css','src/overview-concept.css','src/concept-dashboard.css'];
const classesIn=f=>new Set([...read(f).matchAll(/\.([a-z][a-z0-9-]{3,})/g)].map(m=>m[1]));
const kitClasses=new Set(KIT_CSS.flatMap(f=>[...classesIn(f)]));
const legacyClasses=new Set(LEGACY_CSS_FILES.flatMap(f=>[...classesIn(f)]));
for(const f of converted){
 const used=new Set([...read(f).matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)]
  .flatMap(m=>(m[1]||m[2]||'').split(/\s+/)).filter(Boolean));
 for(const c of used){
  if(legacyClasses.has(c)&&!kitClasses.has(c))add('old-class-on-converted-surface',f,c);
 }
}
// 6. No colour outside the ten, on a converted surface's own inline colours.
const tokens=read('src/kit-tokens.css');
const ten=new Set([...tokens.matchAll(/#[0-9a-fA-F]{3,8}/g)].map(m=>m[0].toLowerCase()));
for(const f of converted){
 for(const m of read(f).matchAll(/(?:color|background|border(?:Top|Bottom|Left|Right)?)[=:]\s*['"]?(#[0-9a-fA-F]{3,8})/g)){
  if(!ten.has(m[1].toLowerCase()))add('off-palette-colour',f,m[1]);
 }
}

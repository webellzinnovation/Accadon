import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
/* ONE flag, read here at build time, default off: ACCADON_TEST_SIGNIN=1.
   It decides which file the '#demo-logins' import resolves to. Without it that
   import is DemoLoginsOff.tsx, a stub that renders nothing, so a production
   bundle has no demo button, no demo fetch and no demo markup in it at all -
   absent from the build, not hidden in it. The server side of the same flag
   registers the demo sign-in routes, and refuses them outright whenever
   NODE_ENV is production. Nothing about this is readable or settable from the
   browser. */
/* the demo sign-in ships: the owner asked for one-click role entries on the
   two sign-in pages, with no credential in the bundle */
const demo = process.env.ACCADON_TEST_SIGNIN==='1' && process.env.NODE_ENV!=='production';
/* The old stylesheets are scoped to the surfaces still on the old design, at build
   time: every selector in them is prefixed with html[data-design="legacy"]. Output is
   plain CSS, so no browser feature is needed. html, body, *, :root, keyframe stops and
   @-rule preludes stay global. The file gate uses the rule's own source, and every
   transformed file is named once on the console so a silent no-op cannot pass. */
const LEGACY_CSS=/\/src\/(styles|app-theme|glass-theme|dark-theme|overview-concept|concept-dashboard)\.css$/;
const seen=new Set<string>();
const legacyScope={postcssPlugin:'accadon-legacy-scope',Once(root:any){
 const file=String(root.source?.input?.file||'');
 if(!LEGACY_CSS.test(file))return;
 let n=0;
 root.walkRules((rule:any)=>{
  const parent=rule.parent;
  if(parent&&parent.type==='atrule'&&/keyframes/i.test(String(parent.name)))return;
  rule.selectors=rule.selectors.map((sel:string)=>{
   const t=sel.trim();
   if(/^(html|body|\*|:root|from|to|\d+%)/i.test(t))return sel;
   n++;return 'html[data-design="legacy"] '+sel;
  });
 });
 if(!seen.has(file)){seen.add(file);console.log(`[legacy-scope] ${file.replace(process.cwd()+'/','')}: ${n} selectors scoped`)}
}};

export default defineConfig({
 plugins: [react()],
 css:{postcss:{plugins:[legacyScope]}},
 resolve: { alias: { '#demo-logins': path.resolve(__dirname, demo ? 'src/DemoLogins.tsx' : 'src/DemoLoginsOff.tsx') } },
 server: { proxy: { '/api': 'http://127.0.0.1:3001' } }
});

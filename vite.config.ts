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
const demo = process.env.ACCADON_TEST_SIGNIN === '1';
export default defineConfig({
 plugins: [react()],
 resolve: { alias: { '#demo-logins': path.resolve(__dirname, demo ? 'src/DemoLogins.tsx' : 'src/DemoLoginsOff.tsx') } },
 server: { proxy: { '/api': 'http://127.0.0.1:3001' } }
});

/// <reference types="vite/client" />
/* Resolved by vite.config.ts to the demo buttons or to a stub that renders
   nothing, chosen at build time by ACCADON_TEST_SIGNIN=1. */
declare module '#demo-logins' {
 export function DemoLogins(props:{portal:'workspace'|'partner'|'superadmin';onDone:()=>Promise<void>|void;onError:(m:string)=>void}): import('react').ReactElement | null;
}

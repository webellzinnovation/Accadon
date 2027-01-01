/* The production half of the '#demo-logins' alias: no demo code, no fetch, no
   markup. A build without ACCADON_TEST_SIGNIN=1 bundles this file instead of
   DemoLogins.tsx, so the demo buttons are absent from the build rather than
   hidden inside it. */
export function DemoLogins(_props:{portal:'workspace'|'partner'|'superadmin';onDone:()=>Promise<void>|void;onError:(m:string)=>void}){
 return null;
}

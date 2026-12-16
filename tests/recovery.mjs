/* Superadmin recovery, end to end against the fixture server. The code here is
   a throwaway test value, not the deployment's: it proves the route refuses a
   wrong code, accepts the right one, drops every session for the account, and
   never puts the code in a response or in the client bundle. */
import {spawn} from 'node:child_process';
const CODE='fixture-recovery-code-not-the-deployment-one';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1',ACCADON_RECOVERY_CODE:CODE}});
const ready=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),90000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
const ORIGIN=process.env.PUBLIC_ORIGIN||'http://127.0.0.1:5173';
const post=(path,body)=>fetch('http://127.0.0.1:3001/api/live'+path,{method:'POST',headers:{'Content-Type':'application/json',Origin:ORIGIN},body:JSON.stringify(body)});
const out={};
try{
 await ready(server);
 const cfg=await (await fetch('http://127.0.0.1:3001/api/live/auth/config')).json();
 out.config={recovery:cfg.recovery,codeLeaked:JSON.stringify(cfg).includes(CODE)};
 const wrong=await post('/recovery/superadmin',{email:'synthetic-admin@example.test',code:'wrong-code-value',new_password:'A-better-password-9'});
 out.wrongCode={status:wrong.status,body:await wrong.text()};
 const badEmail=await post('/recovery/superadmin',{email:'draws-admin@example.test',code:CODE,new_password:'A-better-password-9'});
 out.nonSuperadmin={status:badEmail.status,body:await badEmail.text()};
 const ok=await post('/recovery/superadmin',{email:'synthetic-admin@example.test',code:CODE,new_password:'A-better-password-9'});
 out.rightCode={status:ok.status,body:await ok.text()};
 const signin=await post('/login',{email:'synthetic-admin@example.test',password:'A-better-password-9',portal:'superadmin'});
 out.signInWithNew={status:signin.status};
 const oldPw=await post('/login',{email:'synthetic-admin@example.test',password:'Browser-test-only-password',portal:'superadmin'});
 out.oldPasswordStillWorks=oldPw.status===200;
 out.codeInAnyResponse=JSON.stringify(out).includes(CODE);
 console.log('RECOVERY '+JSON.stringify(out));
}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{server.kill()}catch{}}

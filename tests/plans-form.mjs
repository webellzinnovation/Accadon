/* The plan form writes pricing, so it is tested against the fixture, never the
   live database: create a plan, edit every field of it, read it back, and make
   sure the server refuses the inputs a form must never let through. */
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const ready=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),90000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
const BASE='http://127.0.0.1:3001/api/live',ORIGIN='http://127.0.0.1:5173';
let cookie='';
async function call(path,method='GET',body){
 const r=await fetch(BASE+path,{method,headers:{'Content-Type':'application/json',Origin:ORIGIN,...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});
 const set=r.headers.getSetCookie?.()||[];
 for(const c of set){const m=/accadon_session=([^;]+)/.exec(c);if(m)cookie='accadon_session='+m[1]}
 let j=null;try{j=await r.json()}catch{}
 return {status:r.status,body:j};
}
const out={};
try{
 await ready(server);
 out.signin=(await call('/test/signin','POST',{email:'synthetic-admin@example.test'})).status;
 out.create=await call('/console/plans','POST',{id:'test-plan',name:'Test Plan',monthly_price_inr:499,sort:9,limits:{students:25,staff_seats:3,website:true,custom_domain:false,features:['Website builder','Priority support']}});
 out.edit=await call('/console/plans/test-plan','PATCH',{name:'Test Plan Renamed',monthly_price_inr:799,limits:{students:40,staff_seats:5,website:false,custom_domain:true,features:['Custom domain','Unlimited players']}});
 const list=await call('/console/plans');
 const p=(list.body?.plans||[]).find(x=>x.id==='test-plan');
 out.readBack=p?{name:p.name,price:p.monthly_price_inr,students:p.limits?.students,seats:p.limits?.staff_seats,website:p.limits?.website,domain:p.limits?.custom_domain,features:p.limits?.features}:null;
 out.duplicateId=(await call('/console/plans','POST',{id:'test-plan',name:'Again',monthly_price_inr:1,limits:{}})).status;
 out.blankName=(await call('/console/plans','POST',{id:'blank-name',name:'  ',monthly_price_inr:1,limits:{}})).status;
 out.negativePrice=(await call('/console/plans','POST',{id:'neg-price',name:'Neg',monthly_price_inr:-5,limits:{}})).status;
 out.zeroStudents=(await call('/console/plans','POST',{id:'zero-students',name:'Zero',monthly_price_inr:1,limits:{students:0}})).status;
 out.textStudents=(await call('/console/plans','POST',{id:'text-students',name:'Text',monthly_price_inr:1,limits:{students:'many'}})).status;
 const after=await call('/console/plans');
 out.existingPlansUntouched=(after.body?.plans||[]).filter(x=>x.id!=='test-plan').map(x=>({id:x.id,price:x.monthly_price_inr,name:x.name}));
 console.log('PLANS '+JSON.stringify(out));
}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{server.kill()}catch{}}

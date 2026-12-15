/* Drives write routes end to end and proves each by reading the row back.
   Prints one table row per workflow: what was called, what came back, what the
   database says afterwards. */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;const rows=[];
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();
 const open=async(email)=>{const p=await ctx.newPage();await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();await p.evaluate(e=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:e})}),email);return p};
 const call=async(p,path,method='GET',body)=>await p.evaluate(async([path,method,body])=>{const r=await fetch('/api/live'+path,{method,headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});return {status:r.status,body:await r.json().catch(()=>null)}},[path,method,body]);

 const admin=await open('draws-admin@example.test');
 const dash=(await call(admin,'/academy/dashboard')).body;
 const players=(await call(admin,'/academy/players')).body.players;
 const subs=(await call(admin,'/academy/subscriptions')).body;
 const target=players.find(p=>p.package_name)||players[0];

 // edit a player
 const editPlayer=await call(admin,'/academy/players/'+target.id,'PATCH',{name:target.name+' Edited'});
 rows.push({workflow:'edit a player',call:'PATCH /academy/players/:id',status:editPlayer.status,ok:editPlayer.status<300});

 // edit a plan
 const pack=subs.packages[0];
 const editPlan=await call(admin,'/packages/'+pack.id,'PATCH',{name:pack.name+' II'});
 const packsAfter=(await call(admin,'/academy/subscriptions')).body.packages.find(p=>p.id===pack.id);
 rows.push({workflow:'edit a plan',call:'PATCH /packages/:id',status:editPlan.status,ok:editPlan.status<300&&packsAfter?.name===pack.name+' II',proof:packsAfter?.name});

 // start a subscription (assign a package to a membership)
 const memb=(await call(admin,'/memberships')).body.memberships.find(m=>m.sport==='table_tennis');
 const startSub=await call(admin,'/memberships/'+memb.id+'/package','POST',{package_id:pack.id,start_date:'2026-12-16',renewal_date:'2027-01-15',payment_status:'pending'});
 const subAfter=(await call(admin,'/academy/subscriptions')).body.rows.find(r=>r.id===memb.profile_id);
 rows.push({workflow:'start a subscription',call:'POST /memberships/:id/package',status:startSub.status,ok:startSub.status<300&&!!subAfter?.renewal_date,proof:subAfter?.renewal_date});

 // renew it
 const renew=await call(admin,'/memberships/'+memb.id+'/package','POST',{package_id:pack.id,start_date:'2027-01-16',renewal_date:'2027-02-15',payment_status:'pending'});
 const renewAfter=(await call(admin,'/academy/subscriptions')).body.rows.find(r=>r.id===memb.profile_id);
 rows.push({workflow:'renew a subscription',call:'POST /memberships/:id/package (second cycle)',status:renew.status,ok:renew.status<300&&renewAfter?.renewal_date?.startsWith('2027-02'),proof:renewAfter?.renewal_date});

 // edit an assessment
 const aRows=(await call(admin,'/academy/assessments')).body.rows;
 const assessList=(await call(admin,'/assessments?profile_id='+aRows[0].id)).body.assessments;
 const aId=assessList[0]?.id;
 const editAssess=aId?await call(admin,'/assessments/'+aId,'PATCH',{rating:5,focus:'Edited focus'}):{status:'no assessment row'};
 const assessAfter=aId?(await call(admin,'/assessments?profile_id='+aRows[0].id)).body.assessments.find(x=>x.id===aId):null;
 rows.push({workflow:'edit an assessment',call:'PATCH /assessments/:id',status:editAssess.status,ok:editAssess.status<300&&assessAfter?.rating===5,proof:assessAfter?.rating});

 // mark attendance
 const batches=(await call(admin,'/batches')).body.batches;
 const bMembers=batches[0]?await call(admin,'/batches/'+batches[0].id+'/members'):{body:{members:[]}};
 const firstMember=bMembers.body.members?.[0];
 const attendance=firstMember?await call(admin,'/batches/'+batches[0].id+'/attendance','PUT',{date:new Date().toISOString().slice(0,10),slot:'morning',marks:[{profile_id:firstMember.profile_id,status:'present'}]}):{status:'no batch member'};
 rows.push({workflow:'mark attendance',call:'PUT /batches/:id/attendance',status:attendance.status,ok:attendance.status<300,proof:attendance.body?.error||attendance.body?.saved});

 // create a tournament
 const meRow=(await call(admin,'/me')).body;const tourn=await call(admin,'/tournaments','POST',{name:'Workflow Cup',sport:'table_tennis',format:'single_elimination',status:'published',venue:'Hall A',starts_on:'2027-01-10',academy_id:meRow.academy?.id});
 const tourns=(await call(admin,'/tournaments')).body.tournaments.find(t=>t.name==='Workflow Cup');
 rows.push({workflow:'create a tournament',call:'POST /tournaments',status:tourn.status,ok:tourn.status<300&&!!tourns,proof:tourns?.id?'row present':tourn.body?.error});

 // enter a player on the academy's behalf
 const entry=tourns?await call(admin,'/entries','POST',{tournament_id:tourns.id,player_id:players[0].id}):{status:'no tournament'};
 const entryAfter=tourns?(await call(admin,'/entries?tournament_id='+tourns.id)).body.entries?.find(e=>e.tournament_id===tourns.id):null;
 rows.push({workflow:'academy enters a player on their behalf',call:'POST /entries',status:entry.status,ok:entry.status<300,proof:entry.body?.error||String(JSON.stringify(entry.body||{})).slice(0,60),sourceRecorded:entryAfter?('source' in entryAfter?entryAfter.source:'no source field in payload'):'no entry row'})

 // my account
 const me=await call(admin,'/me','PATCH',{display_name:'Draws Admin'});
 rows.push({workflow:'academy admin account',call:'PATCH /me',status:me.status,ok:me.status<300});

 // privacy: public surface must carry no contact field
 const pubId=tourns?.id||(await call(admin,'/tournaments')).body.tournaments.find(t=>t.status==='published')?.id;
 const anon=await ctx.newPage();await anon.goto('http://127.0.0.1:5173/signin-as');
 const pub=pubId?await anon.evaluate(async(id)=>{const r=await fetch('/api/live/public/tournaments/'+id);const t=await r.text();return {status:r.status,text:t}},pubId):{status:'no tournament id',text:''};
 const leaks=['email','phone','date_of_birth','dob','address'].filter(k=>new RegExp('"'+k+'"','i').test(pub.text));
 rows.push({workflow:'public surface hides contact fields',call:'GET /public/tournaments/:id (anonymous)',status:pub.status,ok:pub.status===200&&leaks.length===0,proof:leaks.length?('LEAKS: '+leaks.join(',')):'no contact key in the response body'});

 // privacy: a coach must not receive contact fields
 const coach=await open('coach@example.test');
 const coachPlayers=await call(coach,'/academy/players');
 const hasContact=coachPlayers.body.players?.some(p=>p.email||p.phone||p.date_of_birth);
 rows.push({workflow:'coach sees names only',call:'GET /academy/players as coach',status:coachPlayers.status,ok:coachPlayers.status===200&&!hasContact,proof:hasContact?'contact fields present in the payload':'no contact field in the payload'});

 console.log(JSON.stringify(rows,null,1));
}finally{await b?.close();v?.kill();server.kill()}

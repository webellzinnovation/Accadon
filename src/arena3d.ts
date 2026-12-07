/* Low-poly isometric arena preview for the tournament wizard.
   Port of the approved wizard-v3 mock arena (gh-pages) with the DOM/state
   coupling removed: the React component owns sport/table/category state and
   drives this class through update(). THREE comes from /three.min.js (global). */

declare const THREE:any;

const FLAGS=[0xfb6400,0x8b5cf6,0x0ea5e9,0xd946ef,0x22c55e,0xeab308];

export class Arena3D{
 private renderer:any;
 private scene:any;
 private camera:any;
 private hall:any;
 private key:any;
 private lampLight:any;
 private canvas:HTMLCanvasElement;
 private tables:any[]=[];
 private flags:any[]=[];
 private fitCur:{l:number;r:number;t:number;b:number}|null=null;
 private fitTarget:{l:number;r:number;t:number;b:number}|null=null;
 private clock:any;
 private ro:ResizeObserver|null=null;
 private disposed=false;
 private reduced=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 private courts=4;
 private catCount=0;

 constructor(canvas:HTMLCanvasElement){
  this.canvas=canvas;
  this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  this.renderer.shadowMap.enabled=true;
  this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  this.scene=new THREE.Scene();
  this.camera=new THREE.OrthographicCamera(-30,30,20,-20,1,400);
  this.scene.add(new THREE.HemisphereLight(0xd8ccff,0x241a3d,0.85));
  this.key=new THREE.DirectionalLight(0xfff0dc,0.95);
  this.key.castShadow=true;
  this.key.shadow.mapSize.set(2048,2048);
  this.key.shadow.bias=-0.0004;
  this.scene.add(this.key);
  this.lampLight=new THREE.PointLight(0xffc978,0.9,40);
  this.scene.add(this.lampLight);
  this.hall=new THREE.Group();
  this.scene.add(this.hall);
  this.clock=new THREE.Clock();
  this.ro=new ResizeObserver(()=>this.resize());
  if(canvas.parentElement)this.ro.observe(canvas.parentElement);
  this.resize();
  this.tick();
 }

 update(courts:number,catCount:number){
  this.courts=courts;
  this.catCount=catCount;
  this.buildHall();
 }

 dispose(){
  this.disposed=true;
  this.ro?.disconnect();
  this.renderer?.dispose();
 }

 private M(c:number,o?:Record<string,unknown>){
  return new THREE.MeshStandardMaterial(Object.assign({color:c,flatShading:true,roughness:.82,metalness:.04},o||{}));
 }
 private box(w:number,h:number,d:number,c:number,x:number,y:number,z:number,o?:Record<string,unknown>){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),this.M(c,o));
  m.position.set(x,y,z);
  m.castShadow=true;
  m.receiveShadow=true;
  return m;
 }

 private makeTable(x:number,z:number,topY:number){
  const t=new THREE.Group();
  const CW=7,CD=5,H=1.9;
  [[-CW/2+.55,-CD/2+.55],[CW/2-.55,-CD/2+.55],[-CW/2+.55,CD/2-.55],[CW/2-.55,CD/2-.55]].forEach(l=>{
   t.add(this.box(.26,H,.26,0x334155,l[0],H/2,l[1]));
  });
  t.add(this.box(CW,H*.18,CD,0x1e40af,0,H,0));
  t.add(this.box(CW,.1,CD,0x2563eb,0,H+.1,0));
  t.add(this.box(CW,.04,.09,0xffffff,0,H+.16,-CD/2+.1,{roughness:.5}));
  t.add(this.box(CW,.04,.09,0xffffff,0,H+.16,CD/2-.1,{roughness:.5}));
  t.add(this.box(.09,.04,CD,0xffffff,0,H+.16,0,{roughness:.5}));
  t.add(this.box(.1,.95,.1,0x172554,0,H+.47,-CD/2));
  t.add(this.box(.1,.95,.1,0x172554,0,H+.47,CD/2));
  t.add(this.box(.07,.62,CD,0xdfe6f2,0,H+.5,0,{transparent:true,opacity:.55,roughness:.4}));
  t.add(this.box(.1,.05,CD,0xffffff,0,H+.82,0,{roughness:.4}));
  const p1=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,.08,10),this.M(0xef4444));p1.position.set(-1.6,H+.2,1.5);p1.castShadow=true;t.add(p1);
  const p2=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,.08,10),this.M(0x1f2937));p2.position.set(-.8,H+.2,2.2);p2.castShadow=true;t.add(p2);
  const ball=new THREE.Mesh(new THREE.SphereGeometry(.16,8,8),this.M(0xffffff,{roughness:.35}));ball.position.set(.9,H+.32,.6);ball.castShadow=true;t.add(ball);
  t.position.set(x,topY,z);
  return t;
 }

 private buildHall(){
  const n=this.courts;
  const hall=this.hall;
  while(hall.children.length)hall.remove(hall.children[0]);
  this.tables=[];this.flags=[];
  const tables=this.tables, flags=this.flags;
  const cols=Math.ceil(Math.sqrt(n)), rows=Math.ceil(n/cols);
  const CW=7,CD=5,GAP=3.2;
  const lastRow=cols-(cols*rows-n), lastOff=(cols-lastRow)*(CW+GAP)/2;
  const W=cols*CW+(cols-1)*GAP, D=rows*CD+(rows-1)*GAP;
  const PAD=2.6,FM=7.5,GB=3.4,PH=2.1,TH=2.4,WH=17,FH=.35;
  const pw=W+2*PAD,pd=D+2*PAD,fw=pw+2*FM,fd=pd+2*FM,gw=fw+2*GB,gd=fd+2*GB;
  hall.add(this.box(gw,TH,gd,0x46405a,0,-TH/2,0));
  hall.add(this.box(fw,FH,fd,0xcfc8dc,0,FH/2,0));
  hall.add(this.box(fw+.6,WH,.6,0xd9d2e4,0,WH/2,-fd/2,{roughness:.9}));
  hall.add(this.box(.6,WH,fd+.6,0xab9fc0,-fw/2,WH/2,0,{roughness:.9}));
  const win=new THREE.Mesh(new THREE.PlaneGeometry(fw*.24,WH*.32),this.M(0xbfe0ff,{emissive:0x9ec8f5,emissiveIntensity:.55,roughness:.3}));
  win.position.set(-fw*.19,WH*.62,-fd/2+.36);hall.add(win);
  for(let i=0;i<4;i++){const fx=-fw*.19-fw*.12+fw*.08*i;hall.add(this.box(.28,WH*.32,.2,0x6b6480,fx,WH*.62,-fd/2+.3));}
  hall.add(this.box(fw*.24,.28,.2,0x6b6480,-fw*.19,WH*.62,-fd/2+.3));
  hall.add(this.box(fw*.18,WH*.14,.24,0x8f88a0,fw*.2,WH*.68,-fd/2+.3));
  for(let i=0;i<3;i++)hall.add(this.box(fw*.18,.22,.3,0x5f5872,fw*.2,WH*.68-WH*.045+WH*.045*i,-fd/2+.32));
  hall.add(this.box(.3,WH*.55,fd*.34,0x9a93ab,-fw/2+.3,WH*.275,-fd*.26,{roughness:.85}));
  for(let i=1;i<6;i++)hall.add(this.box(.34,.3,fd*.34,0x6f6880,-fw/2+.3,WH*.55*i/6,-fd*.26));
  hall.add(this.box(.9,.5,1.4,0x3f3a4b,-fw/2+.45,WH*.6,fd*.22));
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(.34,8,8),this.M(0xffd98a,{emissive:0xffc978,emissiveIntensity:1.2}));
  bulb.position.set(-fw/2+.8,WH*.6-.45,fd*.22);hall.add(bulb);
  this.lampLight.position.set(-fw/2+2.2,WH*.55,fd*.22);
  hall.add(this.box(pw,PH,pd,0x514a63,0,FH+PH/2,0));
  hall.add(this.box(pw-1.8,.14,pd-1.8,0xf4536a,0,FH+PH+.07,0,{roughness:.7}));
  for(let j=0;j<3;j++){
   const sz=PH*(2-j)/3;
   hall.add(this.box(2.8,sz,.85,0x8b8496,-pw/2+2.2,FH+sz/2,pd/2+.43+j*.85));
  }
  const rail=this.box(.12,3.1,.12,0x3f3a4b,-pw/2+.9,FH+1.5,pd/2+1.7,{});
  const rail2=this.box(.12,2.1,.12,0x3f3a4b,-pw/2+.9,FH+1.05,pd/2+3);
  hall.add(rail,rail2);
  const slope=this.box(.1,.1,2.6,0x3f3a4b,-pw/2+.9,FH+2.35,pd/2+2.35);slope.rotation.x=-.45;hall.add(slope);
  for(let i=0;i<this.catCount;i++){
   const fg=new THREE.Group();
   fg.add(this.box(.1,3.4,.1,0x4a4456,0,1.7,0));
   fg.add(this.box(1.5,.85,.06,FLAGS[i%FLAGS.length],.8,3.1,0,{roughness:.5}));
   fg.position.set(-fw/2+2+i*4.4,FH,-fd/2+1.6);
   fg.userData.pop={t:-(i*.09),from:.01};
   flags.push(fg);hall.add(fg);
  }
  for(let i=0;i<n;i++){
   const cxi=i%cols, cyi=Math.floor(i/cols);
   const x=-W/2+CW/2+cxi*(CW+GAP)+(cyi===rows-1?lastOff:0), z=-D/2+CD/2+cyi*(CD+GAP);
   const t=this.makeTable(x,z,FH+PH+.14);
   /* all tables pop together: a per-table stagger leaves visibly different
      table sizes mid-animation (user report 2026-12-07) */
   t.userData.pop={t:0,from:.01};
   t.scale.setScalar(.01);
   tables.push(t);hall.add(t);
  }
  this.key.position.set(W*.7+20,42,D*.4+24);
  const sc=this.key.shadow.camera;
  sc.left=-(gw*.8);sc.right=gw*.8;sc.top=gd*.8;sc.bottom=-(gd*.8);sc.far=160;sc.updateProjectionMatrix();
  hall.updateMatrixWorld(true);
  const bb=new THREE.Box3().setFromObject(hall);
  const c=bb.getCenter(new THREE.Vector3());
  this.camera.position.copy(c).addScaledVector(new THREE.Vector3(1,0.82,1).normalize(),120);
  this.camera.lookAt(c);
  this.camera.updateMatrixWorld(true);
  const inv=this.camera.matrixWorldInverse;
  let hx=0,hy=0;
  for(let i=0;i<8;i++){
   const p=new THREE.Vector3(i&1?bb.max.x:bb.min.x,i&2?bb.max.y:bb.min.y,i&4?bb.max.z:bb.min.z).applyMatrix4(inv);
   hx=Math.max(hx,Math.abs(p.x));hy=Math.max(hy,Math.abs(p.y));
  }
  const rect=this.canvas.parentElement?this.canvas.parentElement.getBoundingClientRect():{width:1,height:1};
  const aspect=Math.max(rect.width,1)/Math.max(rect.height,1);
  let hw=hx*1.1, hh=hy*1.1;
  if(hw/hh>aspect)hh=hw/aspect;else hw=hh*aspect;
  this.fitTarget={l:-hw,r:hw,t:hh,b:-hh};
  if(!this.fitCur||this.reduced){this.fitCur=Object.assign({},this.fitTarget);this.applyFit();}
 }

 private applyFit(){
  if(!this.fitCur)return;
  this.camera.left=this.fitCur.l;this.camera.right=this.fitCur.r;this.camera.top=this.fitCur.t;this.camera.bottom=this.fitCur.b;
  this.camera.updateProjectionMatrix();
 }

 private resize(){
  if(!this.canvas.parentElement)return;
  const r=this.canvas.parentElement.getBoundingClientRect();
  this.renderer.setSize(Math.max(r.width,1),Math.max(r.height,1),false);
  this.buildHall();
 }

 private tick=()=>{
  if(this.disposed)return;
  requestAnimationFrame(this.tick);
  const dt=Math.min(this.clock.getDelta(),.05), el=this.clock.elapsedTime;
  if(this.fitTarget&&this.fitCur){
   const k=this.reduced?1:Math.min(1,dt*5);
   (['l','r','t','b'] as const).forEach(p=>{this.fitCur![p]+=(this.fitTarget![p]-this.fitCur![p])*k;});
   this.applyFit();
  }
  const easeOutBack=(t:number)=>{const c=1.70158;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)};
  [...this.tables,...this.flags].forEach(o=>{
   const p=o.userData.pop;if(!p)return;
   if(p.t<1){p.t+=dt/.45;o.scale.setScalar(Math.max(.01,p.from+(1-p.from)*easeOutBack(Math.max(0,Math.min(1,p.t)))));}
   else if(o.scale.x!==1)o.scale.setScalar(1);
  });
  if(!this.reduced)this.hall.position.y=Math.sin(el*.8)*.18;
  this.renderer.render(this.scene,this.camera);
 };
}

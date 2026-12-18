/* Create-tournament wizard: the approved wizard-v3 premium dark glass design
   (mock lived on gh-pages) wired to the real create payload. Edit keeps the
   flat TournamentForm. Payload mapping:
   - 'Under N' -> kind 'age', max_age N-1; Open -> 'open'; Veterans -> 'veterans'
   - gender labels -> male/female/mixed/null
   - 'Same as event' -> null format, other labels -> format ids
   - prize kinds: Cash->cash, Cup / trophy->cup, Cup + cash->cup_cash,
     Cup + medal->cup_medal, Medal->medal, Gear->other (note 'Gear')
   - cash/cup_cash require an amount (blocked at review, never silently dropped)
   - Tables step drives the 3D arena only; table count persistence is slice B. */

import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Arena3D} from './arena3d';
import {AppDateInput} from './AppDateInput';
import {KitSelect} from './KitPickers';
import {api} from './LiveWorkspace';
import type {SeriesRow} from './TournamentForm';
import {SEASON_AGE_CATEGORIES,SEASON_LEVEL_CATEGORIES,SEASON_CATEGORY_PRESETS,DEFAULT_SEASON_POINTS} from './config/seasonCategories';
import './wizard.css';

type EventType='singles'|'doubles'|'team';
const SEASON_POSITION_LABEL:Record<string,string>={winner:'Winner',runner_up:'Runner-up',semi_finalist:'Semi-finalists',quarter_finalist:'Quarter-finalists',participation:'Participation'};
/* A season keeps its points keyed by finishing position; older rows keep an
   array. Both shapes arrive here as one list, so the form never renders from a
   shape it did not expect. */
function normPoints(raw:unknown):{position:number;points:number;label:string}[]{
 if(Array.isArray(raw))return raw.map((p,i)=>({position:Number((p as {position?:number}).position??i+1),points:Number((p as {points?:number}).points??0),label:String((p as {label?:string}).label||'')}));
 if(raw&&typeof raw==='object')return Object.entries(raw as Record<string,number>).map(([k,v],i)=>({position:i+1,points:Number(v),label:SEASON_POSITION_LABEL[k]||k.replaceAll('_',' ')}));
 return [];
}
type WizPrize={f:string;k:string;amt:string;cup:string|null;cupErr:string};
type WizCat={n:string;et:EventType;t:string;g:string;fee:string;cap:string;fmt:string;qual:string;prizes:WizPrize[];custom:boolean;open:boolean};

const ETYPES:Record<EventType,{label:string;hint:string}>={
 singles:{label:'Singles',hint:'Players enter on their own.'},
 doubles:{label:'Doubles',hint:'Players register with a named partner.'},
 team:{label:'Team',hint:'Players register as a named team.'},
};
const CAT_TYPES=['Open','Under 11','Under 13','Under 15','Under 17','Under 19','Veterans'];
const CAT_GENDERS=['Any','Boys / Men','Girls / Women','Mixed'];
const CAT_FORMATS=['Round robin','Elimination','Groups + knockout','Swiss'];
/* The structure is a property of the category, not of the event, so a new
   category starts on the default path: round robin. */
const DEFAULT_CAT_FORMAT='Round robin';
const FMT_ID:Record<string,string|null>={'Same as event':null,'Round robin':'round_robin','Knockout':'single_elimination','Groups + knockout':'groups_elimination','Swiss':'swiss'};
const PRIZE_FOR=['Winner','Runner-up','Semi-finalists','Quarter-finalists'];
const POS_ID:Record<string,string>={'Winner':'winner','Runner-up':'runner_up','Semi-finalists':'semi_finalist','Quarter-finalists':'quarter_finalist'};
const PRIZE_KIND=['Cash','Cup / trophy','Cup + cash','Cup + medal','Medal','Gear'];
const KIND_ID:Record<string,string>={'Cash':'cash','Cup / trophy':'cup','Cup + cash':'cup_cash','Cup + medal':'cup_medal','Medal':'medal','Gear':'other'};
const PRIZE_CLIPS:Record<string,string>={'Cup / trophy':'cup','Cash':'cash','Cup + cash':'cupcash','Cup + medal':'cupmedal','Medal':'medal'};
const UPLOAD_KINDS=['Cup / trophy','Cup + medal'];
const AMOUNT_KINDS=['Cash','Cup + cash','Medal','Gear'];
const CATPRE:Record<EventType,[string,string,string][]>={
 singles:[['Open Singles','Open','Any'],["Men's Singles",'Open','Boys / Men'],["Women's Singles",'Open','Girls / Women'],
  ['U-11 Boys','Under 11','Boys / Men'],['U-11 Girls','Under 11','Girls / Women'],['U-13 Boys','Under 13','Boys / Men'],['U-13 Girls','Under 13','Girls / Women'],
  ['U-15 Boys','Under 15','Boys / Men'],['U-15 Girls','Under 15','Girls / Women'],['U-17 Boys','Under 17','Boys / Men'],['U-17 Girls','Under 17','Girls / Women'],
  ['U-19 Boys','Under 19','Boys / Men'],['U-19 Girls','Under 19','Girls / Women'],['Veterans 40+','Veterans','Any'],['Veterans 50+','Veterans','Any'],['Veterans 60+','Veterans','Any']],
 doubles:[['Open Doubles','Open','Any'],["Men's Doubles",'Open','Boys / Men'],["Women's Doubles",'Open','Girls / Women'],
  ['U-15 Boys Doubles','Under 15','Boys / Men'],['U-15 Girls Doubles','Under 15','Girls / Women'],['U-17 Boys Doubles','Under 17','Boys / Men'],
  ['U-19 Boys Doubles','Under 19','Boys / Men'],['U-19 Girls Doubles','Under 19','Girls / Women'],['Mixed Doubles','Open','Mixed']],
 team:[['Open Team','Open','Any'],['U-15 Team','Under 15','Any'],['U-19 Team','Under 19','Any'],['Veterans Team','Veterans','Any'],['Mixed Team','Open','Mixed']],
};
const LN='rgba(255,255,255,.85)';
const SWATCH:Record<string,string>={
 table_tennis:'<svg viewBox="0 0 52 38"><rect width="52" height="38" fill="#2563eb"/><rect x="3" y="3" width="46" height="32" fill="none" stroke="'+LN+'" stroke-width="1"/><line x1="3" y1="19" x2="49" y2="19" stroke="'+LN+'" stroke-width=".8"/><line x1="26" y1="1" x2="26" y2="37" stroke="#fff" stroke-width="1.5"/></svg>',
 badminton:'<svg viewBox="0 0 52 38"><rect width="52" height="38" fill="#7c3aed"/><rect x="3" y="3" width="46" height="32" fill="none" stroke="'+LN+'" stroke-width="1"/><line x1="3" y1="6" x2="49" y2="6" stroke="'+LN+'" stroke-width=".7"/><line x1="3" y1="32" x2="49" y2="32" stroke="'+LN+'" stroke-width=".7"/><line x1="26" y1="1" x2="26" y2="37" stroke="#fff" stroke-width="1.5"/><line x1="19.2" y1="3" x2="19.2" y2="35" stroke="'+LN+'" stroke-width=".7"/><line x1="32.8" y1="3" x2="32.8" y2="35" stroke="'+LN+'" stroke-width=".7"/><line x1="3" y1="19" x2="19.2" y2="19" stroke="'+LN+'" stroke-width=".7"/><line x1="32.8" y1="19" x2="49" y2="19" stroke="'+LN+'" stroke-width=".7"/></svg>',
 pickleball:'<svg viewBox="0 0 52 38"><rect width="52" height="38" fill="#0ea5e9"/><rect x="3" y="3" width="46" height="32" fill="none" stroke="'+LN+'" stroke-width="1"/><line x1="26" y1="1" x2="26" y2="37" stroke="#fff" stroke-width="1.5"/><line x1="18.7" y1="3" x2="18.7" y2="35" stroke="'+LN+'" stroke-width=".7"/><line x1="33.3" y1="3" x2="33.3" y2="35" stroke="'+LN+'" stroke-width=".7"/><line x1="3" y1="19" x2="18.7" y2="19" stroke="'+LN+'" stroke-width=".7"/><line x1="33.3" y1="19" x2="49" y2="19" stroke="'+LN+'" stroke-width=".7"/></svg>',
 football:'<svg viewBox="0 0 52 38"><rect width="52" height="38" fill="#16a34a"/><rect x="3" y="3" width="46" height="32" fill="none" stroke="'+LN+'" stroke-width="1"/><line x1="26" y1="3" x2="26" y2="35" stroke="'+LN+'" stroke-width=".8"/><circle cx="26" cy="19" r="5" fill="none" stroke="'+LN+'" stroke-width=".8"/><rect x="3" y="12" width="8" height="14" fill="none" stroke="'+LN+'" stroke-width=".7"/><rect x="41" y="12" width="8" height="14" fill="none" stroke="'+LN+'" stroke-width=".7"/></svg>',
 cricket:'<svg viewBox="0 0 52 38"><rect width="52" height="38" fill="#15803d"/><ellipse cx="26" cy="19" rx="20" ry="14" fill="none" stroke="'+LN+'" stroke-width=".8"/><rect x="21" y="9" width="10" height="20" rx="2" fill="#d6b48a" stroke="'+LN+'" stroke-width=".6"/><line x1="23" y1="11" x2="29" y2="11" stroke="#7c5a2e" stroke-width=".8"/><line x1="23" y1="27" x2="29" y2="27" stroke="#7c5a2e" stroke-width=".8"/></svg>',
};
const SPORT_SUB:Record<string,string>={table_tennis:'2.74 x 1.53 m tables',badminton:'13.4 x 6.1 m courts',pickleball:'13.4 x 6.1 m courts',football:'Full pitch',cricket:'Oval ground'};
const blankPrize=():WizPrize=>({f:'Winner',k:'Cash',amt:'',cup:null,cupErr:''});
const STEPS=['What you are creating','Sport & event type','Basics','Registration','Categories','Prizes','Tables','Season','Review'];
const ASSET=(p:string)=>`${import.meta.env.BASE_URL}${p}`;

let threePromise:Promise<boolean>|null=null;
function loadThree():Promise<boolean>{
 if((window as unknown as {THREE?:unknown}).THREE)return Promise.resolve(true);
 if(!threePromise)threePromise=new Promise(res=>{
  const s=document.createElement('script');
  s.src=ASSET('three.min.js');
  s.onload=()=>res(true);
  s.onerror=()=>res(false);
  document.head.appendChild(s);
 });
 return threePromise;
}

function UploadTile({value,error,onPick}:{value:string|null;error:string;onPick:(dataUrl:string|null,err:string)=>void}){
 const inp=useRef<HTMLInputElement|null>(null);
 const [drag,setDrag]=useState(false);
 const pick=(f:File|undefined|null)=>{
  if(!f||!f.type.startsWith('image/'))return;
  if(f.size>400*1024){onPick(null,'Image must be under 400 KB.');return;}
  const r=new FileReader();
  r.onload=()=>onPick(String(r.result),'');
  r.readAsDataURL(f);
 };
 return <div className={'upz'+(drag?' drag':'')}
  onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragEnter={e=>{e.preventDefault();setDrag(true)}}
  onDragLeave={e=>{e.preventDefault();setDrag(false)}} onDrop={e=>{e.preventDefault();setDrag(false);pick(e.dataTransfer.files?.[0])}}>
  <input ref={inp} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e=>{pick(e.target.files?.[0]);e.target.value=''}}/>
  {!value&&<button type="button" className="upz-btn" onClick={()=>inp.current?.click()}>
   <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 16V4m0 0l-4 4m4-4l4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
   <span>Upload cup image</span>
  </button>}
  {value&&<div className="upz-file">
   <img className="upz-thumb" src={value} alt="Cup image preview"/>
   <span className="upz-name">Cup image</span>
   <button type="button" className="upz-rm" aria-label="Remove image" onClick={()=>onPick(null,'')}>✕</button>
  </div>}
  {error&&<span style={{fontSize:11,color:'#fca5a5',display:'block',marginTop:4}}>{error}</span>}
 </div>;
}

function PrizeClip({kind,cup}:{kind:string;cup:string|null}){
 const vidRef=useRef<HTMLVideoElement|null>(null);
 const clip=PRIZE_CLIPS[kind];
 useEffect(()=>{const v=vidRef.current;if(v){v.disableRemotePlayback=true;v.load();const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{});}},[clip,cup]);
 if(!clip)return null;
 return <div className="pzprev" data-kind={kind}>
  {cup
   ?<img className="pzvid" src={cup} alt="Your cup image"/>
   :<video key={clip} ref={vidRef} data-clip={clip} className="pzvid" autoPlay muted loop playsInline disableRemotePlayback preload="auto" poster={ASSET(`prizes/prize-${clip}.jpg`)}>
     <source src={ASSET(`prizes/prize-${clip}.webm`)} type="video/webm"/>
     <source src={ASSET(`prizes/prize-${clip}.mp4`)} type="video/mp4"/>
    </video>}
  <div className="pzcap">{cup
   ?<><b>Your cup image</b><span>Replaces the default celebration</span></>
   :<><b>Default celebration</b><span>{(UPLOAD_KINDS.includes(kind)||kind==='Cup + cash')?'Plays automatically - upload your own image to replace it':'Plays automatically on the prize page'}</span></>}
  </div>
 </div>;
}

export function TournamentWizard({series,user,academies,sportCatalog,formats,busy,onCancel,onSubmit}:{
 series:SeriesRow[];
 user:{role:string;academy_id:string|null};
 academies:{id:string;name:string}[];
 sportCatalog:{id:string;name:string}[];
 formats:Record<string,string>;
 busy:boolean;
 onCancel:()=>void;
 onSubmit:(payload:Record<string,unknown>)=>Promise<void>;
}){
 const defSport=sportCatalog.find(s=>s.id==='table_tennis')?.id||sportCatalog[0]?.id||'table_tennis';
 const [sport,setSport]=useState(defSport);
 const [etypes,setEtypes]=useState<EventType[]>(['singles']);
 const [cats,setCats]=useState<WizCat[]>([]);
 const [prizes,setPrizes]=useState<WizPrize[]>([]);
 const [courts,setCourts]=useState(4);
 const [step,setStep]=useState(0);
 const dirRef=useRef<'fwd'|'back'>('fwd');
 const prevStepRef=useRef(0);
 /* basics */
 const [name,setName]=useState('');
 const [academyId,setAcademyId]=useState(user.academy_id||'');
 const [status,setStatus]=useState('draft');
 const [startDate,setStartDate]=useState('');
 const [startTime,setStartTime]=useState('');
 const [endDate,setEndDate]=useState('');
 const [endTime,setEndTime]=useState('');
 const [venue,setVenue]=useState('');
 const [reportingTime,setReportingTime]=useState('');
 const [rules,setRules]=useState('');
 /* The place an event is held in, chosen from records that exist: a state, the
    cities in it that have a registered venue, and the venues themselves. No
    free text, so a venue name is always one the platform knows. */
 type VenueOption={name:string;source:string;latitude:number|null;longitude:number|null;address:string};
 type Place={state:string;cities:{city:string;venues:VenueOption[]}[]};
 const [places,setPlaces]=useState<Place[]>([]);
 const [placeState,setPlaceState]=useState('');
 const [placeCity,setPlaceCity]=useState('');
 const [venueQuery,setVenueQuery]=useState('');
 const [venuePick,setVenuePick]=useState<VenueOption|null>(null);
 /* Adding a venue: a name and a pasted map link is the normal way, because that
    is what a person actually has. The server reads the coordinates out of
    whatever link it is given and keeps the venue for this organiser alone. */
 const [addOpen,setAddOpen]=useState(false);
 const [addName,setAddName]=useState('');
 const [addLink,setAddLink]=useState('');
 const [addBusy,setAddBusy]=useState(false);
 const [addErr,setAddErr]=useState('');
 const addVenue=async()=>{
  if(addName.trim().length<2){setAddErr('Give the venue a name.');return}
  setAddBusy(true);setAddErr('');
  try{
   const r=await api('/venues','POST',{name:addName.trim(),map_link:addLink.trim(),city:placeCity,state:placeState}) as {venue:VenueOption};
   const placesNext=await api('/venues') as {places:Place[]};
   setPlaces(placesNext.places||[]);
   setVenuePick(r.venue);setVenue(r.venue.name);setAddOpen(false);setAddName('');setAddLink('');
  }catch(e){setAddErr((e as Error).message)}finally{setAddBusy(false)}
 };
 useEffect(()=>{void (async()=>{try{const r=await api('/venues') as {places:Place[]};setPlaces(r.places||[])}catch{setPlaces([])}})()},[]);
 const [desc,setDesc]=useState('');
 /* registration */
 const [regOpen,setRegOpen]=useState('');
 const [regOpenTime,setRegOpenTime]=useState('');
 const [regClose,setRegClose]=useState('');
 const [regCloseTime,setRegCloseTime]=useState('');
 const [fee,setFee]=useState('0');
 const [scope,setScope]=useState('open');
 /* single tournament or season */
 const [mode,setMode]=useState<'single'|'season'>('single');
 /* A season tournament is either the start of a new season or one more event
    inside a season that already exists. Choosing an existing season brings its
    own points table with it, so nothing is retyped and the ranking stays one. */
 const [seasonMode,setSeasonMode]=useState<'new'|'existing'>('new');
 const [seasonPick,setSeasonPick]=useState('');
 const [seasonDetail,setSeasonDetail]=useState<{name:string;points:{position:number;points:number;label:string}[];categories:{id:string;label:string;kind:string;family:string;level?:string|null;gender?:string|null;min_age?:number|null;max_age?:number|null}[]}|null>(null);
 useEffect(()=>{
  if(!seasonPick){setSeasonDetail(null);return}
  void (async()=>{try{const r=await api('/series/'+seasonPick) as {season:{name:string;points:unknown};categories:{id:string;label:string;kind:string;family:string;level?:string|null;gender?:string|null;min_age?:number|null;max_age?:number|null}[]};setSeasonDetail({name:r.season.name,points:normPoints(r.season.points),categories:r.categories||[]})}catch{setSeasonDetail(null)}})();
 },[seasonPick]);
 const [seasonName,setSeasonName]=useState('');
 const [seasonStart,setSeasonStart]=useState('');
 const [seasonEnd,setSeasonEnd]=useState('');
 const [seasonCats,setSeasonCats]=useState<string[]>([]);
 const [seasonCatPick,setSeasonCatPick]=useState<string[]>([]);
 const [seasonPoints,setSeasonPoints]=useState<Record<string,string>>(()=>Object.fromEntries(DEFAULT_SEASON_POINTS.map(p=>[p.position,String(p.points)])));
 /* Not pre-ticked: the first tournament of a season is almost never the final,
    so the organiser marks the championship deliberately. */
 const [isChampionship,setIsChampionship]=useState(false);
 /* series */
 const [seriesSel,setSeriesSel]=useState('');
 const [newSeries,setNewSeries]=useState(false);
 const [newSeriesName,setNewSeriesName]=useState('');
 const [newSeriesStandard,setNewSeriesStandard]=useState('');
 /* ui */
 const [menuOpen,setMenuOpen]=useState(false);
 const [customOpen,setCustomOpen]=useState(false);
 const [customName,setCustomName]=useState('');
 const [stepErr,setStepErr]=useState('');
 const [reviewErrs,setReviewErrs]=useState<string[]>([]);

 const sportName=sportCatalog.find(s=>s.id===sport)?.name||sport;

 /* arena */
 const canvasRef=useRef<HTMLCanvasElement|null>(null);
 const arenaRef=useRef<Arena3D|null>(null);
 const [threeOk,setThreeOk]=useState(false);
 useEffect(()=>{
  let live=true;
  void loadThree().then(ok=>{
   if(!live)return;
   setThreeOk(ok);
   if(ok&&canvasRef.current){
    arenaRef.current=new Arena3D(canvasRef.current);
    arenaRef.current.update(courts,cats.length);
   }
  });
  return ()=>{live=false;arenaRef.current?.dispose();arenaRef.current=null;};
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 useEffect(()=>{arenaRef.current?.update(courts,cats.length);},[courts,cats.length]);

 /* close on Escape / overlay click; category menu closes first (capture phase) */
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){if(menuOpen){setMenuOpen(false);setCustomOpen(false);e.stopImmediatePropagation();}}};
  const keyClose=(e:KeyboardEvent)=>{if(e.key==='Escape')onCancel();};
  const click=(e:MouseEvent)=>{if(menuOpen&&!(e.target as HTMLElement).closest('.wzw-catmenu,.wzw-catpickbtn')){setMenuOpen(false);setCustomOpen(false);}};
  document.addEventListener('keydown',key,true);
  document.addEventListener('keydown',keyClose);
  document.addEventListener('click',click);
  return ()=>{document.removeEventListener('keydown',key,true);document.removeEventListener('keydown',keyClose);document.removeEventListener('click',click);};
 },[menuOpen,onCancel]);

 const go=(to:number)=>{
  if(to===step)return;
  if(to>step&&step===2&&name.trim().length<2){setStepErr('Give the tournament a name (at least 2 characters).');return;}
  if(to>step&&step===0&&mode==='season'&&seasonMode==='new'&&seasonCats.length===0){setStepErr('Pick at least one category for the season.');return;}
  if(to>step&&step===0&&mode==='season'&&seasonMode==='existing'&&!seasonPick){setStepErr('Choose the season this event belongs to, or start a new one.');return;}
  setStepErr('');
  dirRef.current=to>step?'fwd':'back';
  prevStepRef.current=step;
  setStep(to);
 };

 const toggleEtype=(id:EventType)=>{
  setEtypes(cur=>{
   if(cur.includes(id)){if(cur.length===1)return cur;return cur.filter(e=>e!==id);}
   return [...cur,id];
  });
 };
 const toggleSeasonCat=(key:string)=>{
  setSeasonCats(cur=>{
   const next=cur.includes(key)?cur.filter(k=>k!==key):[...cur,key];
   setSeasonCatPick(pick=>pick.filter(k=>next.includes(k)));
   return next;
  });
 };
 const addCategory=(n:string,et:EventType,t:string,g:string,custom?:boolean)=>{
  if(cats.some(c=>c.n===n))return;
  setCats(cs=>[...cs.map(x=>({...x,open:false})),{n,et,t,g,fee:'',cap:'',fmt:DEFAULT_CAT_FORMAT,qual:'',prizes:[],custom:!!custom,open:true}]);
 };
 const updCat=(i:number,patch:Partial<WizCat>)=>setCats(cs=>cs.map((c,j)=>j===i?{...c,...patch}:c));

 const prizeRow=(pz:WizPrize,list:WizPrize[],setList:(ps:WizPrize[])=>void,key:number)=>{
  const upd=(patch:Partial<WizPrize>)=>setList(list.map(x=>x===pz?{...x,...patch}:x));
  const needsAmount=AMOUNT_KINDS.includes(pz.k);
  const tile=<UploadTile value={pz.cup} error={pz.cupErr} onPick={(d,err)=>upd({cup:d,cupErr:err})}/>;
  return <div className="prow" key={key}>
   <div><label className="fl">For</label><select className="sel" value={pz.f} onChange={e=>upd({f:e.target.value})}>{PRIZE_FOR.map(o=><option key={o}>{o}</option>)}</select></div>
   <div><label className="fl">Prize type</label><select className="sel" value={pz.k} onChange={e=>upd({k:e.target.value,cup:null,cupErr:'',amt:''})}>{PRIZE_KIND.map(o=><option key={o}>{o}</option>)}</select></div>
   <div><label className="fl">{needsAmount?'Amount (₹)':'Cup image (optional)'}</label>
    {needsAmount
     ?<input className="fld" type="number" min="0" placeholder="0" value={pz.amt} onChange={e=>upd({amt:e.target.value})}/>
     :tile}
   </div>
   <button type="button" className="x" aria-label="Remove prize" onClick={()=>setList(list.filter(x=>x!==pz))}>✕</button>
   {PRIZE_CLIPS[pz.k]&&<div className="pzmedia">
    <PrizeClip kind={pz.k} cup={pz.cup}/>
    {pz.k==='Cup + cash'&&tile}
   </div>}
  </div>;
 };
 const prizeSection=(title:string,sub:string,list:WizPrize[],setList:(ps:WizPrize[])=>void,secKey:string)=>(
  <div className="pzsec" key={secKey}>
   <div className="pzsec-head"><b>{title}</b>{sub&&<span>{sub}</span>}</div>
   <div className="pzsec-rows">{list.map((pz,j)=>prizeRow(pz,list,setList,j))}</div>
   <div className="addrow"><button type="button" className="btn sec sm" onClick={()=>setList([...list,blankPrize()])}>+ Add prize</button></div>
  </div>
 );

 const prizePayload=(p:WizPrize)=>({
  position:POS_ID[p.f],
  kind:KIND_ID[p.k],
  amount_paise:p.amt&&Number(p.amt)>0?Math.round(Number(p.amt)*100):null,
  image:p.cup,
  note:p.k==='Gear'?'Gear':'',
 });
 const validateReview=():string[]=>{
  const errs:string[]=[];
  const bad=(label:string,p:WizPrize)=>{if((p.k==='Cash'||p.k==='Cup + cash')&&!(p.amt&&Number(p.amt)>0))errs.push(`${label}: ${p.k} needs an amount in rupees.`)};
  prizes.forEach(p=>bad('Event prizes',p));
  cats.forEach(c=>c.prizes.forEach(p=>bad(c.n,p)));
  return errs;
 };
 /* The record keeps one event-level structure for compatibility with the draw
    engine and the public page: it is the structure the categories share, and
    the first category's when they differ. The per-category structure is what
    the draw actually uses. */
 const eventFormat=(()=>{
  const ids=cats.map(c=>FMT_ID[c.fmt]).filter(Boolean) as string[];
  return ids.length?ids[0]:'round_robin';
 })();
 const submit=()=>{
  const errs=validateReview();
  setReviewErrs(errs);
  if(errs.length)return;
  const seasonPresetCats=SEASON_CATEGORY_PRESETS.filter(c=>seasonCats.includes(c.key));
  const chosenSeasonCats=mode==='season'?(seasonCatPick.length?seasonPresetCats.filter(c=>seasonCatPick.includes(c.key)):seasonPresetCats):[];
  const existingCats=(seasonMode==='existing'&&seasonDetail?seasonDetail.categories:[]).map(c=>({
   event_type:'singles' as const,kind:(c.kind==='level'?'open':c.kind) as 'age'|'open'|'mens'|'womens'|'corporate'|'veterans'|'team',
   label:c.label,gender:(c.gender as 'male'|'female'|'mixed'|null)??null,min_age:c.min_age??null,max_age:c.max_age??null,
   fee_paise:Math.max(0,Math.round(Number(fee||0)*100)),max_entries:null,format:null,level:(c.level as 'beginner'|'intermediate'|'advanced'|'professional'|null)??null,
   series_category_id:c.id,series_category_label:c.label,prizes:[],
  }));
  const categories=mode==='season'?(seasonMode==='existing'?existingCats:chosenSeasonCats.map(p=>({
   event_type:'singles',kind:p.kind==='level'?'open':p.kind,label:p.label,gender:p.gender,min_age:p.min_age,max_age:p.max_age,
   fee_paise:Math.max(0,Math.round(Number(fee||0)*100)),max_entries:null,format:null,level:p.level,series_category_label:p.label,prizes:[],
  }))):cats.map(c=>({
   event_type:c.et,
   kind:c.t==='Open'?'open':c.t==='Veterans'?'veterans':'age',
   label:c.n,
   gender:c.g==='Boys / Men'?'male':c.g==='Girls / Women'?'female':c.g==='Mixed'?'mixed':null,
   min_age:null,
   max_age:c.t.startsWith('Under ')?Number(c.t.slice(6))-1:null,
   fee_paise:Math.max(0,Math.round(Number(c.fee||0)*100)),
   max_entries:c.cap?Number(c.cap):null,
   format:FMT_ID[c.fmt]??null,
   qualifiers:c.fmt==='Groups + knockout'&&c.qual?Number(c.qual):null,
   prizes:c.prizes.map(prizePayload),
  }));
  void onSubmit({
   name:name.trim(),sport,format:eventFormat,status,
   venue:venue.trim(),reporting_time:reportingTime||null,rules:rules.trim(),city:placeCity,state:placeState,venue_latitude:venuePick?.latitude??null,venue_longitude:venuePick?.longitude??null,venue_address:venuePick?.address??'',starts_on:startDate||null,ends_on:endDate||null,
   starts_at_time:startTime||null,ends_at_time:endTime||null,
   registration_opens:regOpen||null,registration_closes:regClose||null,
   registration_opens_time:regOpenTime||null,registration_closes_time:regCloseTime||null,
   series_id:(mode==='season'&&seasonMode==='existing'?seasonPick:seriesSel)||null,academy_id:user.role==='organizer'?null:(academyId||null),
   entry_fee_paise:Math.max(0,Math.round(Number(fee||0)*100)),
   entry_scope:user.role==='organizer'?'open':scope,
   description:desc.trim(),categories,prizes:prizes.map(prizePayload),
   ...(newSeries&&newSeriesName.trim()?{new_series:{name:newSeriesName.trim(),sport,ranking_standard:newSeriesStandard.trim()}}:{}),
   ...(mode==='season'&&seasonMode==='new'?{new_season:{name:(seasonName.trim()||name.trim()||'New season'),sport,ranking_standard:'Season ranking points',starts_on:seasonStart||null,ends_on:seasonEnd||null,categories:seasonPresetCats.map(p=>({family:p.family,kind:p.kind,level:p.level,label:p.label,gender:p.gender,min_age:p.min_age,max_age:p.max_age})),points:DEFAULT_SEASON_POINTS.map(p=>({position:p.position,points:Math.max(0,Number(seasonPoints[p.position]||0))}))},season_championship:isChampionship}:{}),
  });
 };

 const reviewRows:[string,string][]=[
  ['Sport',sportName],
  ['Event types',etypes.map(e=>ETYPES[e].label).join(' + ')],
  ['Name',name||'-'],['Academy',academies.find(a=>a.id===academyId)?.name||(user.role==='organizer'?'Own events':'-')],
  ['Status',status],['Event structure',formats[eventFormat]||eventFormat],
  ['Dates',(startDate||'not set')+(startTime?' '+startTime:'')+' to '+(endDate||'not set')+(endTime?' '+endTime:'')],['Venue',venue||'-'],['Reporting time',reportingTime||'-'],['Rules',rules?rules.slice(0,60)+(rules.length>60?'…':''):'-'],['City and state',[placeCity,placeState].filter(Boolean).join(', ')||'-'],['Description',desc||'-'],
  ['Registration',(regOpen||'open')+(regOpenTime?' '+regOpenTime:'')+' to '+(regClose||'close at publish')+(regCloseTime?' '+regCloseTime:'')],
  ['Entry fee',fee==='0'||!fee?'Free':'₹'+fee],['Who can enter',scope==='open'?'Open tournament':'Club only'],
  ['Categories',cats.length?cats.map(c=>c.n+' ('+ETYPES[c.et].label+', '+c.fmt+(c.fmt==='Groups + knockout'&&c.qual?' top '+c.qual:'')+')').join(', '):'None - one open event'],
  ['Event prizes',prizes.length?prizes.map(p=>p.f+': '+p.k+(p.amt?' ₹'+p.amt:'')).join(', '):'None'],
  ['Tables',String(courts)],
  ['Format of entry',mode==='season'?'Season - ranking series with several tournaments':'Single tournament'],
  ['Season',mode==='season'?(seasonMode==='existing'?(seasonDetail?seasonDetail.name+' · existing season, its points table applies':'No season chosen yet'):((seasonName||'unnamed season')+' · '+(seasonCatPick.length||SEASON_CATEGORY_PRESETS.filter(c=>seasonCats.includes(c.key)).length)+' categories'+(isChampionship?' · championship':''))):'Not in a season'],
  ['Series',newSeries?('New: '+(newSeriesName||'unnamed')):(series.find(s=>s.id===seriesSel)?.name||'No series')],
 ];

 const animClass=step!==prevStepRef.current?(dirRef.current==='fwd'?' in-right':' in-left'):'';
 prevStepRef.current=step;

 return createPortal(<div className="wzw">
  <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onCancel();}}>
   <div className="dlg wzw-dlg" id="wzDlg" role="dialog" aria-modal="true" aria-label="Create tournament">
    <div className="dlg-head"><b>Create tournament</b><button type="button" className="dlg-close" aria-label="Close" onClick={onCancel}>✕</button></div>
    <div className="wiz">
     <div className="panel">
      <div className="prog"><div className="track"><span className="fill" style={{width:((step+1)/STEPS.length*100)+'%'}}/></div><span className="plabel">Step {step+1} of {STEPS.length}</span></div>
      <div className="stepline"><b>{STEPS[step]}</b><span></span></div>
      <div className="steps">

       {step===0&&<section className={'step'+animClass} data-name="What you are creating">
        <p className="stephint" style={{marginBottom:14}}>A single tournament stands on its own. A season holds several tournaments, ranks players across all of them, and finishes with a championship.</p>
        <div className="sports">
         <button type="button" className={'etype'+(mode==='single'?' on':'')} aria-pressed={mode==='single'} onClick={()=>setMode('single')}>
          <b>Single tournament</b><small>One event with its own draw and results. No season ranking.</small>
         </button>
         <button type="button" className={'etype'+(mode==='season'?' on':'')} aria-pressed={mode==='season'} onClick={()=>setMode('season')}>
          <b>Season</b><small>Several tournaments under one ranking. Points per finish, and the last tournament is the championship.</small>
         </button>
        </div>
        {mode==='season'&&<>
         <p className="seclabel" style={{marginTop:16}}>Is this the start of a season, or another event in one?</p>
         <div className="sports">
          <button type="button" className={'etype'+(seasonMode==='new'?' on':'')} aria-pressed={seasonMode==='new'} onClick={()=>{setSeasonMode('new');setSeasonPick('')}}>
           <b>Start a new season</b><small>Set the name, the categories and the points table here.</small>
          </button>
          <button type="button" className={'etype'+(seasonMode==='existing'?' on':'')} aria-pressed={seasonMode==='existing'} onClick={()=>setSeasonMode('existing')}>
           <b>Add to an existing season</b><small>File this event under a season that already has its points table.</small>
          </button>
         </div>
         {seasonMode==='existing'&&<>
          <div className="frow" style={{marginTop:14}}><KitSelect label="Season" value={seasonPick} options={[{value:'',label:series.length?'Select season':'No season exists yet - start a new one'},...series.map(x=>({value:x.id,label:x.name}))]} onChange={setSeasonPick}/></div>
          {seasonDetail&&<div className="pzsec" style={{marginTop:10}}>
           <div className="pzsec-head"><b>Points table of {seasonDetail.name}</b><span>comes with the season</span></div>
           <div className="frow2">{seasonDetail.points.map(pt=><div className="frow" key={pt.position}><label className="fl">{pt.label||('Position '+pt.position)}</label><input className="fld" value={pt.points} readOnly/></div>)}</div>
           <p className="stephint" style={{margin:'8px 0 0'}}>Every event filed under this season counts into the same ranking table, and its {seasonDetail.categories.length} categories come with it.</p>
          </div>}
         </>}
         {seasonMode==='new'&&<>
         <div className="frow" style={{marginTop:14}}><label className="fl" htmlFor="wzSeasonName">Season name</label><input className="fld" id="wzSeasonName" placeholder="Winter Ranking Series 2026-27" value={seasonName} onChange={e=>setSeasonName(e.target.value)} maxLength={140}/></div>
         <p className="seclabel">Season categories - every option is shown, pick any</p>
         <p className="stephint" style={{margin:'0 0 6px'}}>Age categories</p>
         <div className="etypes seasoncats">{SEASON_AGE_CATEGORIES.map(c=>{const on=seasonCats.includes(c.key);return <button type="button" key={c.key} className={'etype'+(on?' on':'')} aria-pressed={on} onClick={()=>toggleSeasonCat(c.key)}><b>{c.label}</b></button>})}</div>
         <p className="stephint" style={{margin:'12px 0 6px'}}>Level categories</p>
         <div className="etypes seasoncats">{SEASON_LEVEL_CATEGORIES.map(c=>{const on=seasonCats.includes(c.key);return <button type="button" key={c.key} className={'etype'+(on?' on':'')} aria-pressed={on} onClick={()=>toggleSeasonCat(c.key)}><b>{c.label}</b></button>})}</div>
         <p className="stephint" style={{marginTop:10}}>{seasonCats.length?seasonCats.length+' selected. Each one gets its own ranking table across the season.':'Pick at least one category.'}</p>
         </>}
        </>}
       </section>}

       {step===1&&<section className={'step'+animClass} data-name="Sport & event type">
        <p className="stephint" style={{marginBottom:14}}>Pick the sport. The hall repaints itself.</p>
        <div className="sports">
         {[...sportCatalog].sort((a,b)=>Number(b.id==='table_tennis')-Number(a.id==='table_tennis')).map(s=>{
          const soon=s.id!=='table_tennis';
          return <button type="button" key={s.id} className={'sport'+(s.id===sport?' on':'')+(soon?' soon':'')} disabled={soon} onClick={()=>{if(!soon)setSport(s.id);}}>
           <span className="sw" dangerouslySetInnerHTML={{__html:SWATCH[s.id]||SWATCH.football}}/>
           <span><b>{s.name}</b><small>{SPORT_SUB[s.id]||''}</small></span>
           {soon&&<span className="badge">Coming soon</span>}
          </button>;
         })}
        </div>
        <p className="seclabel">Event type - pick one or more</p>
        <div className="etypes">
         {(Object.keys(ETYPES) as EventType[]).map(id=>{
          const on=etypes.includes(id);
          return <button type="button" key={id} className={'etype'+(on?' on':'')} aria-pressed={on} onClick={()=>toggleEtype(id)}>
           <b>{ETYPES[id].label}</b><small>{ETYPES[id].hint}</small>
          </button>;
         })}
        </div>
        <p className="stephint" style={{marginTop:10}}>Selected: {etypes.map(e=>ETYPES[e].label).join(' + ')}. Categories are grouped by these.</p>
       </section>}

       {step===2&&<section className={'step'+animClass} data-name="Basics">
        <div className="frow"><label className="fl" htmlFor="wzName">Tournament name</label><input className="fld" id="wzName" placeholder="Winter League" value={name} onChange={e=>setName(e.target.value)} maxLength={140}/></div>
        <div className="frow2">
         <div className="frow"><label className="fl" htmlFor="wzAcademy">Academy</label><select className="sel" id="wzAcademy" value={academyId} onChange={e=>setAcademyId(e.target.value)}>
           <option value="">Own events (no academy) - run under your own name</option>
           {academies.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          {academyId
           ?<small className="fieldnote">The event belongs to {academies.find(a=>a.id===academyId)?.name||'this academy'}: its admin can see it and its fees go through the academy.</small>
           :<small className="fieldnote">{academies.length?'No academy selected, so the event is yours alone: only you can see it and it collects no academy fees.':'You are not attached to an academy, so every event you create is your own. An academy admin can add you to run events for theirs.'}</small>}
         </div>
         <div className="frow"><span className="fl">Sport</span><p className="fixedval">{sportName}<small>Set by your account. Change it on the previous step.</small></p></div>
        </div>
        <div className="frow2">
         <div className="frow"><label className="fl" htmlFor="wzStart">Start date and time</label><div className="datetime"><AppDateInput className="fld" id="wzStart" value={startDate} onChange={e=>setStartDate(e.target.value)}/><input className="fld" type="time" aria-label="Start time" value={startTime} onChange={e=>setStartTime(e.target.value)}/></div></div>
         <div className="frow"><label className="fl" htmlFor="wzEnd">End date and time</label><div className="datetime"><AppDateInput className="fld" id="wzEnd" value={endDate} onChange={e=>setEndDate(e.target.value)}/><input className="fld" type="time" aria-label="End time" value={endTime} onChange={e=>setEndTime(e.target.value)}/></div></div>
        </div>
        <p className="stephint" style={{margin:'0 0 4px'}}>The structure of the event is set per category, on the Categories step.</p>
        <div className="frow2">
         <div className="frow"><KitSelect label="State" value={placeState} options={[{value:'',label:places.length?'Select state':'No state has a registered venue yet'},...places.map(p=>({value:p.state,label:p.state}))]} onChange={v=>{setPlaceState(v);setPlaceCity('');setVenue('');setVenuePick(null);setVenueQuery('')}}/></div>
         <div className="frow"><KitSelect label="City" value={placeCity} disabled={!placeState} options={[{value:'',label:placeState?'Select city':'Select a state first'},...(places.find(p=>p.state===placeState)?.cities||[]).map(c=>({value:c.city,label:c.city}))]} onChange={v=>{setPlaceCity(v);setVenue('');setVenuePick(null);setVenueQuery('')}}/></div>
        </div>
        <div className="frow2">
         <div className="frow"><label className="fl" htmlFor="wzReporting">Reporting time</label><input className="fld" id="wzReporting" type="time" value={reportingTime} onChange={e=>setReportingTime(e.target.value)}/><small className="fieldnote">When players must be at the table.</small></div>
        </div>
        <div className="frow"><label className="fl" htmlFor="wzRules">Rules</label><textarea className="fld" id="wzRules" rows={4} maxLength={4000} placeholder="Scoring, dress code, ball, service rules, what happens on a no-show." value={rules} onChange={e=>setRules(e.target.value)}/><small className="fieldnote">Shown to every player and parent on the event page.</small></div>
        <div className="frow"><label className="fl" htmlFor="wzVenue">Venue</label>
         {(()=>{
          const cities=places.find(p=>p.state===placeState)?.cities||[];
          const venues=(cities.find(c=>c.city===placeCity)?.venues||[]);
          if(!placeState)return <p className="fixedval">Choose a state and city to see the venues registered there.<small>Venues come from academy records and from halls already used on this platform.</small></p>;
          if(!placeCity)return <p className="fixedval">Choose a city to see its venues.</p>;
          if(!venues.length)return <p className="fixedval">No venues are registered in {placeCity} yet.<small>An academy in this city can add its hall, and it appears here. Free-text venues are not accepted.</small></p>;
          const q=venueQuery.trim().toLowerCase();
          const shown=venues.filter(v=>!q||v.name.toLowerCase().includes(q)||(v.address||'').toLowerCase().includes(q));
          return <div className="venuepick">
           <input className="fld" id="wzVenue" type="search" placeholder={'Search '+placeCity+' venues by name or locality'} value={venueQuery} onChange={e=>setVenueQuery(e.target.value)} aria-label="Search venues"/>
           <ul className="venuelist" role="listbox" aria-label="Venues in this city">
            {shown.map(v=><li key={v.name}>
             <button type="button" role="option" aria-selected={venuePick?.name===v.name} className={'venuerow'+(venuePick?.name===v.name?' on':'')} onClick={()=>{setVenuePick(v);setVenue(v.name)}}>
              <b>{v.name}</b>
              <small>{v.address||'Address not recorded'}{v.latitude==null?' · no map location yet':''}</small>
             </button>
            </li>)}
            {!shown.length&&<li className="venueempty">No venue in {placeCity} matches "{venueQuery.trim()}".</li>}
           </ul>
           <div className="venueadd">
            {!addOpen
             ?<button type="button" className="btn sec sm" onClick={()=>{setAddOpen(true);setAddErr('')}}>+ Add a venue in {placeCity}</button>
             :<div className="venueform">
               <div className="frow"><label className="fl" htmlFor="wzAddVenueName">Venue name</label><input className="fld" id="wzAddVenueName" value={addName} onChange={e=>setAddName(e.target.value)} placeholder="Whitefield Indoor Stadium" maxLength={120}/></div>
               <div className="frow"><label className="fl" htmlFor="wzAddVenueLink">Paste the map link</label><input className="fld" id="wzAddVenueLink" value={addLink} onChange={e=>setAddLink(e.target.value)} placeholder="https://maps.app.goo.gl/... or a Google Maps, Apple Maps, OpenStreetMap link or a geo:" inputMode="url" maxLength={600}/>
                <small className="fieldnote">Open the place in your maps app, share it, and paste the link here. The location is read from the link; you never type coordinates.</small></div>
               {addErr&&<p className="live-error" role="alert">{addErr}</p>}
               <div className="live-form-actions">
                <button type="button" className="btn pri sm" disabled={addBusy} onClick={()=>void addVenue()}>{addBusy?'Adding…':'Add venue'}</button>
                <button type="button" className="btn sec sm" onClick={()=>{setAddOpen(false);setAddErr('')}}>Cancel</button>
               </div>
              </div>}
           </div>
           {venuePick&&<p className="fieldnote">Chosen: {venuePick.name}. {venuePick.latitude==null?'This venue has no map location yet, so the event page will show the address without a map.':'Its map location comes from the record, so the event page can show a map and open the route.'}</p>}
          </div>;
         })()}
        </div>
        <div className="frow"><label className="fl" htmlFor="wzDesc">Description</label><textarea className="fld" id="wzDesc" placeholder="What players should know..." value={desc} onChange={e=>setDesc(e.target.value)} maxLength={2000}/></div>
       </section>}

       {step===3&&<section className={'step'+animClass} data-name="Registration">
        <div className="frow2">
         <div className="frow"><label className="fl" htmlFor="wzRegOpen">Registration opens</label><div className="datetime"><AppDateInput className="fld" id="wzRegOpen" value={regOpen} onChange={e=>setRegOpen(e.target.value)}/><input className="fld" type="time" aria-label="Registration opens time" value={regOpenTime} onChange={e=>setRegOpenTime(e.target.value)}/></div></div>
         <div className="frow"><label className="fl" htmlFor="wzRegClose">Registration closes</label><div className="datetime"><AppDateInput className="fld" id="wzRegClose" value={regClose} onChange={e=>setRegClose(e.target.value)}/><input className="fld" type="time" aria-label="Registration closes time" value={regCloseTime} onChange={e=>setRegCloseTime(e.target.value)}/></div></div>
        </div>
        <div className="frow2">
         <div className="frow"><label className="fl" htmlFor="wzFee">Entry fee (₹, 0 = free)</label><input className="fld" id="wzFee" type="number" min="0" value={fee} onChange={e=>setFee(e.target.value)}/></div>
         {user.role!=='organizer'
          ?<div className="frow"><label className="fl" htmlFor="wzScope">Who can enter</label><select className="sel" id="wzScope" value={scope} onChange={e=>setScope(e.target.value)}>
            <option value="open">Open tournament - anyone can enter, listed publicly</option>
            <option value="club">Club only - members of the academy</option>
           </select></div>
          :<div className="frow"><label className="fl">Who can enter</label><input className="fld" value="Open tournament - anyone can enter" disabled/></div>}
        </div>
        <p className="stephint">Leave the dates blank to keep registration open while the event is published. A category fee overrides this event fee.</p>
       </section>}

       {step===4&&<section className={'step'+animClass} data-name="Categories">
        {mode==='season'?<div>
         <p className="stephint" style={{marginBottom:12}}>This event runs these season categories. Leave one out to run a narrower event inside the season; the ranking table still counts every other event.</p>
         {SEASON_CATEGORY_PRESETS.filter(c=>seasonCats.includes(c.key)).map(c=>{const on=seasonCatPick.length===0||seasonCatPick.includes(c.key);return <button type="button" key={c.key} className={'etype'+(on?' on':'')} aria-pressed={on} onClick={()=>setSeasonCatPick(cur=>{const base=cur.length?cur:seasonCats;return base.includes(c.key)?base.filter(k=>k!==c.key):[...base,c.key]})}><b>{c.label}</b><small>{c.family==='age'?'Age category':'Level category'}</small></button>})}
         <p className="stephint" style={{marginTop:10}}>{seasonCatPick.length?seasonCatPick.length+' of '+seasonCats.length+' season categories run here.':'All '+seasonCats.length+' season categories run here.'}</p>
        </div>:<>
        <p className="stephint" style={{marginBottom:12}}>Add categories from the list, grouped by your event types. Each one raises a flag in the hall and carries its own type.</p>
        {cats.length>0&&<ul className="catchips">{cats.map(c=><li key={c.n}><span>{c.n}</span><em>{c.fmt}{c.fmt==='Groups + knockout'&&c.qual?' · top '+c.qual:''}</em><button type="button" aria-label={'Remove '+c.n} onClick={()=>setCats(cs=>cs.filter(x=>x.n!==c.n))}>✕</button></li>)}</ul>}
        <button type="button" className="catpickbtn wzw-catpickbtn" aria-expanded={menuOpen} onClick={e=>{e.stopPropagation();setMenuOpen(o=>!o);if(menuOpen)setCustomOpen(false);}}>
         <span>Add category</span>
         <span className="right"><span className="n">{cats.length?cats.length+' added':''}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
         </span>
        </button>
        {menuOpen&&<div className="catmenu wzw-catmenu" onClick={e=>e.stopPropagation()}>
         {etypes.map(et=>(
          <div key={et}>
           <div className="mg">{ETYPES[et].label}</div>
           {CATPRE[et].map(p=>{
            const added=cats.some(c=>c.n===p[0]);
            return <button type="button" key={p[0]} className={'mi'+(added?' added':'')} onClick={()=>{if(added)return;addCategory(p[0],et,p[1],p[2]);setMenuOpen(false);setCustomOpen(false);}}>
             <span>{p[0]}</span>{added&&<span className="tag">Added</span>}
            </button>;
           })}
          </div>
         ))}
         <button type="button" className="mi custom" onClick={()=>setCustomOpen(true)}><span>+ Add custom category...</span></button>
         {customOpen&&<div className="customrow">
          <input className="fld" placeholder="Category name..." aria-label="Custom category name" value={customName} autoFocus
           onChange={e=>setCustomName(e.target.value)}
           onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();const v=customName.trim();if(v){addCategory(v,etypes[0],'Open','Any',true);setCustomName('');setCustomOpen(false);}}}}/>
          <button className="btn sec sm" type="button" onClick={()=>{const v=customName.trim();if(v){addCategory(v,etypes[0],'Open','Any',true);setCustomName('');setCustomOpen(false);setMenuOpen(false);}}}>Add</button>
         </div>}
        </div>}
        <div>
         {cats.map((c,i)=>(
          <div className={'catcard'+(c.open?'':' closed')} key={c.n}>
           <div className="chead">
            <button type="button" className="ctog" aria-expanded={c.open} onClick={()=>updCat(i,{open:!c.open})}>
             <span className="cname">{c.n}</span>
             <span className="csum">{ETYPES[c.et].label} · {c.t} · {c.g}</span>
            </button>
            <button type="button" className="crm" aria-label={'Remove '+c.n} onClick={()=>setCats(cs=>cs.filter((_,j)=>j!==i))}>✕</button>
           </div>
           <div className="cbody"><div className="cgrid">
            <div className="frow"><label className="fl">Type</label><select className="sel" value={c.t} onChange={e=>updCat(i,{t:e.target.value})}>{CAT_TYPES.map(o=><option key={o}>{o}</option>)}</select></div>
            <div className="frow"><label className="fl">Gender</label><select className="sel" value={c.g} onChange={e=>updCat(i,{g:e.target.value})}>{CAT_GENDERS.map(o=><option key={o}>{o}</option>)}</select></div>
            <div className="frow"><label className="fl">Fee (₹, blank = event fee)</label><input className="fld" type="number" min="0" placeholder="0" value={c.fee} onChange={e=>updCat(i,{fee:e.target.value})}/></div>
            <div className="frow"><label className="fl">Entry cap</label><input className="fld" type="number" min="2" placeholder="No cap" value={c.cap} onChange={e=>updCat(i,{cap:e.target.value})}/></div>
            <div className="frow" style={{gridColumn:'1/-1'}}><label className="fl">Structure for {c.n}</label>
             <select className="sel" value={c.fmt} onChange={e=>updCat(i,{fmt:e.target.value,qual:e.target.value==='Groups + knockout'?c.qual:''})}>{CAT_FORMATS.map(o=><option key={o}>{o}</option>)}</select></div>
            {c.fmt==='Groups + knockout'&&<div className="frow"><label className="fl">Qualifiers per group</label><input className="fld" type="number" min="2" max="64" placeholder="2" value={c.qual} onChange={e=>updCat(i,{qual:e.target.value})}/></div>}
            {i===0&&cats.length>1&&<div className="frow" style={{gridColumn:'1/-1'}}><button type="button" className="btn sec sm" onClick={()=>setCats(cs=>cs.map((x,j)=>j===0?x:{...x,fmt:c.fmt,qual:c.fmt==='Groups + knockout'?c.qual:''}))}>Apply {c.fmt} to all {cats.length} categories</button></div>}
           </div>
           <p className="stephint" style={{margin:'10px 0 0'}}>Prizes for this category are set on the Prizes step.</p></div>
          </div>
         ))}
        </div>
        </>}
       </section>}

       {step===5&&<section className={'step'+animClass} data-name="Prizes">
        <p className="stephint" style={{marginBottom:12}}>Set prizes per category - a category can carry cup and medal together. Every type plays its default celebration automatically.</p>
        <div>
         {prizeSection('Event-wide prizes','optional - apply to the whole event',prizes,setPrizes,'event')}
         {cats.map((c,i)=>prizeSection(c.n,ETYPES[c.et].label,c.prizes,ps=>updCat(i,{prizes:ps}),'cat-'+c.n))}
        </div>
       </section>}

       {step===6&&<section className={'step'+animClass} data-name="Tables">
        <p className="stephint">How many tables run in parallel? The hall lays them out.</p>
        <div className="stepper">
         <button type="button" aria-label="Fewer tables" onClick={()=>setCourts(c=>Math.max(1,c-1))}>-</button>
         <b>{courts}</b>
         <button type="button" aria-label="More tables" onClick={()=>setCourts(c=>Math.min(12,c+1))}>+</button>
        </div>
        <p className="stephint">{courts} {courts===1?'table':'tables'} in parallel - matches finish {courts>=8?'fastest, needs a big hall':courts>=4?'in good time':'slowly, cosy hall'}.</p>
       </section>}

       {step===7&&<section className={'step'+animClass} data-name="Series">
        {mode==='season'&&seasonMode==='existing'?<div>
         <p className="seclabel">Season</p>
         <p className="stephint" style={{margin:'0 0 8px'}}>This event files under <b>{seasonDetail?seasonDetail.name:'the season you chose'}</b> and counts into its ranking. Its points table is set on the season, not here.</p>
         {seasonDetail&&<div className="frow2">{seasonDetail.points.map(pt=><div className="frow" key={pt.position}><label className="fl">{pt.label||('Position '+pt.position)}</label><input className="fld" value={pt.points} readOnly/></div>)}</div>}
         <label className="chkrow"><input type="checkbox" checked={isChampionship} onChange={e=>setIsChampionship(e.target.checked)}/> This is the last tournament of the season - mark it the championship</label>
        </div>:mode==='season'?<div>
         <div className="frow2">
          <div className="frow"><label className="fl" htmlFor="wzSeasonStart">Season starts</label><AppDateInput name="season_start" value={seasonStart} onChange={e=>setSeasonStart(e.target.value)}/></div>
          <div className="frow"><label className="fl" htmlFor="wzSeasonEnd">Season ends</label><AppDateInput name="season_end" value={seasonEnd} onChange={e=>setSeasonEnd(e.target.value)}/></div>
         </div>
         <p className="seclabel">Ranking points for each finish</p>
         <div className="frow2">{DEFAULT_SEASON_POINTS.map(pt=><div className="frow" key={pt.position}><label className="fl" htmlFor={'wzPts'+pt.position}>{pt.label}</label><input className="fld" id={'wzPts'+pt.position} type="number" min="0" value={seasonPoints[pt.position]} onChange={e=>setSeasonPoints(v=>({...v,[pt.position]:e.target.value}))}/></div>)}</div>
         <label className="chkrow"><input type="checkbox" checked={isChampionship} onChange={e=>setIsChampionship(e.target.checked)}/> This is the last tournament of the season - mark it the championship</label>
         <p className="stephint">The championship is the final event of the season. Its results count in the same ranking table as every other event.</p>
        </div>:<>
        <div className="frow"><label className="fl" htmlFor="wzSeries">Ranking series</label><select className="sel" id="wzSeries" value={seriesSel} onChange={e=>{setSeriesSel(e.target.value);if(e.target.value)setNewSeries(false);}}>
         <option value="">No series</option>
         {series.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
        </select></div>
        <label className="chkrow"><input type="checkbox" checked={newSeries} onChange={e=>{setNewSeries(e.target.checked);if(e.target.checked)setSeriesSel('');}}/> Create a new series for this event</label>
        {newSeries&&<>
         <div className="frow" style={{marginTop:10}}><label className="fl" htmlFor="wzSeriesName">New series name</label><input className="fld" id="wzSeriesName" placeholder="City TT Circuit 2027" value={newSeriesName} onChange={e=>setNewSeriesName(e.target.value)} maxLength={140}/></div>
         <div className="frow"><label className="fl" htmlFor="wzSeriesStd">Ranking standard</label><input className="fld" id="wzSeriesStd" placeholder="e.g. Club ladder points" value={newSeriesStandard} onChange={e=>setNewSeriesStandard(e.target.value)} maxLength={200}/></div>
        </>}
        </>}
       </section>}

       {step===8&&<section className={'step'+animClass} data-name="Review">
        <div className="frow"><label className="fl" htmlFor="wzStatus">Status when you create it</label><select className="sel" id="wzStatus" value={status} onChange={e=>setStatus(e.target.value)}>{['draft','published'].map(o=><option key={o}>{o}</option>)}</select>
         <small className="fieldnote">{status==='published'?'Players and parents see the event as soon as it is created.':'Saved as a draft: only you can see it until you publish it.'}</small></div>
        <div className="review">
         {reviewRows.map(r=><div className="rr" key={r[0]}><span>{r[0]}</span><b>{r[1]}</b></div>)}
        </div>
        {reviewErrs.length>0&&<p className="drawnote" style={{borderColor:'rgba(252,165,165,.5)',color:'#fca5a5'}}>{reviewErrs.map((e,i)=><span key={i} style={{display:'block'}}>{e}</span>)}</p>}
        <p className="drawnote">Choosing a format does not generate a draw - the draw is generated from accepted entries later. Published events become visible to player and parent accounts.</p>
       </section>}

      </div>
      {stepErr&&<p className="stephint" style={{color:'#fca5a5',marginTop:10}}>{stepErr}</p>}
      <div className="actions">
       <button type="button" className="btn sec" style={{visibility:step===0?'hidden':'visible'}} onClick={()=>go(step-1)}>Back</button>
       <button type="button" className="btn pri" disabled={busy} onClick={()=>step<STEPS.length-1?go(step+1):submit()}>{busy?'Saving…':step===STEPS.length-1?'Create tournament':'Continue'}</button>
      </div>
     </div>

     <div className="stage">
      <div className="stage-head"><b>Arena preview</b><span>{sportName} · {courts} {courts===1?'table':'tables'}{cats.length?' · '+cats.length+' '+(cats.length===1?'category':'categories'):''}</span></div>
      <div className="stage-canvas">
       <canvas id="arena3d" ref={canvasRef}/>
       {!threeOk&&<p className="stephint" style={{padding:'8px 14px'}}>Loading the 3D hall…</p>}
      </div>
      <div className="stage-legend">
       <span><i style={{background:'#2563eb'}}></i>Table</span>
       <span><i style={{background:'#f4536a'}}></i>Platform mat</span>
       <span><i style={{background:'#fb6400'}}></i>Category flags</span>
      </div>
     </div>
    </div>
   </div>
  </div>
 </div>,document.body);
}

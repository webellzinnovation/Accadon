import {KitIcon} from './KitIcon';
import {DesignKit} from './DesignKit';
import './design-system.css';
import {Brand} from './Brand';
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { TournamentHome } from './TournamentHome';
import { TournamentsPage } from './TournamentsPage';
import { DashboardPreviews } from './DashboardPreviews';
import { OverviewConcept } from './OverviewConcept';
import { InquiryForm } from './InquiryForm';
import './brand-fonts.css';
import './styles.css';
import './app-theme.css';
import './kit-tokens.css';
import './kit-workspace.css';
import './kit-motion.css';
import './academy-dashboard-v2.css';
import './shell-topbar.css';
import './kit-v2.css';
import './concept-dashboard.css';
import './academy-dashboard.css';
import './glass-theme.css';
/* dark-theme.css is not imported: the dark palette is off until it passes the contrast checks */
import './overview-concept.css';
import './roam-theme.css';
import './roam-kit.css';
import './kit-chrome.css';
import './design-fixes.css';
import './dashboard-shell.css';
import {ThemeToggle} from './ThemeToggle';
import {doorByKey,type DoorKey} from './loginDoors';
import {enabledSportNames} from './config/sports';
import {initTheme} from './theme';
initTheme();
import { LiveWorkspace } from './LiveWorkspace';
import {SignInAs} from './SignInAs';
import {AcademyStandalone} from './AcademyStandalone';
import { PartnerRegister } from './PartnerRegister';
import { PartnerOnboarding } from './PartnerOnboarding';
gsap.registerPlugin(ScrollTrigger);
const appBase = import.meta.env.BASE_URL;
const appUrl = (path:string) => {
  const relative = path.replace(/^\//,'');
  return appBase + (appBase !== '/' && relative && !relative.startsWith('#') ? '#/' : '') + relative;
};

/* LOGIN is direct: one click opens the single grouped /login page.
   No role dropdown anywhere in the header, menu or bottom bar. */
const LoginLink=({onNavigate}:{onNavigate?:()=>void})=><a className="login-link" href={appUrl('/login')} onClick={onNavigate}><span className="pill-label">Login</span><span className="pill-icon"><KitIcon name="arrow"/></span></a>;

function Header({kit=false}:{kit?:boolean}) {
  const [open, setOpen] = useState(false);
  return <header className="header" data-kit-header={kit||undefined}><a className="wordmark" href={appUrl('/')} aria-label="Accadon home"><Brand/></a><div className="header-login"><LoginLink onNavigate={()=>setOpen(false)}/></div><button className="menu-toggle" aria-expanded={open} aria-controls="navigation" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'} <span><KitIcon name={open?'close':'plus'}/></span></button><nav id="navigation" className={open ? 'open' : ''} aria-label="Main"><a href={appUrl('/tournaments')} onClick={() => setOpen(false)}>Tournaments</a><a href={appUrl('/#how-it-works')} onClick={() => setOpen(false)}>How it works</a><a href={appUrl('/#coaching')} onClick={() => setOpen(false)}>Coaching tools</a><a href={appUrl('/#contact')} onClick={() => setOpen(false)}>Contact</a><LoginLink onNavigate={()=>setOpen(false)}/><ThemeToggle/></nav></header>;
}
/* Mobile app tab bar: four big choices, icon + plain word, always visible.
   A child should not need a hidden menu to move around. */
function BottomNav({route}:{route:string}) {
  const [moreOpen,setMoreOpen]=useState(false);
  const tabs=[
    {label:'Home',icon:'home',href:appUrl('/'),active:route==='/'},
    {label:'Matches',icon:'trophy',href:appUrl('/tournaments'),active:route.startsWith('/tournaments')||route.startsWith('/t/')},
    {label:'Roles',icon:'people',href:appUrl('/workflows'),active:route==='/workflows'},
    {label:'Ask us',icon:'edit',href:appUrl('/inquiry'),active:route==='/inquiry'}];
  const extra=[
    {group:'Play',label:'Tournaments',hint:'Draws, results and entries',icon:'trophy',href:appUrl('/tournaments')},
    {group:'Learn',label:'How it works',hint:'The Accadon system',icon:'layers',href:appUrl('/#how-it-works')},
    {group:'Learn',label:'Coaching tools',hint:'Batches and assessments',icon:'clipboard',href:appUrl('/#coaching')},
    {group:'Learn',label:'Roles & workflows',hint:'Every user type',icon:'people',href:appUrl('/workflows')},
    {group:'Account',label:'Login',hint:'One sign-in, every user type',icon:'user',href:appUrl('/login')},
    {group:'Account',label:'Contact',hint:'Talk to Accadon',icon:'megaphone',href:appUrl('/#contact')}];
  return <><nav className="bottom-tab-bar bottom-tab-bar-more" aria-label="Main">
    {tabs.slice(0,2).map(tab=><a key={tab.label} href={tab.href} aria-current={tab.active?'page':undefined} className={tab.active?'is-active':undefined}><KitIcon name={tab.icon}/><span>{tab.label}</span></a>)}
    <button type="button" className="bottom-more-centre" aria-label="More pages" aria-expanded={moreOpen} aria-haspopup="dialog" onClick={()=>setMoreOpen(true)}><KitIcon name="more"/><span>More</span></button>
    {tabs.slice(2).map(tab=><a key={tab.label} href={tab.href} aria-current={tab.active?'page':undefined} className={tab.active?'is-active':undefined}><KitIcon name={tab.icon}/><span>{tab.label}</span></a>)}
  </nav>
  {moreOpen&&<div className="cr-backdrop rm-more-backdrop" onClick={e=>{if(e.target===e.currentTarget)setMoreOpen(false)}}>
   <div className="cr-sheet rm-more-sheet" role="dialog" aria-label="More pages" aria-modal="true">
    <header><h2>More pages</h2><button type="button" className="app-circle-button" aria-label="Close more pages" onClick={()=>setMoreOpen(false)}><KitIcon name="close"/></button></header>
    {['Play','Learn','Account'].map(g=><div key={g}><h3 className="rm-more-group">{g}</h3><ul>{extra.filter(x=>x.group===g).map(x=><li key={x.label}><a href={x.href} onClick={()=>setMoreOpen(false)}><span className="rm-more-icon"><KitIcon name={x.icon}/></span><span><b>{x.label}</b><small>{x.hint}</small></span><KitIcon name="arrow"/></a></li>)}</ul></div>)}
   </div></div>}</>;
}
function Footer() { return <footer><a className="wordmark" href={appUrl('/')}><Brand/></a><p>Your sport. Your academy. Your system.</p><div><a href={appUrl('/tournaments')}>Tournaments</a><a href={appUrl('/inquiry')}>Enquire</a><a href={appUrl('/privacy')}>Privacy</a></div><span className="footer-place">Table tennis academy software</span></footer>; }
function Landing() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const context = gsap.context(() => {
        /* Content is visible by default: immediateRender:false means nothing is
           hidden before its trigger fires, so fast scroll / late data layout
           shifts can never leave a section (or the enquiry form) invisible. */
        gsap.utils.toArray<HTMLElement>('.reveal').forEach(el => gsap.from(el, { y: 28, opacity: 0, duration: .75, immediateRender: false, clearProps: 'opacity,transform', scrollTrigger: { trigger: el, start: 'top 95%', once: true } }));
        gsap.from('.software-feature', { y: 28, opacity: 0, stagger: .13, duration: .8, ease: 'power3.out', immediateRender: false, clearProps: 'opacity,transform', scrollTrigger: { trigger: '.software-feature-strip', start: 'top 92%', once: true } });
        gsap.from('.process-line', { scaleX: 0, transformOrigin: 'left', duration: 1.2, immediateRender: false, clearProps: 'transform', scrollTrigger: { trigger: '.steps', start: 'top 92%', once: true } });
        gsap.from('.system-node', { y: 25, opacity: 0, stagger: .2, duration: .8, immediateRender: false, clearProps: 'opacity,transform', scrollTrigger: { trigger: '.system-diagram', start: 'top 92%', once: true } });
        requestAnimationFrame(() => ScrollTrigger.refresh());
        setTimeout(() => ScrollTrigger.refresh(), 900);
      }, root);
      return () => context.revert();
    });
    return () => mm.revert();
  }, []);
  return <div ref={root}>
    <TournamentHome tournamentsUrl={appUrl('/tournaments')}/>
    <section className="section software-experience software-stage" id="software-experience"><div className="software-stage-head"><div><div className="eyebrow">THE ACCADON SOFTWARE EXPERIENCE</div><h2>Run the academy.<br/><em>Not the paperwork.</em></h2></div><p>Less chasing details.<br/>More time on court.</p></div><div className="software-feature-strip">{[{n:'01',icon:'list',title:'Attendance, without the chase.',tag:'BATCHES + SESSIONS',marks:['Foundation / 4:00 PM','Development / 5:30 PM'],state:'Session roster'},{n:'02',icon:'grid',title:'Every family. One connection.',tag:'PARENTS + PLAYERS',marks:['One parent profile','Separate player journeys'],state:'Linked, not mixed'},{n:'03',icon:'target',title:'See the progress. Coach better.',tag:'COURSES + ASSESSMENT',marks:['Foundation / Development','Coach-led reviews'],state:'Progress by sport'},{n:'04',icon:'arrow',title:'Your fees. Your control.',tag:'ACADEMY PAYMENTS',marks:['Your payment gateway','Your academy receives fees'],state:'No shared wallet'}].map(f=><a className="software-feature" href="#product-preview" key={f.n}><div className="software-feature-top"><span>{f.n} / {f.tag}</span><KitIcon name={f.icon}/></div><h3>{f.title}</h3><div className="software-mini-ui">{f.marks.map((m,i)=><div key={m}><i className={'rk-dot'+(i?'':' active')}/><span>{m}</span><KitIcon name="arrow"/></div>)}<span className="software-feature-state">{f.state}</span></div><div className="software-feature-bottom">Explore the workspace <KitIcon name="arrow"/></div></a>)}</div><div className="software-stage-footer"><span>FOUR PARTS. ONE ACADEMY WORKSPACE.</span><a className="button primary" href={appUrl('/workflows')}>Try the role workflows <KitIcon name="arrow"/></a></div><p className="software-stage-note">Interactive design preview. Fictional data. Planned paid coaching workspace; pricing not announced. No live accounts or payments.</p></section>
    <DashboardPreviews/>
    <section className="section system" id="coaching"><div className="system-copy reveal"><div className="eyebrow">YOUR DAILY ACADEMY WORKSPACE</div><h2>More time coaching.<br/><em>Less chasing details.</em></h2><p>A paid workspace for the day-to-day work of your academy, across the sports you teach.</p><ul><li><span className="node-ring"><KitIcon name="arrow"/></span><div><h3>Batches, sessions & attendance</h3><p>Allocate players, plan sessions and keep attendance connected.</p></div></li><li><span className="node-ring"><KitIcon name="arrow"/></span><div><h3>Players & parents, together</h3><p>Individual profiles and one parent login for linked children.</p></div></li><li><span className="node-ring"><KitIcon name="arrow"/></span><div><h3>Courses & coach-led assessment</h3><p>Build courses with levels and lessons. Configure assessment to suit your sport.</p></div></li><li><span className="node-ring"><KitIcon name="arrow"/></span><div><h3>Your fees. Your payment gateway.</h3><p>Connect your academy's own gateway. Academy fee payments go to your academy, not a shared platform wallet.</p></div></li></ul></div><div className="system-diagram reveal" aria-label="Concept: academy admin connects coaching, families and academy payments"><div className="diagram-label">YOUR ACADEMY WORKSPACE <span><KitIcon name="arrow"/></span></div><div className="system-node"><span className="node-icon"><KitIcon name="list"/></span><div><small>YOUR ADMIN, IN CONTROL</small><h3>Sports, batches & coaches</h3></div><span>01</span></div><div className="node-connector"><KitIcon name="down"/></div><div className="system-node"><span className="node-icon"><KitIcon name="competition"/></span><div><small>YOUR COACHING STRUCTURE</small><h3>Courses & player progress</h3></div><span>02</span></div><div className="node-connector"><KitIcon name="down"/></div><div className="system-node"><span className="node-icon"><KitIcon name="arrow"/></span><div><small>YOUR ACADEMY RELATIONSHIPS</small><h3>Parents, players & fees</h3></div><span>03</span></div><p className="diagram-note">Planned workflow illustration, not live academy data.</p></div></section>
    <section className="section process" id="how-it-works"><div className="section-heading reveal"><div className="eyebrow">SET UP YOUR ACADEMY</div><h2>Your people. Your process.<br/><em>One academy workspace.</em></h2></div><div className="steps"><div className="process-line"/>{[['01','Set up your academy','Define your academy or sports club and the sports you offer.'],['02','Bring your people together','Organise coaches, player profiles and linked parent accounts.'],['03','Plan your coaching','Connect batches, sessions, attendance and player progress.'],['04','Keep your academy in control','Your admin runs the academy. Your gateway receives your fees.']].map(([n,title,text]) => <article className="step reveal" key={n}><span className="step-badge">{n}</span><h3>{title}</h3><p>{text}</p></article>)}</div><p className="small-print">This is the planned start-up journey. Account claiming and upgrades are not available in this build.</p></section>
    <section className="section coaches"><div className="section-heading reveal"><div className="eyebrow">BUILT FOR TABLE TENNIS</div><h2>One sport, done properly.<br/><em>Then the next one.</em></h2></div><div className="sports-list reveal">{enabledSportNames.map(n=><span key={n}>{n}</span>)}</div><div className="coach-grid"><article className="coach-card reveal"><div className="coach-monogram" aria-hidden="true">ND</div><div><h3>From the academy floor</h3><p>Founded by Nishchithh D, a table tennis coach. Built around the work of running an academy, with a table tennis product vision.</p></div></article><div className="coach-support reveal"><h3>Your academy.<br/>Your own workspace.</h3><p>Academy admins manage their own operations.<br/>Platform administration stays separate.</p></div></div></section>
    <section className="section contact" id="contact"><div className="contact-copy reveal"><div className="eyebrow">LET'S TALK ABOUT YOUR ACADEMY</div><h2>Your sport.<br/>Your ambitions.<br/><em>Let's build around them.</em></h2><p>For academy owners, sports clubs, managers and coaches. Tell us what you run and what you want to manage better.</p><span className="location-label"><span className="status-dot"/> Table tennis. Academy-first.</span><a className="secondary-link" href={appUrl('/inquiry')}>Open the full inquiry form</a><div className="onboarding-note"><p>Tell us about your academy. This form does not create an account, reserve a plan or start a paid subscription.</p></div></div><div className="form-panel reveal"><h3>Bring your academy to Accadon</h3><InquiryForm/></div></section>
  </div>;
}

import {SitePage} from './SitePage';
import {designOf} from './design/surfaces';
import {PublicTournament} from './PublicTournament';

function SimplePage({ children }: { children: React.ReactNode }) { return <main className="simple-page"><a className="secondary-link" href={appUrl('/')}>Back to Accadon</a>{children}</main>; }
function App() {
  const [,refresh] = useState(0);
  useEffect(()=>{const onHash=()=>refresh(v=>v+1);window.addEventListener('hashchange',onHash);return()=>window.removeEventListener('hashchange',onHash)},[]);
  const prefix = appBase.replace(/\/$/,'');
  const path = location.hash.startsWith('#/') ? location.hash.slice(1).split('?')[0] : location.pathname;
  const route = (prefix && path.startsWith(prefix+'/') ? path.slice(prefix.length) : path === prefix ? '/' : path).replace(/\/$/,'') || '/';
  /* The old stylesheets only match under html[data-design="legacy"], and the
     signed-in shell sets that itself. Every surface outside the shell has to say
     which design it is on, or it gets no old rule at all. One line, one map. */
  const shellRoute = ['/app','/app/login','/login','/superadmin','/partner','/live-preview','/signin-as'].includes(route) || route.startsWith('/login/') || route.startsWith('/academy/') || route.startsWith('/app/tournaments/');
  const publicSurface = (r:string) => r === '/' ? 'public:home'
    : (r === '/tournaments'||r.startsWith('/tournaments/')) ? 'public:tournaments'
    : r.startsWith('/t/') ? 'public:tournament'
    : r.startsWith('/sites/') ? 'public:site'
    : r === '/inquiry' ? 'public:inquiry'
    : r === '/partner/register' ? 'public:partner'
    : r === '/partner/onboarding' ? 'public:onboarding'
    : r === '/privacy' ? 'public:privacy'
    : r === '/onboarding' ? 'public:coming-soon'
    : r === '/workflows' ? 'public:home'
    : 'public:home';
  useEffect(() => {
    if (shellRoute && route !== '/app/login') return;
    const design = route.startsWith('/design') || route === '/overview-concept' || route === '/app/login'
      ? 'kit' : designOf(publicSurface(route));
    document.documentElement.dataset.design = design;
  }, [route, shellRoute]);
  const interest = new URLSearchParams(location.hash.startsWith('#/') ? location.hash.split('?')[1] || '' : location.search).get('interest');
  const validInterest = ['tournaments','coaching','both'].includes(interest || '') ? interest! : 'tournaments';
  let content;
  if (route === '/') content = <main id="main"><Landing/></main>;
  else if (route === '/design-system') content = <DesignKit/>;
  else if (route === '/overview-concept') content = <OverviewConcept/>;
  else if (route === '/workflows') content = <main id="main"><section className="section workflows-hero"><div className="eyebrow">ROLE WORKFLOWS / DESIGN PREVIEW</div><h1>Every role.<br/><em>Its own workspace.</em></h1><p>Interactive design preview with fictional data: academy admin, organiser, coach, player and parent each see only their own work.</p></section><DashboardPreviews/></main>;
  else if (route === '/tournaments') content = <TournamentsPage/>;
  else if (route === '/inquiry') content = <SimplePage><div className="eyebrow">LET'S TALK ABOUT YOUR ACADEMY</div><h1>Start with<br/><em>a conversation.</em></h1><p>Tell us about your academy or sports club, the sports you offer and what you need from Accadon.</p><div className="form-panel"><h2>Academy software inquiry</h2><InquiryForm interest={validInterest} full/></div></SimplePage>;
  else if (route === '/privacy') content = <SimplePage><div className="eyebrow">DRAFT NOTICE / OWNER REVIEW REQUIRED</div><h1>Your inquiry<br/><em>details.</em></h1><p>This notice describes the phase-one inquiry form. It needs owner review before accepting real inquiries.</p><h2>What the form collects</h2><p>Your name, mobile number, academy or club name, sport or sports, city, role, software interest, consent and any optional email or message.</p><h2>Why it is collected</h2><p>To save your inquiry for Accadon to review and contact you about the academy software. An inquiry does not create an academy account, enroll a player or process payment. Do not include medical details, identity documents or payment information.</p><h2>Where it goes</h2><p>Inquiry details and a record of contact consent are stored in the configured Postgres database. This form does not send automatic email or WhatsApp messages. The website host handles network requests as part of serving this website.</p><h2>Before public launch</h2><p>The owner must approve this notice, configure a contact for privacy requests and decide retention and deletion practices. Those details are not yet configured. The site must not accept real personal information until that review is complete.</p></SimplePage>;
  else if (route.startsWith('/app/tournaments/')) content = <LiveWorkspace tournamentId={route.slice('/app/tournaments/'.length)}/>;
  else if (route.startsWith('/login/')) { const d=doorByKey(route.slice('/login/'.length)==='organizer'?'organiser':route.slice('/login/'.length)); content = d ? <LiveWorkspace door={d.key as DoorKey}/> : <SimplePage><h1>Login door not found.</h1><p>Open Login and choose your user type there.</p></SimplePage>; }
  else if (route==='/login') { const f=new URLSearchParams((location.hash.split('?')[1]||location.search.replace(/^\?/,''))).get('focus'); const d=doorByKey(f==='organizer'?'organiser':f); content=<LiveWorkspace door={(d?.key||'player') as DoorKey}/>; }
  else if (['/app','/app/login'].includes(route)) content = <LiveWorkspace/>;
  else if (route==='/superadmin') content = <LiveWorkspace portal="superadmin"/>;
  else if (route==='/partner') content = <LiveWorkspace portal="partner"/>;
  else if (route==='/partner/register') content = <PartnerRegister/>;
  else if (route==='/partner/onboarding') content = <PartnerOnboarding/>;
  else if (route==='/live-preview') content = <LiveWorkspace/>;
  else if (route==='/signin-as') content = <SignInAs/>;
  else if (route==='/academy/dashboard') content = <AcademyStandalone page="dashboard"/>;
  else if (route==='/academy/players') content = <AcademyStandalone page="players"/>;
  else if (route==='/academy/assessments') content = <AcademyStandalone page="assessments"/>;
  else if (route==='/academy/subscriptions') content = <AcademyStandalone page="subscriptions"/>;
  else if (route==='/academy/account') content = <AcademyStandalone page="account"/>;
  else if (route.startsWith('/t/')) content = <PublicTournament id={route.slice(3)}/>;
  else if (route.startsWith('/sites/')) content = <SitePage slug={route.slice('/sites/'.length)}/>;
  else if (['/onboarding'].includes(route)) content = <SimplePage><div className="eyebrow">COMING IN THE NEXT BUILD PHASE</div><h1>{route === '/onboarding' ? 'Onboarding' : 'Member & staff access'}<br/><em>is not open yet.</em></h1><p>{route === '/onboarding' ? 'The secure onboarding and review workflow is not available in this phase. No enrollment details have been collected here.' : 'Secure login and private academy tools are still being built. No demo login or shared access code is enabled.'}</p><a className="button primary" href={appUrl('/inquiry')}>Enquire about Accadon</a></SimplePage>;
  else content = <SimplePage><h1>Page not found.</h1><p>Use the link above to return to Accadon.</p></SimplePage>;
  if (route.startsWith('/sites/') || route === '/overview-concept' || route === '/design-system') return content;
  return <><a href="#main" className="skip-link">Skip to content</a>{!shellRoute&&<Header kit={route==='/design-system'}/>}{route === '/' ? content : <div key={route} className="route-in">{content}</div>}{!shellRoute&&<Footer/>}{!shellRoute&&<BottomNav route={route}/>}</>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);

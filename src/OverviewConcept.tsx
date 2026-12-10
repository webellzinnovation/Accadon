/* Concept preview: the workspace Overview page re-structured on the two dashboard
   reels the user sent (2026-12-09). STRUCTURE ONLY - Accadon's own theme, tokens,
   kit buttons and fonts. Numbers here are sample values for design review; the real
   build reads live endpoints and shows honest empty states. */
import {useEffect, useState} from 'react';
import {KitIcon} from './KitIcon';
import {Brand} from './Brand';
import './overview-concept.css';

const motionOk = () => typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function useCount(target: number) {
  const [v, setV] = useState(target);
  useEffect(() => {
    if (!motionOk()) { setV(target); return; }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 800);
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    setV(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}
function Num({v}: {v: number}) { return <>{useCount(v)}</>; }

const NAV: [string, string, string][] = [
  ['overview', 'Overview', 'grid'],
  ['tournaments', 'Tournaments', 'competition'],
  ['students', 'Students', 'people'],
  ['batches', 'Batches', 'list'],
  ['schedule', 'Schedule', 'calendar'],
  ['assessments', 'Assessments', 'target'],
];

const SESSIONS = [
  {time: '4:00 PM', name: 'Foundation batch', where: 'Court A · Coach Arun', tone: 'now', label: 'Starting soon'},
  {time: '5:30 PM', name: 'Development batch', where: 'Court B · Coach Priya', tone: 'next', label: 'Next'},
  {time: '7:00 PM', name: 'Match practice', where: 'Court A · Coach Nishchithh', tone: 'later', label: 'Later'},
];

const REQUESTS = [
  {name: 'Aarav Kumar', who: 'Parent: S. Kumar · Table tennis', initials: 'AK'},
  {name: 'Meera Iyer', who: 'Parent: R. Iyer · Table tennis', initials: 'MI'},
  {name: 'Rohan Das', who: 'Self-registered · Table tennis', initials: 'RD'},
];

const CHECKS = [
  {text: 'Academy profile', done: true, chip: ''},
  {text: 'Sports and divisions', done: true, chip: ''},
  {text: 'Add your first batch', done: false, chip: 'Due today'},
  {text: 'Publish your website', done: false, chip: 'Professional'},
];

const RINGS: [number, string, string][] = [[92, 'Attendance', '92%'], [40, 'Assessments', '40%'], [76, 'Fees', '76%']];

const COACHES = [
  {initials: 'ND', name: 'Nishchithh D', role: 'Head coach'},
  {initials: 'AP', name: 'Arun P', role: 'Coach · Foundation'},
  {initials: 'PK', name: 'Priya K', role: 'Coach · Development'},
];

const DAYS: [string, number, boolean, boolean][] = [
  ['Mon', 7, false, true],
  ['Tue', 8, false, false],
  ['Wed', 9, true, true],
  ['Thu', 10, false, true],
  ['Fri', 11, false, true],
  ['Sat', 12, false, true],
  ['Sun', 13, false, false],
];

export function OverviewConcept() {
  const [open, setOpen] = useState(() => { try { return localStorage.getItem('accadon:sidebar') === 'open'; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem('accadon:sidebar', open ? 'open' : 'closed'); } catch {} }, [open]);
  const students = 18;
  const cap = 30;
  const used = Math.round((students / cap) * 100);
  return <main id="main" className="ov-page">
    <div className="ov-shell">
      <aside className={`ov-rail${open ? ' is-open' : ''}`} id="ov-rail">
        <span className="ov-rail-brand"><Brand/></span>
        <nav aria-label="Workspace">
          {NAV.map(([id, label, icon]) => <button type="button" key={id} data-tip={label} aria-label={label} aria-current={id === 'overview' ? 'page' : undefined}>
            <KitIcon name={icon}/><span className="ov-nav-label">{label}</span>
          </button>)}
        </nav>
        <div className="ov-rail-foot">
          <span className="ov-avatar">ND</span>
          <span className="ov-rail-user"><b>Nishchithh D</b><small>Academy admin</small></span>
        </div>
      </aside>

      <div className="ov-main">
        <header className="ov-topbar">
          <button type="button" className="ov-rail-toggle" aria-expanded={open} aria-controls="ov-rail" aria-label={open ? 'Collapse sidebar' : 'Expand sidebar'} onClick={() => setOpen(v => !v)}>
            <KitIcon name={open ? 'left' : 'right'}/>
          </button>
          <span className="ov-crumb">Workspace <b>/</b> Overview</span>
          <span className="ov-search"><KitIcon name="command"/><span>Search students, batches, tournaments</span><kbd>⌘K</kbd></span>
          <span className="ov-top-actions">
            <button type="button" className="ov-bell" aria-label="Notifications, 3 unread"><KitIcon name="bolt"/><b>3</b></button>
            <span className="ov-avatar">ND</span>
          </span>
        </header>

        <div className="ov-greet ov-rise">
          <div>
            <small>Good evening, Nishchithh</small>
            <h1 className="ov-h1">Your academy, at a <em>glance</em>.</h1>
          </div>
          <span className="ov-date"><KitIcon name="calendar"/> Wed 9 Dec</span>
        </div>

        <section className="ov-card ov-hero ov-rise" aria-label="Active students and student requests">
          <div>
            <p className="ov-eyebrow">Starter plan · active students</p>
            <p className="ov-big"><Num v={students}/><small>/ {cap}</small></p>
            <p className="ov-hero-sub">3 joined this week. Your plan includes {cap} students.</p>
            <div className="ov-progress" role="img" aria-label={`${students} of ${cap} students used`}>
              <span className="ov-progress-fill" style={{width: `${used}%`}}/>
              <span className="ov-progress-dot" style={{left: `${used}%`}}/>
            </div>
            <div className="ov-progress-scale"><span>{students} now</span><span>{cap} included</span></div>
          </div>
          <div className="ov-hero-side">
            <p className="ov-eyebrow">Waiting for you</p>
            <p className="ov-hero-count">3 student requests</p>
            <div className="ov-avatars">
              {REQUESTS.map(r => <span key={r.initials}>{r.initials}</span>)}
            </div>
            <button type="button" className="button primary">Review requests <KitIcon name="arrow"/></button>
          </div>
        </section>

        <div className="ov-stats ov-rise">
          {[
            {label: 'Batches this week', value: 6, note: '2 sessions left today', icon: 'list'},
            {label: 'Sessions today', value: 3, note: 'First at 4:00 PM', icon: 'clock'},
            {label: 'Assessments to record', value: 12, note: 'Across 2 batches', icon: 'target'},
          ].map(t => <article className="ov-card ov-tile" key={t.label}>
            <div className="ov-tile-top"><span>{t.label}</span><span className="ov-tile-ico"><KitIcon name={t.icon}/></span></div>
            <b><Num v={t.value}/></b>
            <p>{t.note}</p>
          </article>)}
        </div>

        <div className="ov-grid ov-rise">
          <div className="ov-stack">
            <section className="ov-card ov-pad" aria-label="Today's sessions">
              <div className="ov-head"><h2>Today's sessions</h2><button type="button" className="ov-link">Full schedule</button></div>
              {SESSIONS.map(s => <div className="ov-row" key={s.time}>
                <span className="ov-time">{s.time}</span>
                <span className="ov-row-main"><b>{s.name}</b><small>{s.where}</small></span>
                <span className={`ov-chip ${s.tone}`}>{s.label}</span>
              </div>)}
            </section>

            <section className="ov-card ov-pad" aria-label="Student requests">
              <div className="ov-head"><h2>Student requests</h2><span className="ov-chip later">3 waiting</span></div>
              {REQUESTS.map(r => <div className="ov-req" key={r.name}>
                <span className="ov-avatar soft">{r.initials}</span>
                <span className="ov-row-main"><b>{r.name}</b><small>{r.who}</small></span>
                <span className="live-record-actions ov-req-actions">
                  <button type="button" className="button primary">Accept</button>
                  <button type="button" className="live-secondary">Decline</button>
                </span>
              </div>)}
              <p className="ov-hint">Accepting counts toward your plan's 30 students.</p>
            </section>
          </div>

          <div className="ov-stack">
            <section className="ov-card ov-pad" aria-label="This week">
              <div className="ov-head"><h2>This week</h2><span className="ov-chip later">Dec</span></div>
              <div className="ov-dates">
                {DAYS.map(([d, n, today, has]) => <span className={`ov-day${today ? ' today' : ''}`} key={n}>
                  <small>{d}</small><b>{n}</b>{has ? <i/> : <i className="off"/>}
                </span>)}
              </div>
            </section>

            <section className="ov-card ov-pad" aria-label="Setup checklist">
              <div className="ov-head"><h2>Finish setup</h2><span className="ov-chip later">2 of 4</span></div>
              {CHECKS.map(c => <div className={`ov-check${c.done ? ' done' : ''}`} key={c.text}>
                <i>{c.done ? <KitIcon name="check"/> : null}</i>
                <span>{c.text}</span>
                {c.chip ? <span className="ov-chip later">{c.chip}</span> : null}
              </div>)}
            </section>

            <section className="ov-card ov-pad" aria-label="This week at a glance">
              <div className="ov-head"><h2>At a glance</h2></div>
              <div className="ov-rings">
                {RINGS.map(([p, label, text]) => <span className="ov-ring" key={label}>
                  <i style={{['--p' as string]: p}} data-v={text}/><small>{label}</small>
                </span>)}
              </div>
            </section>
          </div>
        </div>

        <section className="ov-accent ov-rise" aria-label="Tournaments">
          <div>
            <p className="ov-eyebrow on-dark">Free on every plan</p>
            <h2>Run your own tournament</h2>
            <p>Publish a page, take entries and run the draw. Tournaments are unlimited and free for your academy.</p>
          </div>
          <button type="button" className="live-secondary">Create tournament <KitIcon name="arrow"/></button>
        </section>

        <section className="ov-card ov-pad ov-rise" aria-label="Your coaches">
          <div className="ov-head"><h2>Your coaches</h2><button type="button" className="ov-link">Manage team</button></div>
          <div className="ov-coaches">
            {COACHES.map(c => <div className="ov-coach" key={c.initials}>
              <span className="ov-avatar">{c.initials}</span>
              <span><b>{c.name}</b><small>{c.role}</small></span>
            </div>)}
          </div>
        </section>

        <p className="ov-note">Concept preview · structure only, sample numbers. Nothing here is live data and no action is wired.</p>
      </div>
    </div>
  </main>;
}

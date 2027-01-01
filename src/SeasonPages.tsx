import {useEffect,useState} from 'react';
import {api,formValues} from './LiveWorkspace';
import {AppDialog} from './AppDialog';
import {DateFormField,AppDateInput} from './AppDateInput';
import {KitSelect,KitFormSelect} from './KitPickers';
import {KitIcon} from './KitIcon';
import {ENABLED_SPORT_IDS,SPORT_NAMES} from './config/sports';
import './season-page.css';

/* Seasons, built from the finished tournament page's own design: breadcrumb,
   display title with the orange italic second word, subtitle, meta row, thick
   rule, pill tabs per category, the group card for each tournament, and the
   PLAYER / W-L / POINTS table for the ranking. */

type SeasonRow = {
  id: string;
  name: string;
  sport: string;
  ranking_standard: string;
  description: string;
  starts_on: string | null;
  ends_on: string | null;
  events: number;
  categories: number;
  championship_name: string | null;
  championship_tournament_id: string | null;
};
type SeasonCategory = {id: string; label: string; family: string; kind: string; level: string | null; gender: string | null};
type SeasonTournament = {id: string; name: string; status: string; starts_on: string | null; ends_on: string | null; format: string; venue: string; categories: number; entries: number};
type RankingRow = {player_id: string; name: string; events: number; won: number; lost: number; points: number; best: string};
type RankingTable = {category_id: string; category_label: string; family: string; level: string | null; rows: RankingRow[]};
type SeasonPoints = {winner: number; runner_up: number; semi_finalist: number; quarter_finalist: number; participation: number};
type Season = {name: string; sport: string; starts_on: string | null; ends_on: string | null; ranking_standard: string; description: string; championship_tournament_id: string | null; points?: SeasonPoints};

const POSITION_LABEL: Record<string, string> = {
  winner: 'Winner',
  runner_up: 'Runner-up',
  semi_finalist: 'Semi-finalist',
  quarter_finalist: 'Quarter-finalist',
  participation: 'Played',
};
const POINT_ORDER: (keyof SeasonPoints)[] = ['winner', 'runner_up', 'semi_finalist', 'quarter_finalist', 'participation'];
const day = (d: string | null) => (d ? new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'}) : 'Not set');
const seasonName = (n: string) => (n || '').replace(/\bSeries\b/g, 'Season');
const sportName = (s: string) => (s || '').replaceAll('_', ' ');

/* The second word of a title is the italic orange one, the way the tournament
   page writes League Cup. */
function twoTone(title: string) {
  const parts = title.trim().split(/\s+/);
  if (parts.length < 2) return <>{title}</>;
  const last = parts.pop() as string;
  return <>{parts.join(' ')} <em>{last}</em></>;
}

export function SeasonsPage({canManage,onOpen,onCreate}:{canManage:boolean;onOpen:(id:string)=>void;onCreate:()=>void}) {
  const [rows,setRows] = useState<SeasonRow[]>([]);
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(true);
  useEffect(() => {
    void (async () => {
      try {
        const r = (await api('/series')) as {series: SeasonRow[]};
        setRows(r.series || []);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);
  const events = rows.reduce((n, s) => n + (s.events || 0), 0);
  const marked = rows.filter(s => s.championship_tournament_id).length;
  return <div className="pub-t pub-t2 season-page season-page-list">
    <nav className="pub-crumb" aria-label="Breadcrumb">
      <a className="pub-back" href="#/app?tab=tournaments" aria-label="Back to tournaments"><KitIcon name="left"/></a>
      <span><a href="#/app?tab=tournaments">Tournaments</a><i>/</i><b>Seasons</b></span>
    </nav>
    <header className="pub-hero">
      <div className="pub-hero-main">
        <h1>Tournament <em>seasons</em></h1>
        <div className="pub-hero-summary">
          <p>A season holds several tournaments. Every event feeds one ranking table per category, and the last tournament is the championship.</p>
          <span className="pub-sum-chips"><span className="pub-status live"><i className="pub-dot" aria-hidden="true"/>{rows.length} {rows.length === 1 ? 'season' : 'seasons'}</span></span>
        </div>
        <ul className="pub-facts">
          <li>{events} tournaments inside seasons</li>
          <li>{marked} of {rows.length} championships marked</li>
        </ul>
      </div>
      {canManage && <div className="pub-hero-cta"><button type="button" className="grp-mxbtn" onClick={onCreate}>Create a season</button></div>}
    </header>
    <div className="pub-bar"/>
    <section className="pub-panel" aria-live="polite">
      {error && <div className="live-error" role="alert">{error}</div>}
      {loading && <p className="live-muted">Loading seasons…</p>}
      {!loading && rows.length === 0 && <div className="live-empty"><span className="live-empty-icon"><KitIcon name="crown"/></span><h3>No seasons yet</h3><p>Create a tournament and choose Season at the first step, or start one here.</p></div>}
      {rows.length > 0 && <div className="pub-t-info">
        {rows.map(s => <article className="grp season-card-pop" key={s.id}>
          <header className="grp-head">
            <h3 className="grp-title">{seasonName(s.name)}</h3>
            <span className={s.championship_tournament_id ? 'td-chip td-chip--done' : 'td-chip td-chip--todo'}><i/>{s.championship_tournament_id ? 'Championship' : 'No championship'}</span>
            <button className="grp-mxbtn season-open-primary" type="button" onClick={() => onOpen(s.id)}>Open season<KitIcon name="arrow"/></button>
          </header>
          <ul className="pub-t-facts">
            <li><span>Runs</span><b>{day(s.starts_on)} – {day(s.ends_on)}</b></li>
            <li><span>Tournaments</span><b>{s.events}</b></li>
            <li><span>Categories</span><b>{s.categories}</b></li>
            <li><span>Championship</span><b>{s.championship_name ? seasonName(s.championship_name) : 'Not marked'}</b></li>
          </ul>
        </article>)}
      </div>}
    </section>
  </div>;
}

export function SeasonDetailPage({id,canManage,onBack}:{id:string;canManage:boolean;onBack:()=>void}) {
  const [season,setSeason] = useState<Season | null>(null);
  const [cats,setCats] = useState<SeasonCategory[]>([]);
  const [tournaments,setTournaments] = useState<SeasonTournament[]>([]);
  const [tables,setTables] = useState<RankingTable[]>([]);
  const [active,setActive] = useState<string>('');
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  const [champSel,setChampSel] = useState('');
  const [addOpen,setAddOpen] = useState(false);
  const [newName,setNewName] = useState('');
  const [newDate,setNewDate] = useState('');
  const [loading,setLoading] = useState(true);
  const [loadTick,setLoadTick] = useState(0);

  async function load() {
    const d = (await api('/series/' + id)) as {season: Season; categories: SeasonCategory[]; tournaments: SeasonTournament[]};
    const r = (await api('/series/' + id + '/ranking')) as {tables: RankingTable[]};
    setSeason(d.season);
    setCats(d.categories || []);
    setTournaments(d.tournaments || []);
    setTables(r.tables || []);
    setChampSel(cur => cur || d.season.championship_tournament_id || '');
    setActive(cur => cur || d.categories?.[0]?.id || '');
  }
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError('');
    const timer = setTimeout(() => { if (!cancelled) { setLoading(false); setError('The season is taking too long to load. Check your connection and try again.'); } }, 12000);
    void (async () => {
      try { await load(); if (!cancelled) setLoading(false); }
      catch (e) { if (!cancelled) { setError((e as Error).message || 'The season could not load.'); setLoading(false); } }
      finally { clearTimeout(timer); }
    })();
    return () => { cancelled = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, loadTick]);

  async function run(fn: () => Promise<void>) {
    setBusy(true); setError(''); setNotice('');
    try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  const table = tables.find(t => t.category_id === active) || tables[0];
  const championship = tournaments.find(t => t.id === season?.championship_tournament_id) || null;
  const points = season?.points;
  const pointsLine = points ? POINT_ORDER.map(k => `${POSITION_LABEL[k]} ${points[k]}`).join(' · ') : 'Set on the season';

  if (!season) return <div className="pub-t pub-t2 season-page">
    <nav className="pub-crumb" aria-label="Breadcrumb"><a className="pub-back" href="#seasons" onClick={e => { e.preventDefault(); onBack(); }} aria-label="Back to seasons"><KitIcon name="left"/></a><span><a href="#seasons" onClick={e => { e.preventDefault(); onBack(); }}>Seasons</a><i>/</i><b>Season</b></span></nav>
    {error && !loading ? <div className="season-load-state" role="alert"><h2>Season could not load</h2><p>{error}</p><button type="button" className="grp-mxbtn season-open-primary" onClick={() => setLoadTick(t => t + 1)}>Try again</button></div>
      : <div className="season-load-state" role="status" aria-busy="true" aria-label="Loading season"><span className="season-skel season-skel-chip"/><span className="season-skel season-skel-title"/><span className="season-skel season-skel-line"/><div className="season-skel-stats"><span/><span/><span/></div><p>Loading season…</p></div>}
  </div>;

  return <div className="pub-t pub-t2 season-page">
    <nav className="pub-crumb" aria-label="Breadcrumb">
      <a className="pub-back" href="#seasons" onClick={e => { e.preventDefault(); onBack(); }} aria-label="Back to seasons"><KitIcon name="left"/></a>
      <span><a href="#seasons" onClick={e => { e.preventDefault(); onBack(); }}>Seasons</a><i>/</i><b><span className="crumb-long">{seasonName(season.name)}</span><span className="crumb-short">Season</span></b></span>
    </nav>
    <header className="pub-hero">
      <div className="pub-hero-main">
        <h1>{twoTone(seasonName(season.name))}</h1>
        <div className="pub-hero-summary">
          <p>{season.ranking_standard || 'Season ranking'}{season.description ? ` · ${season.description}` : ''}</p>
          <span className="pub-sum-chips">
            <span className={championship ? 'pub-status live' : 'pub-status'}><i className="pub-dot" aria-hidden="true"/>{championship ? 'Championship marked' : 'Championship not marked'}</span>
          </span>
        </div>
        <ul className="pub-facts">
          <li><KitIcon name="target"/>{sportName(season.sport)}</li>
          <li>{cats.length} categories</li>
          <li>{tournaments.length} tournaments</li>
          <li><KitIcon name="clock"/>{day(season.starts_on)} – {day(season.ends_on)}</li>
        </ul>
      </div>
      {canManage && <div className="pub-hero-cta">
        <button type="button" className="grp-mxbtn" onClick={() => setAddOpen(o => !o)}>{addOpen ? 'Close' : 'Add a tournament'}</button>
      </div>}
    </header>
    <div className="pub-bar">
      <div className="tour-detail-tabs pub-t-tabs" role="tablist" aria-label="Season categories">
        {cats.map(c => <button key={c.id} role="tab" aria-selected={active === c.id} onClick={() => setActive(c.id)}>{c.label}</button>)}
      </div>
    </div>
    <section className="pub-panel" aria-live="polite">
      {error && <div className="live-error" role="alert">{error}</div>}
      {notice && <div className="live-success" role="status">{notice}</div>}

      {table && (table.rows.length === 0
        ? <div className="live-empty"><span className="live-empty-icon"><KitIcon name="crown"/></span><h3>No results in {table.category_label} yet</h3><p>Points appear here as soon as a tournament in the season has a scored draw.</p></div>
        : <article className="grp">
            <header className="grp-head">
              <h3 className="grp-title">{table.category_label}</h3>
              <span className="td-chip td-chip--done"><i/>{table.rows.length} ranked</span>
            </header>
            <div className="ds-gs-head"><span>Player</span><span>W-L</span><span>Points</span></div>
            {table.rows.map((r, i) => <div className={`ds-gs-row${i === 0 ? ' is-lead' : ''}`} key={r.player_id}>
              <span className="ds-gs-name"><i className="ds-gs-rk">{i + 1}</i><span className="ds-gs-nm">{r.name}</span></span>
              <span className="ds-gs-wl">{r.won}-{r.lost}</span>
              <span className="ds-gs-pts">{r.points}</span>
            </div>)}
          </article>)}
      {table && table.rows.length > 0 && <p className="live-muted">W-L counts completed matches in the season&apos;s tournaments. Ties are broken by best finish, then by the number of events played. Points are the season&apos;s own: {pointsLine}.</p>}

      <div className="pub-t-info">
        {tournaments.map(t => <article className="grp" key={t.id}>
          <header className="grp-head">
            <h3 className="grp-title">{t.name}</h3>
            <span className={t.id === season.championship_tournament_id ? 'td-chip td-chip--done' : 'td-chip td-chip--todo'}><i/>{t.id === season.championship_tournament_id ? 'Championship' : t.status}</span>
            <button className="grp-mxbtn" type="button" onClick={() => { window.location.hash = '#/app/tournaments/' + t.id; }}>Open<KitIcon name="arrow"/></button>
          </header>
          <ul className="pub-t-facts">
            <li><span>Start date</span><b>{day(t.starts_on)}</b></li>
            <li><span>Categories</span><b>{t.categories}</b></li>
            <li><span>Entries</span><b>{t.entries}</b></li>
            <li><span>Venue</span><b>{t.venue || 'Not set'}</b></li>
          </ul>
        </article>)}
      </div>
      {tournaments.length === 0 && <div className="live-empty"><span className="live-empty-icon"><KitIcon name="crown"/></span><h3>No tournaments in this season yet</h3><p>Add the first one with the button in the header. It runs every season category.</p></div>}

      {canManage && <article className="pub-card">
        <h3>Organiser</h3>
        <ul className="pub-t-facts">
          <li><span>Championship</span><b>{championship ? championship.name : 'Not marked'}</b></li>
        </ul>
        <div className="kit-row">
          <KitSelect label="Championship tournament" value={champSel} options={tournaments.map(t => ({value: t.id, label: t.name}))} onChange={setChampSel}/>
          <button className="button" disabled={busy || !champSel || champSel === season.championship_tournament_id} onClick={() => void run(async () => {
            await api('/series/' + id + '/championship', 'PUT', {tournament_id: champSel});
            await load();
            setNotice('Championship marked. It is the closing tournament of the season.');
          })}>Mark championship</button>
        </div>
        {addOpen && <form className="tf" onSubmit={e => {
          e.preventDefault();
          void run(async () => {
            await api('/tournaments', 'POST', {
              name: newName.trim(),
              sport: season.sport || 'table_tennis',
              format: 'single_elimination',
              status: 'draft',
              venue: '',
              starts_on: newDate || null,
              ends_on: newDate || null,
              series_id: id,
              /* the season carries the academy; without it an academy admin's create
                 is refused as "Select your own academy" */
              academy_id: (season as {academy_id?: string | null}).academy_id ?? null,
              entry_scope: 'open',
              entry_fee_paise: 0,
              description: '',
              categories: cats.map(c => ({event_type: 'singles', kind: c.kind === 'level' ? 'open' : c.kind, label: c.label, gender: c.gender, level: c.level, series_category_label: c.label, fee_paise: 0, prizes: []})),
              prizes: [],
            });
            setNewName(''); setNewDate(''); setAddOpen(false);
            await load();
            setNotice('Tournament added to the season with its categories.');
          });
        }}>
          <div className="frow"><label className="fl">Tournament name</label><input className="fld" required minLength={2} maxLength={140} value={newName} onChange={e => setNewName(e.target.value)} placeholder="Winter Cup"/></div>
          <div className="frow"><label className="fl">Start date</label><AppDateInput name="season_event_start" value={newDate} onChange={e => setNewDate(e.target.value)}/></div>
          <p className="stephint">It runs all {cats.length} season categories. Draw and results are opened from the tournament itself.</p>
          <div className="kit-row"><button className="button primary" disabled={busy}>Add tournament</button><button type="button" className="button" disabled={busy} onClick={() => setAddOpen(false)}>Cancel</button></div>
        </form>}
      </article>}
    </section>
  </div>;
}

/* Creating a season from the seasons page: the fields the API needs to open one,
   nothing else. Categories and points are added on the season's own page, where
   the ranking table shows what each one does. */
export function SeasonCreateDialog({onClose,onCreated}:{onClose:()=>void;onCreated:(id:string)=>void}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  return <AppDialog title="Create a season" onClose={onClose}>
    <form className="tf" onSubmit={e=>{e.preventDefault();const v=formValues(e);setBusy(true);setError('');
      void api('/series','POST',{name:String(v.name||''),sport:String(v.sport||''),ranking_standard:String(v.ranking_standard||''),description:String(v.description||''),starts_on:v.starts_on?String(v.starts_on):null,ends_on:v.ends_on?String(v.ends_on):null})
        .then(r=>{const id=(r as {id:string}).id;onClose();onCreated(id)})
        .catch(err=>setError((err as Error).message))
        .finally(()=>setBusy(false))}}>
      {error&&<p className="live-error" role="alert">{error}</p>}
      <label>Season name<input name="name" required minLength={2} maxLength={140} placeholder="2026 Academy Season"/></label>
      <KitFormSelect label="Sport" name="sport" defaultValue={ENABLED_SPORT_IDS[1]} options={ENABLED_SPORT_IDS.map(id=>({value:id,label:SPORT_NAMES[id]||id}))}/>
      <label>Ranking standard<input name="ranking_standard" maxLength={200} placeholder="e.g. Best of three, BWF laws"/></label>
      <label>Description<textarea name="description" rows={2} maxLength={2000}/></label>
      <div className="frow"><DateFormField label="Starts on" name="starts_on"/><DateFormField label="Ends on" name="ends_on"/></div>
      <button className="button primary" disabled={busy}>{busy?'Creating…':'Create season'}</button>
    </form>
  </AppDialog>;
}

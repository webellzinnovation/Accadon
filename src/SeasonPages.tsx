import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';
import {AppDateInput} from './AppDateInput';
import './season.css';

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
type RankingRow = {player_id: string; name: string; events: number; points: number; best: string; results: {tournament_id: string; tournament_name: string; position: string; points: number}[]};
type RankingTable = {category_id: string; category_label: string; family: string; level: string | null; rows: RankingRow[]};

const POSITION_LABEL: Record<string, string> = {
  winner: 'Winner',
  runner_up: 'Runner-up',
  semi_finalist: 'Semi-finalist',
  quarter_finalist: 'Quarter-finalist',
  participation: 'Played',
};
const day = (d: string | null) => (d ? new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'}) : 'Not set');
const statusChip = (s: string) => 'ui-chip ' + (s === 'published' ? 'green' : s === 'completed' ? 'blue' : s === 'cancelled' ? 'red' : 'amber');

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
  return <div className="season-page">
    <div className="live-list-heading"><h2>Seasons</h2>{canManage && <button className="button primary" onClick={onCreate}>+ Create a season</button>}</div>
    <p className="live-muted">A season holds several tournaments. Every event feeds one ranking table per category, and the last tournament is marked as the championship.</p>
    {error && <p className="live-error" role="alert">{error}</p>}
    {loading && <p className="live-muted">Loading seasons…</p>}
    {!loading && rows.length === 0 && <div className="live-empty"><span>♜</span><h3>No seasons yet</h3><p>Create a tournament and choose Season at the first step, or start one here.</p></div>}
    <div className="live-record-grid">
      {rows.map(s => <article className="live-record" key={s.id}>
        <div className="live-record-top">
          <span className="ui-chip">{s.sport.replaceAll('_',' ')}</span>
          <span className="ui-chip">{s.categories} categories</span>
          <small>{s.events} tournaments</small>
        </div>
        <h3>{s.name}</h3>
        <p>{s.ranking_standard || 'Season ranking'}</p>
        <dl>
          <div><dt>Runs</dt><dd>{day(s.starts_on)} – {day(s.ends_on)}</dd></div>
          <div><dt>Championship</dt><dd>{s.championship_name || 'Not marked yet'}</dd></div>
        </dl>
        <div className="live-record-actions"><button className="live-secondary" onClick={() => onOpen(s.id)}>Open season ↗</button></div>
      </article>)}
    </div>
  </div>;
}

export function SeasonDetailPage({id,canManage,onBack}:{id:string;canManage:boolean;onBack:()=>void}) {
  const [season,setSeason] = useState<{name:string;starts_on:string|null;ends_on:string|null;ranking_standard:string;description:string;championship_tournament_id:string|null} | null>(null);
  const [cats,setCats] = useState<SeasonCategory[]>([]);
  const [tournaments,setTournaments] = useState<SeasonTournament[]>([]);
  const [tables,setTables] = useState<RankingTable[]>([]);
  const [active,setActive] = useState<string>('');
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  const [addOpen,setAddOpen] = useState(false);
  const [newName,setNewName] = useState('');
  const [newDate,setNewDate] = useState('');

  async function load() {
    const d = (await api('/series/' + id)) as {season: {name: string; starts_on: string | null; ends_on: string | null; ranking_standard: string; description: string; championship_tournament_id: string | null}; categories: SeasonCategory[]; tournaments: SeasonTournament[]};
    const r = (await api('/series/' + id + '/ranking')) as {tables: RankingTable[]};
    setSeason(d.season);
    setCats(d.categories || []);
    setTournaments(d.tournaments || []);
    setTables(r.tables || []);
    setActive(cur => cur || d.categories?.[0]?.id || '');
  }
  useEffect(() => {
    void (async () => {
      try { await load(); } catch (e) { setError((e as Error).message); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function run(fn: () => Promise<void>) {
    setBusy(true); setError(''); setNotice('');
    try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  const table = tables.find(t => t.category_id === active) || tables[0];

  return <div className="season-page">
    <button className="live-secondary" onClick={onBack}>← All seasons</button>
    {error && <p className="live-error" role="alert">{error}</p>}
    {notice && <p className="live-notice" role="status">{notice}</p>}
    {season && <>
      <header className="tour-page-hero" style={{marginTop:12}}>
        <div className="tour-page-hero-main">
          <div className="tour-page-chips"><span className="ui-chip green">Season</span><span className="ui-chip">{cats.length} categories</span><span className="ui-chip">{tournaments.length} tournaments</span></div>
          <h1>{season.name}</h1>
          <p className="tour-page-org">{season.ranking_standard || 'Season ranking'}</p>
          <dl className="tour-page-facts">
            <div><dt>Runs</dt><dd>{day(season.starts_on)} – {day(season.ends_on)}</dd></div>
            <div><dt>Championship</dt><dd>{tournaments.find(t => t.id === season.championship_tournament_id)?.name || 'Not marked yet'}</dd></div>
          </dl>
          {season.description && <p className="live-muted">{season.description}</p>}
        </div>
      </header>

      <section className="tour-page-card">
        <div className="tour-page-card-head"><h2>Tournaments in this season</h2><span className="tour-page-counts">Every result here counts toward the ranking</span></div>
        <div className="live-record-grid">
          {tournaments.map(t => <article className="live-record" key={t.id}>
            <div className="live-record-top">
              <span className={statusChip(t.status)}>{t.status}</span>
              {t.id === season.championship_tournament_id && <span className="ui-chip amber">Championship</span>}
              <small>{day(t.starts_on)}</small>
            </div>
            <h3>{t.name}</h3>
            <dl>
              <div><dt>Categories</dt><dd>{t.categories}</dd></div>
              <div><dt>Entries</dt><dd>{t.entries}</dd></div>
              <div><dt>Venue</dt><dd>{t.venue || 'Not set'}</dd></div>
            </dl>
            {canManage && t.id !== season.championship_tournament_id && <div className="live-record-actions">
              <button className="live-secondary" disabled={busy} onClick={() => void run(async () => {
                await api('/series/' + id + '/championship', 'PUT', {tournament_id: t.id});
                await load();
                setNotice(`${t.name} is now the championship.`);
              })}>Mark as championship</button>
            </div>}
          </article>)}
        </div>
        {canManage && <div className="live-record-actions" style={{marginTop:12}}>
          <button className="live-secondary" onClick={() => setAddOpen(o => !o)}>{addOpen ? 'Cancel' : '+ Add a tournament to this season'}</button>
        </div>}
        {addOpen && <form className="tf" onSubmit={e => {
          e.preventDefault();
          void run(async () => {
            await api('/tournaments', 'POST', {
              name: newName.trim(),
              sport: (tournaments[0] ? 'table_tennis' : 'table_tennis'),
              format: 'single_elimination',
              status: 'draft',
              venue: '',
              starts_on: newDate || null,
              ends_on: newDate || null,
              series_id: id,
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
          <div className="live-record-actions"><button className="button primary" disabled={busy}>Add tournament</button></div>
        </form>}
      </section>

      <section className="tour-page-card">
        <div className="tour-page-card-head"><h2>Ranking</h2><span className="tour-page-counts">One table per season category, points from each tournament</span></div>
        {cats.length === 0 && <p className="live-muted">This season has no categories yet.</p>}
        {cats.length > 1 && <div className="home-sport-filters" role="group" aria-label="Ranking category">{cats.map(c => <button key={c.id} type="button" aria-pressed={active === c.id} onClick={() => setActive(c.id)}>{c.label}</button>)}</div>}
        {table && (table.rows.length === 0
          ? <p className="live-muted">No results in {table.category_label} yet. Points appear here as soon as a tournament in the season has a scored draw.</p>
          : <table className="season-table">
              <thead><tr><th>#</th><th>Player</th><th>Events</th><th>Best finish</th><th>Points</th></tr></thead>
              <tbody>{table.rows.map((r, i) => <tr key={r.player_id}>
                <td>{i + 1}</td>
                <td>{r.name}</td>
                <td>{r.events}</td>
                <td>{POSITION_LABEL[r.best] || r.best}</td>
                <td><b>{r.points}</b></td>
              </tr>)}</tbody>
            </table>)}
        {table && table.rows.length > 0 && <p className="live-muted">Points per finish: winner 100, runner-up 60, semi-finalist 40, quarter-finalist 20, played 10. Set on the season itself.</p>}
      </section>
    </>}
  </div>;
}

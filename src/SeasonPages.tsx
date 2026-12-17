import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';
import {AppDateInput} from './AppDateInput';
import {KitSelect} from './KitPickers';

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
const statusChip = (s: string) => 'ui-chip ' + (s === 'published' ? 'green' : s === 'completed' ? 'blue' : s === 'cancelled' ? 'red' : 'amber');
const sportName = (s: string) => (s || '').replaceAll('_', ' ');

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
  return <div>
    <div className="live-metrics">
      <article><small>Seasons</small><strong>{rows.length}</strong><span>Saved seasons in this workspace</span></article>
      <article><small>Tournaments inside seasons</small><strong>{events}</strong><span>Every result feeds the ranking</span></article>
      <article><small>Championships marked</small><strong className="is-text">{marked} of {rows.length}</strong><span>The last event of a season</span></article>
    </div>
    <div className="live-list-heading"><h2>Seasons</h2>{canManage && <button className="button primary" onClick={onCreate}>+ Create a season</button>}</div>
    {error && <div className="live-error" role="alert">{error}</div>}
    {loading && <p className="live-muted">Loading seasons…</p>}
    {!loading && rows.length === 0 && <div className="live-empty"><span>♜</span><h3>No seasons yet</h3><p>Create a tournament and choose Season at the first step, or start one here.</p></div>}
    {rows.length > 0 && <div className="live-record-grid">
      {rows.map(s => <article className="live-record" key={s.id}>
        <div className="live-record-top">
          <span className={'ui-chip ' + (s.championship_tournament_id ? 'green' : 'amber')}>{s.championship_tournament_id ? 'Championship set' : 'No championship yet'}</span>
          <small>{sportName(s.sport)}</small>
        </div>
        <h3>{s.name}</h3>
        <p>{s.ranking_standard || 'Season ranking'}</p>
        <dl>
          <div><dt>Runs</dt><dd>{day(s.starts_on)} – {day(s.ends_on)}</dd></div>
          <div><dt>Tournaments</dt><dd>{s.events}</dd></div>
          <div><dt>Categories</dt><dd>{s.categories}</dd></div>
          <div><dt>Championship</dt><dd>{s.championship_name || 'Not marked'}</dd></div>
        </dl>
        <div className="live-record-actions"><button className="live-secondary" onClick={() => onOpen(s.id)}>Open season ↗</button></div>
      </article>)}
    </div>}
    <div className="live-stage-note"><b>How the season ranking works</b><p>A season holds several tournaments. Each tournament in it awards points for the finishing position in its own draw, and every season category gets one ranking table that adds those points up across the season. The tournament marked as the championship is the last one, and it counts the same way as the others. Points come from the season&apos;s own points table, not from a fixed scale.</p></div>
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
  const championship = tournaments.find(t => t.id === season?.championship_tournament_id) || null;
  const ranked = new Set<string>();
  for (const t of tables) for (const r of t.rows) ranked.add(r.player_id);
  const points = season?.points;
  const pointsLine = points ? POINT_ORDER.map(k => `${POSITION_LABEL[k]} ${points[k]}`).join(' · ') : 'Set on the season';

  if (!season) return <div>
    <button className="live-secondary" onClick={onBack}>← All seasons</button>
    {error ? <div className="live-error" role="alert">{error}</div> : <p className="live-muted">Reading the season…</p>}
  </div>;

  return <div>
    <button className="live-secondary" onClick={onBack}>← All seasons</button>
    <div className="live-list-heading"><h2>{season.name}</h2>{canManage && <button className="button primary" onClick={() => setAddOpen(o => !o)}>{addOpen ? 'Close' : '+ Add a tournament'}</button>}</div>
    <p className="live-muted">{season.ranking_standard || 'Season ranking'} · {day(season.starts_on)} – {day(season.ends_on)}{season.description ? ` · ${season.description}` : ''}</p>
    <div className="tour-ws-cats" role="group" aria-label="Season at a glance" style={{marginBottom:16}}>
      <span className="ui-chip green">Season</span>
      <span className="ui-chip">{cats.length} categories</span>
      <span className="ui-chip">{tournaments.length} tournaments</span>
    </div>
    {error && <div className="live-error" role="alert">{error}</div>}
    {notice && <div className="live-success" role="status">{notice}</div>}
    <div className="live-metrics">
      <article><small>Tournaments</small><strong>{tournaments.length}</strong><span>In this season</span></article>
      <article><small>Ranked players</small><strong>{ranked.size}</strong><span>Across {cats.length} categories</span></article>
      <article><small>Championship</small><strong className="is-text">{championship ? 'Marked' : 'Not marked'}</strong><span>{championship ? championship.name : 'Choose one below'}</span></article>
    </div>

    {canManage && addOpen && <section className="live-form-card live-wide-form">
      <h2>Add a tournament to this season</h2>
      <form className="tf" onSubmit={e => {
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
        <p className="live-muted">It runs all {cats.length} season categories. Draw and results are opened from the tournament itself.</p>
        <div className="live-form-actions"><button className="button primary" disabled={busy}>Add tournament</button><button type="button" className="live-secondary" disabled={busy} onClick={() => setAddOpen(false)}>Cancel</button></div>
      </form>
    </section>}

    <div className="live-list-heading"><h2>Tournaments in this season</h2><span className="live-muted">{tournaments.length} events · every scored draw counts toward the ranking</span></div>
    {tournaments.length === 0
      ? <div className="live-empty"><span>♜</span><h3>No tournaments in this season yet</h3><p>Add the first one with the button above. It runs every season category.</p></div>
      : <div className="live-record-grid">
        {tournaments.map(t => <article className="live-record" key={t.id}>
          <div className="live-record-top">
            <span className={statusChip(t.status)}>{t.status}</span>
            {t.id === season.championship_tournament_id && <span className="ui-chip amber">Championship</span>}
            <small>{sportName(season.sport)}</small>
          </div>
          <h3>{t.name}</h3>
          <p>{t.venue || 'Venue not set'}</p>
          <dl>
            <div><dt>Start date</dt><dd>{day(t.starts_on)}</dd></div>
            <div><dt>Categories</dt><dd>{t.categories}</dd></div>
            <div><dt>Entries</dt><dd>{t.entries}</dd></div>
            <div><dt>Venue</dt><dd>{t.venue || 'Not set'}</dd></div>
          </dl>
          <div className="live-record-actions">
            <button className="live-secondary" onClick={() => { window.location.hash = '#/app/tournaments/' + t.id; }}>Open tournament ↗</button>
          </div>
        </article>)}
      </div>}
    {canManage && tournaments.length > 0 && <div className="live-form-actions">
      <KitSelect label="Championship tournament" value={champSel} options={tournaments.map(t => ({value: t.id, label: t.name}))} onChange={setChampSel}/>
      <button className="live-secondary" disabled={busy || !champSel || champSel === season.championship_tournament_id} onClick={() => void run(async () => {
        await api('/series/' + id + '/championship', 'PUT', {tournament_id: champSel});
        await load();
        setNotice('Championship marked. It is the closing tournament of the season.');
      })}>Mark championship</button>
    </div>}

    <div className="live-list-heading"><h2>Ranking</h2><span className="live-muted">One table per season category · points from every tournament</span></div>
    {cats.length === 0 && <div className="live-empty"><span>♜</span><h3>This season has no categories</h3><p>Categories are chosen when the season is created.</p></div>}
    {cats.length > 1 && <div className="tour-ws-cats" role="group" aria-label="Ranking category">
      {cats.map(c => <button type="button" key={c.id} className={'ui-chip' + (active === c.id ? ' green' : '')} aria-pressed={active === c.id} onClick={() => setActive(c.id)}>{c.label}</button>)}
    </div>}
    {table && (table.rows.length === 0
      ? <div className="live-empty"><span>♜</span><h3>No results in {table.category_label} yet</h3><p>Points appear here as soon as a tournament in the season has a scored draw.</p></div>
      : <section className="grp" aria-label={`${table.category_label} season ranking`}>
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
        </section>)}
    {table && table.rows.length > 0 && <p className="live-muted">W-L counts completed matches in the season&apos;s tournaments. Ties are broken by best finish, then by the number of events played. Points are the season&apos;s own: {pointsLine}.</p>}
    <div className="live-stage-note"><b>How the points add up</b><p>A player&apos;s position in each tournament category comes from that tournament&apos;s own scored draw: winner, runner-up, semi-finalist, quarter-finalist, or played. The season adds the points for each of those finishes across every tournament in it. A tournament with no scored draw awards nothing yet, and nothing is invented for it.</p></div>
  </div>;
}

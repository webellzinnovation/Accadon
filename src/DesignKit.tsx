import {useState} from 'react';
import {KitIcon} from './KitIcon';
import {KitSelect} from './KitPickers';
import {AppDateInput} from './AppDateInput';
import {AppDialog} from './AppDialog';
import {PublicDraw} from './PublicDraw';
import './design-kit.css';

/* The UI kit page, rebuilt from the finished tournament page
   (webellzinnovation.github.io/Accadon/tournament/) and nothing else. Every
   element below is the class the tournament page itself uses, shown with the
   data the tournament page shows, so a page built from this kit cannot drift
   from it. The old 5 December kit page is gone. */

const COLOURS: {name: string; token: string; use: string}[] = [
  {name: 'Paper', token: 'var(--ur-ivory)', use: 'The page. Everything sits on it.'},
  {name: 'Ink', token: 'var(--rm-ink)', use: 'Titles, borders, the thick rule, primary fill.'},
  {name: 'Lime', token: 'var(--ur-lime)', use: 'One highlight per block: active tab, leader row, live status.'},
  {name: 'Orange', token: 'var(--roam-orange)', use: 'The second word of a display title, italic serif. Nothing else.'},
  {name: 'Card', token: 'var(--rm-card)', use: 'Card and table surfaces.'},
  {name: 'Line', token: 'var(--rm-line)', use: 'Hairlines: table rows, card outlines.'},
  {name: 'Soft', token: 'var(--rm-ink-soft)', use: 'Secondary text: meta, labels, notes.'},
];

const STEPS = [
  ['--rk-s1', 'var(--rk-s1)', '4'],
  ['--rk-s2', 'var(--rk-s2)', '8'],
  ['--rk-s3', 'var(--rk-s3)', '12'],
  ['--rk-s4', 'var(--rk-s4)', '16'],
  ['--rk-s5', 'var(--rk-s5)', '24'],
  ['--rk-s6', 'var(--rk-s6)', '32'],
  ['--rk-s7', 'var(--rk-s7)', '40'],
  ['--rk-s8', 'var(--rk-s8)', '48'],
  ['--rk-s9', 'var(--rk-s9)', '64'],
];

const RANK = [
  {rank: 1, name: 'Aarav Menon', wl: '2-0', pts: 100, lead: true},
  {rank: 2, name: 'Riya Nair', wl: '1-1', pts: 60, lead: false},
  {rank: 3, name: 'Ishaan Verma', wl: '0-1', pts: 40, lead: false},
  {rank: 4, name: 'Tara Menon', wl: '0-1', pts: 40, lead: false},
];


const BRACKET = [
  {name:'Semi-finals',cards:[
    {round:1,position:1,status:'completed',score_a:11,score_b:7,sets:null,result_type:'score',scheduled_at:null,court:'Court 1',group_label:null,player_a_name:'Aarav Menon',player_b_name:'Vihaan S.',winner_name:'Aarav Menon'},
    {round:1,position:2,status:'completed',score_a:9,score_b:11,sets:null,result_type:'score',scheduled_at:null,court:'Court 1',group_label:null,player_a_name:'Ishaan Verma',player_b_name:'Riya Nair',winner_name:'Riya Nair'},
  ]},
  {name:'Final',cards:[
    {round:2,position:1,status:'scheduled',score_a:null,score_b:null,sets:null,result_type:'score',scheduled_at:null,court:'Court 1',group_label:null,player_a_name:'Aarav Menon',player_b_name:'Riya Nair',winner_name:null},
  ]},
];

function Block({title,note,children}:{title:string;note?:string;children:React.ReactNode}) {
  return <section className="kit-block">
    <div className="kit-block-head"><h2>{title}</h2>{note && <span className="kit-block-note">{note}</span>}</div>
    {children}
  </section>;
}

export function DesignKit() {
  const [tab,setTab] = useState('details');
  const [cat,setCat] = useState('all');
  const [dialog,setDialog] = useState(false);
  const [name,setName] = useState('');
  const [kind,setKind] = useState('groups');
  const [date,setDate] = useState('');

  return <main className="pub-t pub-t2 kit-page">
    <nav className="pub-crumb" aria-label="Breadcrumb">
      <a className="pub-back" href="./" aria-label="Back"><KitIcon name="arrow"/></a>
      <span><a href="./">Accadon</a><i>/</i><b>UI kit</b></span>
    </nav>
    <header className="pub-hero">
      <div className="pub-hero-main">
        <h1>UI <em>kit</em></h1>
        <div className="pub-hero-summary">
          <p>Every element on this page is the element the tournament page ships. One page, one language: build any screen from what is here.</p>
          <span className="pub-sum-chips"><span className="pub-status live"><i className="pub-dot" aria-hidden="true"/>Current</span></span>
        </div>
        <ul className="pub-facts">
          <li>Paper, ink, lime, orange</li>
          <li>Display, body, mono</li>
          <li>4 to 64 spacing</li>
        </ul>
      </div>
    </header>
    <div className="pub-bar">
      <div className="tour-detail-tabs pub-t-tabs" role="tablist" aria-label="Kit sections">
        {['tokens','type','buttons','data','forms','pages'].map(id => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{id}</button>)}
      </div>
    </div>

    <section className="pub-panel">
      <div className="pub-t-info">

        <Block title="Colour" note="Seven core values shared with the tournament page.">
          <ul className="kit-swatches">
            {COLOURS.map(c => <li key={c.name}>
              <span className="kit-swatch" style={{background: c.token}}/>
              <b>{c.name}</b>
              <code>{c.token}</code>
              <small>{c.use}</small>
            </li>)}
          </ul>
        </Block>

        <Block title="Type" note="Display is condensed caps; the second word of a title is italic serif in orange.">
          <article className="pub-card">
            <h3>Display title, with the second word in orange</h3>
            <h1 className="kit-spec-display">League <em>Cup</em></h1>
            <ul className="pub-t-facts">
              <li><span>Display</span><b>44px / 800 / condensed caps</b></li>
              <li><span>Accent word</span><b>italic serif, orange, same size</b></li>
              <li><span>Section head</span><b>24px / 800 / caps</b></li>
              <li><span>Body</span><b>15px / 1.6</b></li>
              <li><span>Label and meta</span><b>12px mono, letter-spaced, caps</b></li>
            </ul>
            <p className="kit-label">LABEL · 12PX MONO</p>
            <p>Body copy. A subtitle sits under the title, one line, and says what the page is for.</p>
          </article>
        </Block>

        <Block title="Spacing" note="Measured, not described. Every gap on a page is one of these.">
          <article className="pub-card">
            <ul className="kit-steps">
              {STEPS.map(([token,value,px]) => <li key={token}>
                <code>{token}</code>
                <span className="kit-step" style={{width: value}}/>
                <b>{px}px</b>
              </li>)}
            </ul>
          </article>
        </Block>

        <Block title="Buttons" note="Filled for the one main action, outline for everything beside it.">
          <article className="pub-card">
            <div className="kit-row">
              <button className="button primary">Register</button>
              <button className="pub-share">Share</button>
              <button className="grp-mxbtn">Matrix<KitIcon name="grid"/></button>
              <button className="kit-iconbtn" aria-label="Notifications"><KitIcon name="people"/></button>
              <a className="pub-back" href="#kit" aria-label="Back"><KitIcon name="arrow"/></a>
            </div>
            <ul className="pub-t-facts">
              <li><span>Filled</span><b>the one main action on a page</b></li>
              <li><span>Outline</span><b>everything beside it</b></li>
              <li><span>Card action</span><b>bordered, inside a card header strip</b></li>
              <li><span>Icon only</span><b>one icon, labelled for screen readers</b></li>
              <li><span>Round back</span><b>top left, above the title</b></li>
            </ul>
          </article>
        </Block>

        <Block title="Chips and status" note="Lime marks current or leading. Draft uses an outlined chip.">
          <article className="pub-card">
            <div className="kit-row">
              <span className="pub-status live"><i className="pub-dot" aria-hidden="true"/>In progress</span>
              <span className="td-chip td-chip--done"><i/>Done</span>
              <span className="td-chip td-chip--todo">To play</span>
              <span className="td-chip td-chip--todo td-chip--qual">Qualified</span>
              <span className="ui-chip green">Published</span>
              <span className="ui-chip amber">Draft</span>
              <span className="ui-chip">Table tennis</span>
            </div>
          </article>
        </Block>

        <Block title="Tabs" note="A pill row under the thick rule. The active pill is lime, the rest are white with a border.">
          <div className="pub-bar">
            <div className="tour-detail-tabs pub-t-tabs" role="tablist" aria-label="Example tabs">
              <button role="tab" aria-selected={tab === 'details'} onClick={() => setTab('details')}>Details</button>
              <button role="tab" aria-selected={tab === 'under11'} onClick={() => setTab('under11')}>Under 11</button>
              <button role="tab" aria-selected={tab === 'under13'} onClick={() => setTab('under13')}>Under 13</button>
            </div>
          </div>
        </Block>

        <Block title="Cards" note="Rounded outline, an inset header strip, the name left and one bordered action right.">
          <article className="grp">
            <header className="grp-head">
              <h3 className="grp-title">Group A</h3>
              <span className="td-chip td-chip--done"><i/>Done</span>
              <button className="grp-mxbtn" type="button">Matrix<KitIcon name="grid"/></button>
            </header>
            <div className="ds-gs-head"><span>Player</span><span>W-L</span><span>Points</span></div>
            {RANK.map(r => <div className={`ds-gs-row${r.lead ? ' is-lead is-q' : ''}`} key={r.name}>
              <span className="ds-gs-name"><i className="ds-gs-rk">{r.rank}</i><span className="ds-gs-nm">{r.name}</span>{r.lead ? <span className="td-chip td-chip--todo td-chip--qual">Qualified</span> : null}</span>
              <span className="ds-gs-wl">{r.wl}</span>
              <span className="ds-gs-pts">{r.pts}</span>
            </div>)}
          </article>
          <article className="pub-card">
            <h3>About the event</h3>
            <p>Plain card for prose, lists and facts. The header is the h3, the body is whatever the page needs.</p>
            <ul className="pub-t-facts">
              <li><span>Format</span><b>Groups + elimination</b></li>
              <li><span>Dates</span><b>17 Dec 2026</b></li>
              <li><span>Venue</span><b>Hall D</b></li>
            </ul>
          </article>
        </Block>

        <Block title="Tables" note="Player, W-L, Points. Hairline rows, rank number, leader lime. No win percentage.">
          <article className="grp">
            <header className="grp-head"><h3 className="grp-title">Standings</h3><span className="td-chip td-chip--todo">To play</span></header>
            <div className="ds-gs-head"><span>Player</span><span>W-L</span><span>Points</span></div>
            {RANK.map(r => <div className={`ds-gs-row${r.lead ? ' is-lead' : ''}`} key={r.name}>
              <span className="ds-gs-name"><i className="ds-gs-rk">{r.rank}</i><span className="ds-gs-nm">{r.name}</span></span>
              <span className="ds-gs-wl">{r.wl}</span>
              <span className="ds-gs-pts">{r.pts}</span>
            </div>)}
          </article>
        </Block>

        <Block title="Forms" note="No browser defaults. Every field is the kit's own.">
          <article className="pub-card">
            <form className="tf" onSubmit={e => e.preventDefault()}>
              <label>Tournament name<input className="fld" value={name} onChange={e => setName(e.target.value)} placeholder="Winter Cup"/></label>
              <KitSelect label="Format" value={kind} options={[{value:'groups',label:'Groups + elimination'},{value:'rr',label:'Round robin'},{value:'ko',label:'Single elimination'}]} onChange={setKind}/>
              <label>Start date<AppDateInput name="kit_date" value={date} onChange={e => setDate(e.target.value)}/></label>
              <div className="kit-row"><button className="button primary" type="submit">Save</button><button className="button" type="button">Cancel</button></div>
            </form>
          </article>
        </Block>

        <Block title="Popup" note="Centred dialog over a dimmed page, one action pair.">
          <article className="pub-card">
            <p>A dialog is for a decision, not for a page of content.</p>
            <button className="button primary" onClick={() => setDialog(true)}>Open the dialog</button>
          </article>
          {dialog && <AppDialog title="Publish the Winter Smash draw?" onClose={() => setDialog(false)}>
            <p>Players and parents can see fixtures immediately. The draw can still be regenerated until the first result is entered.</p>
            <div className="kit-row"><button className="button primary" onClick={() => setDialog(false)}>Publish</button><button className="button" onClick={() => setDialog(false)}>Cancel</button></div>
          </AppDialog>}
        </Block>

        <Block title="Empty state" note="One mark, one line of what is missing, one way forward.">
          <div className="live-empty"><span className="live-empty-icon"><KitIcon name="crown"/></span><h3>No draw published yet</h3><p>The organizer has published this tournament but has not generated the draw. Check back closer to the start date.</p></div>
        </Block>

        <Block title="Bracket" note="A knockout draw: one column per round, a pair per match, the winner marked, the next match ringed.">
          <div className="pub-draw-shell">
            <div className="pub-draw-head"><b>Single elimination draw</b></div>
            <PublicDraw rounds={BRACKET}/>
          </div>
        </Block>

        <Block title="Wizard step" note="The same fields, one step at a time, with the step counter and one pair of actions.">
          <article className="pub-card">
            <form className="tf" onSubmit={e => e.preventDefault()}>
              <div className="seclabel">Step 2 of 9 · Categories</div>
              <div className="frow"><label className="fl">Tournament name</label><input className="fld" value={name} onChange={e => setName(e.target.value)} placeholder="Winter Cup"/></div>
              <div className="frow2">
                <div className="frow"><label className="fl">Format</label><KitSelect label="" hideLabel value={kind} options={[{value:'groups',label:'Groups + elimination'},{value:'rr',label:'Round robin'}]} onChange={setKind}/></div>
                <div className="frow"><label className="fl">Start date</label><AppDateInput name="kit_wiz_date" value={date} onChange={e => setDate(e.target.value)}/></div>
              </div>
              <p className="stephint">Age and level categories are offered as two families. Pick one family and its chips.</p>
              <div className="kit-row"><button className="button" type="button">Back</button><button className="button primary" type="submit">Continue</button></div>
            </form>
          </article>
        </Block>

        <Block title="Page structures" note="Two shapes cover every screen: a list and a detail.">
          <article className="pub-card">
            <h3>List page</h3>
            <p>Breadcrumb, display title, one line under it, meta row, thick rule, then a grid of cards. Each card carries a name, a status and one action.</p>
            <h3>Detail page</h3>
            <p>Breadcrumb with the page name, display title, subtitle, status chip, meta row with icons, thick rule, pill tabs for the categories, then cards and the table.</p>
            <p className="kit-label">BOTH START THE SAME WAY: BACK CONTROL, TITLE, ONE LINE, META, RULE.</p>
          </article>
        </Block>

      </div>
    </section>
  </main>;
}

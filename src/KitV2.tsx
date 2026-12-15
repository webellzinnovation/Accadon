import {KitIcon} from './KitIcon';

/* The design system page. Everything here is the real system the app is built
   from, not a mock: the same tokens, the same classes, so a change here is a
   change everywhere. Structure and rhythm follow the reference; the palette is
   Accadon's own, with one purple, one deep surface and one page tint. */
const colours:[string,string,string][]=[
 ['Page surface','var(--surface-page)','--surface-page'],
 ['Card','var(--surface-card)','--surface-card'],
 ['Row','var(--surface-row)','--surface-row'],
 ['Line','var(--surface-line)','--surface-line'],
 ['Brand purple','var(--brand-purple)','--brand-purple'],
 ['Deep surface','var(--brand-deep)','--brand-deep'],
 ['Brand tint','var(--brand-tint)','--brand-tint'],
 ['Ink strong','var(--ink-strong)','--ink-strong'],
 ['Ink body','var(--ink-body)','--ink-body'],
 ['Ink muted','var(--ink-muted)','--ink-muted'],
 ['Paid','var(--ok-ink)','--ok-ink'],
 ['Pending','var(--pending-ink)','--pending-ink'],
 ['Unpaid','var(--danger-ink)','--danger-ink']
];
const spacing=['--space-1','--space-2','--space-3','--space-4','--space-5','--space-6'];
const radii=['--radius-control','--radius-chip','--radius-input','--radius-card','--radius-popup'];

function Section({title,note,children}:{title:string;note:string;children:React.ReactNode}){
 return <section className="kv-section"><header><h2>{title}</h2><p>{note}</p></header>{children}</section>;
}

export function KitV2(){
 return <div className="kv">
  <header className="kv-head">
   <div>
    <span className="kv-eyebrow">Accadon design system</span>
    <h1>One system, every page.</h1>
    <p>White cards on a very light page, generous radius, soft shadow, one purple accent, one deep surface for the single emphasis card, small uppercase labels and a lot of white space. Every page in the app is built from what is on this page.</p>
   </div>
   <div className="kv-badge"><span className="kv-swatch" style={{background:'var(--brand-purple)'}}/><div><b>Purple / 01</b><small>Our kit's purple. The reference's is a few points less saturated, so no second purple is introduced.</small></div></div>
  </header>

  <Section title="Colour" note="One accent, one deep surface, quiet supporting tones. Nothing decorative carries meaning on its own.">
   <div className="kv-colours">{colours.map(([label,value,token])=><div key={token}><span style={{background:value}}/><b>{label}</b><code>{token}</code></div>)}</div>
  </Section>

  <Section title="Type" note="Four sizes carry almost everything, plus the small uppercase label that names a block.">
   <div className="kv-type">
    <div><code>Display / 34 / 700</code><span className="kv-display">Welcome in, Draws Test Academy</span></div>
    <div><code>Section / 20 / 700</code><span className="kv-h2">Fees collected</span></div>
    <div><code>Body / 17 / 400</code><span className="kv-body">Thirty players, three packages, two coaches. Numbers use tabular figures so columns line up.</span></div>
    <div><code>Small / 15 / 600</code><span className="kv-small">Aarav Kumar · ESTT-101 · Mens</span></div>
    <div><code>Label / 12 / 700 / caps</code><span className="kv-label">Attendance today</span></div>
   </div>
  </Section>

  <Section title="Spacing and shape" note="Six spacing steps and five radii. Nothing in the app uses a value that is not on this row.">
   <div className="kv-two">
    <div className="kv-spacing">{spacing.map((s,i)=><div key={s}><code>{s}</code><span style={{width:`calc(var(${s}) * 3)`,height:10,background:'var(--brand-purple)',borderRadius:4,display:'block'}}/><b>{[4,8,12,16,24,32][i]}px</b></div>)}</div>
    <div className="kv-radii">{radii.map((r,i)=><div key={r}><span style={{borderRadius:`var(${r})`}}/><code>{[8,10,12,16,20][i]}px</code></div>)}</div>
   </div>
   <div className="kv-shadows"><div style={{boxShadow:'var(--shadow-card)'}}><b>Card</b><small>Every surface in the app</small></div><div style={{boxShadow:'var(--shadow-pop)'}}><b>Floating</b><small>Menus, dialogs, the celebration card</small></div></div>
  </Section>

  <Section title="Labels, chips and meters" note="A state is always a word plus a colour, never colour alone.">
   <div className="kv-row">
    <span className="kv-label">State</span>
    <span className="ap-paid">Paid</span><span className="ap-unpaid">Unpaid</span><span className="ap-neutral">Pending</span>
    <span className="ap-count">30 of 30 shown</span>
    <span className="ad-tag">Weekday Foundation</span>
   </div>
   <div className="kv-row">
    <span className="kv-label">Meter</span>
    <div className="dx-meter" style={{width:180}}><span style={{width:'62%'}}/></div>
    <div className="dx-meter is-striped" style={{width:180}}><span/></div>
    <span className="kv-note">A filled meter measures, a striped one is a placeholder with no data yet.</span>
   </div>
  </Section>

  <Section title="Buttons" note="One primary action per view, secondary beside it, icon buttons where a label would crowd the row.">
   <div className="kv-row">
    <button type="button" className="button primary">+ Add new player</button>
    <button type="button" className="live-secondary">Export</button>
    <button type="button" className="ap-mini">Refresh now</button>
    <button type="button" className="ap-icon-btn" aria-label="Edit specimen" title="Edit"><KitIcon name="edit"/></button>
    <button type="button" className="ap-icon-btn is-ok" aria-label="Resume specimen" title="Resume"><KitIcon name="play"/></button>
    <button type="button" className="ap-icon-btn is-danger" aria-label="Delete specimen" title="Delete"><KitIcon name="trash"/></button>
   </div>
  </Section>

  <Section title="Avatars" note="Initials today, a photo wherever a profile exists. The stack is capped and says how many more there are.">
   <div className="kv-row">
    <span className="kv-label">Single</span>
    <span className="tb-avatar">AK</span>
    <span className="ap-avatar">MN</span>
    <span className="kv-label">Stack</span>
    <div className="kv-stack"><span className="tb-avatar">AK</span><span className="tb-avatar">MI</span><span className="tb-avatar">RD</span><span className="tb-avatar kv-more">+3</span></div>
   </div>
  </Section>

  <Section title="Table and list" note="The list is the detail view: one grid, fixed tracks, a header row, and every fact on one line.">
   <div className="ap-list">
    <div className="ap-list-head" aria-hidden="true"><span>Player</span><span>Category</span><span>Level</span><span>DOB</span><span>Contact</span><span>Package</span><span>Renewal</span><span>Payment</span><span>Actions</span></div>
    <ul>
     {[['Aarav Kumar','ESTT-101','Mens','Advanced','Jan 1, 2007','+91 98765 43000','Weekday Foundation','12 Dec 2026','Paid'],['Meera Iyer','ESTT-102','U15','Intermediate','Mar 27, 2012','+91 98765 43137','Elite Monthly','10 Jan 2027','Unpaid']].map(r=>
      <li key={r[1]} className="ap-list-row">
       <div className="ap-cell ap-cell-player"><span className="ap-avatar">{r[0].split(' ').map(w=>w[0]).join('')}</span><div><b>{r[0]}</b><small>{r[1]}</small></div></div>
       <div className="ap-cell"><small>Category</small><b>{r[2]}</b></div>
       <div className="ap-cell ap-cell-level"><small>Level</small><b>{r[3]}</b></div>
       <div className="ap-cell"><small>DOB</small><b>{r[4]}</b></div>
       <div className="ap-cell ap-cell-contact"><small>Contact</small><b className="ap-nowrap">{r[5]}</b><small className="ap-muted">player@example.test</small></div>
       <div className="ap-cell"><small>Package</small><b className="ap-nowrap">{r[6]}</b><small className="ap-muted">3 of 12 used · 9 left</small></div>
       <div className="ap-cell"><small>Renewal</small><b>{r[7]}</b></div>
       <div className="ap-cell"><small>Payment</small><span className={r[8]==='Paid'?'ap-paid':'ap-unpaid'}>{r[8]}</span></div>
       <div className="ap-cell ap-cell-actions"><button type="button" className="ap-icon-btn" aria-label="Info specimen" title="View info"><KitIcon name="clock"/></button><button type="button" className="ap-icon-btn" aria-label="Edit specimen" title="Edit"><KitIcon name="edit"/></button></div>
      </li>)}
    </ul>
   </div>
  </Section>

  <Section title="Surfaces" note="A card is white, the page is tinted, and exactly one card in a view goes deep for emphasis.">
   <div className="kv-surfaces">
    <article className="dx-card"><header><h2>Card</h2><span className="dx-open"><KitIcon name="arrow"/></span></header><p className="kv-note">White, 16px radius, one hairline, soft shadow.</p></article>
    <article className="dx-navy"><header><h2>Emphasis</h2><b>2/8</b></header><ul><li><span className="dx-navy-dot"><KitIcon name="check"/></span><div><b>One deep card per view</b><small>It carries the thing that needs a decision</small></div></li></ul></article>
   </div>
  </Section>
 </div>;
}

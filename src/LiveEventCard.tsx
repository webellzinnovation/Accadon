import type {ReactNode} from 'react';
import {KitIcon} from './KitIcon';

/** One real tournament match on the home board. Every field comes from the
    public tournament payload: no sample dates, phases or progress invented here. */
export type BoardFixture={sport:string;event:string;academy:string;city:string;stage:string;place:string;names:string[];scores:string[];detail:string;tag:string;initials:string;accent:string;sets?:{a:number;b:number}[];winner?:string;status?:string};

export function LiveEventCard({fixture:f,expanded,onOpen,children,compact=false}:{fixture:BoardFixture;expanded:boolean;onOpen:()=>void;children?:ReactNode;compact?:boolean}){
 const finished=f.status==='completed';
 return <article className={`home-event-card live-event-card tournament-event-card status-event-card ${compact?'compact-status-card':''} ${finished?'is-final':'is-inplay'}`} data-state={finished?'final':'in-play'}>
  <div className="event-card-top">
   <span className="board-sport"><span className="board-sport-icon"><SportIcon sport={f.sport}/></span>{f.stage}</span>
   <span className={`board-status ${finished?'is-final':'is-live'}`}><i className="rk-dot" aria-hidden="true"/>{finished?'FINAL':'LIVE'}</span>
  </div>
  <div className="board-event-heading"><h3>{f.event}</h3></div>
  <div className="tournament-location"><KitIcon name="pin"/><div><b>{f.academy}</b><span>{f.city}</span></div></div>
  <div className="tournament-location"><KitIcon name="calendar"/><div><b>{f.place||'Venue to confirm'}</b><span>{f.detail}</span></div></div>
  <div className="tournament-category-status"><ul>{f.names.map((n,i)=><li key={n}><i className="rk-dot" aria-hidden="true"/><b>{n}</b><span>{f.scores[i]??''}</span></li>)}</ul></div>
  <div className="board-footnote">{f.detail}</div>
  <button className="event-open" aria-expanded={expanded} onClick={onOpen}><span>{expanded?'Close match sheet':'Match sheet'}</span><span className="board-open-icon"><KitIcon name={expanded?'close':'arrow'}/></span></button>
  {children}
 </article>;
}

function SportIcon({sport}:{sport:string}){return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{sport==='Table tennis'?<><ellipse cx="10" cy="9" rx="6" ry="7" transform="rotate(-35 10 9)"/><path d="m12 15 5 6 3-2-5-6"/><circle cx="20" cy="6" r="2"/></>:sport==='Badminton'?<><path d="m5 4 11 1 4 8-7 5-8-14Zm0 0 8 14m3-13-3 13m7-5L5 4"/><path d="m13 18 3 4 5-4-1-5"/></>:sport==='Football'?<><circle cx="12" cy="12" r="9"/><path d="m12 7 5 4-2 6H9l-2-6 5-4Zm0-4v4m9 5-4-1m0 9-2-3m-8 3 2-3m-6-5 4-1"/></>:sport==='Cricket'?<><path d="m5 3 3 2 7 10-5 4L3 8l2-5Zm8 14 5 5m-3-7 6 5"/><circle cx="19" cy="6" r="3"/><path d="m17 4 4 4"/></>:<><rect x="4" y="2" width="12" height="14" rx="5"/><path d="M8 16v6h4v-6"/><circle cx="21" cy="17" r="2"/><path d="M8 6h4m-4 4h4"/></>}</svg>}

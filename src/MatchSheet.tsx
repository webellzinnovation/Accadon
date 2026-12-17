import type {ReactNode} from 'react';
import {sportDefinitions} from './config/sports';

/* One match sheet, opened from wherever a match appears. Built to his reference:
   a small-caps eyebrow (tournament · state), the round as a large heading with the
   match's position in it, one small-caps meta line (date · time · court · format),
   then an inset card with the round and court repeated, the match score as games,
   and two player rows - name with seed in brackets, academy, city and state under
   it, and the game scores in columns that line up down the pair. */
export type SheetMatch={id?:string;round:number;position?:number;group_label?:string|null;
 player_a?:string|null;player_b?:string|null;player_a_name?:string|null;player_b_name?:string|null;
 player_a_academy?:string|null;player_b_academy?:string|null;
 player_a_city?:string|null;player_b_city?:string|null;
 player_a_state?:string|null;player_b_state?:string|null;
 player_a_seed?:number|null;player_b_seed?:number|null;
 score_a?:number|null;score_b?:number|null;sets?:{a:number;b:number}[]|null;
 status?:string;court?:string|null;scheduled_at?:string|null;winner_name?:string|null;result_type?:string|null};

const ROUND_WORD:Record<number,string>={1:'First round',2:'Second round',3:'Third round'};

export function roundName(round:number,lastRound:number){
 if(!lastRound||lastRound<1)return ROUND_WORD[round]||`Round ${round}`;
 const fromEnd=lastRound-round;
 if(fromEnd===0)return 'Final';
 if(fromEnd===1)return 'Semi-final';
 if(fromEnd===2)return 'Quarter-final';
 if(fromEnd===3)return 'Round of 16';
 return ROUND_WORD[round]||`Round ${round}`;
}

export type FormatState='not-played'|'live'|'full-time';

/* How many games are on the board. Two representations hold them: the sets list,
   and - when there is no sets list - a single score pair. A non-zero score pair
   with no sets is one game, never zero, and a record with sets is never also
   counted from its scores. */
export function gamesOnBoard(m:{sets?:{a:number;b:number}[]|null;score_a?:number|null;score_b?:number|null}){
 const sets=m.sets||[];
 if(sets.length)return {a:sets.filter(x=>x.a>x.b).length,b:sets.filter(x=>x.b>x.a).length,played:sets.length};
 const sa=m.score_a??null,sb=m.score_b??null;
 if(sa===null||sb===null)return {a:0,b:0,played:0};
 if(sa>0||sb>0)return {a:sa>sb?1:0,b:sb>sa?1:0,played:1};
 return {a:0,b:0,played:0};
}

/* The public state of a match, from the record and the category's format. Three
   and only three: not played, live, full time. A match with games on the board
   and nobody at the games the format needs is live, whatever its record says. */
export function formatState(m:{sets?:{a:number;b:number}[]|null;score_a?:number|null;score_b?:number|null;status?:string;winner_name?:string|null},bestOf?:number|null):FormatState{
 const g=gamesOnBoard(m);
 const need=bestOf&&bestOf>1?Math.ceil(bestOf/2):0;
 const finished=m.status==='completed'||m.status==='walkover'||!!m.winner_name;
 if(!g.played)return 'not-played';
 if(need&&Math.max(g.a,g.b)>=need)return 'full-time';
 if(!need)return finished?'full-time':'live';
 return 'live';
}

export function bestOfLine(sport:string){
 const def=sportDefinitions.find(d=>d.id===sport);
 if(!def)return '';
 const current=def.profiles.find(p=>p.status==='current')||def.profiles[0];
 const bestOf=current?.settings.bestOf;
 if(typeof bestOf==='number')return `Best of ${bestOf}`;
 /* the current profile leaves the length to the organizer by round, so the sport
    rules carry no number here and the sheet states none. Nothing is defaulted:
    a length the record does not hold is a length the sheet must not claim. */
 return '';
}

const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const clock=(iso:string|null|undefined)=>{
 if(!iso)return '';
 const d=new Date(iso);
 if(Number.isNaN(d.getTime()))return '';
 const hh=String(d.getHours()).padStart(2,'0'),mm=String(d.getMinutes()).padStart(2,'0');
 return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} · ${hh}:${mm}`;
};

/* LIVE / FULL TIME / UPCOMING, from the match's own state */
export function matchState(m:SheetMatch){
 if(m.status==='completed'||m.status==='walkover'||m.winner_name)return 'Full time';
 if(m.status==='live'||m.status==='in_progress')return 'Live';
 return 'Upcoming';
}

const courtLine=(c:string|null|undefined)=>c?(/^\d+$/.test(c)?`Court ${c}`:c):'';

export function MatchSheetHead({match,lastRound,sport,tournament,stageLabel,bestOf}:{match:SheetMatch;lastRound:number;sport:string;tournament?:string|null;stageLabel?:string|null;bestOf?:number|null}){
 const round=roundName(match.round,lastRound);
 const pos=match.position?`${match.position}`:'';
 /* the format comes first when the category carries one, so the line reads as
    the length the match was played to followed by what actually happened */
 const games_=(match.sets&&match.sets.length)?`${match.sets.length} ${match.sets.length===1?'game':'games'} played`:'';
 const length_=bestOf&&bestOf>1?`Best of ${bestOf}`:'';
 const when_=clock(match.scheduled_at),court_=courtLine(match.court),
  fmt_=[length_,games_].filter(Boolean).join(' \u00b7 ')||(match.status==='completed'?'':bestOfLine(sport));
 /* a lone format reads like something failed to load, so the line says plainly
    when the record carries no date or court */
 const meta=[when_||(!court_?'Date and court not set':''),court_,fmt_].filter(Boolean).join(' · ');
 return <div className="msheet-head">
  <p className="msheet-eyebrow">{tournament?<><span className="msheet-eyebrow-t">{tournament}</span><span className="msheet-eyebrow-dot">·</span></>:null}<span className="msheet-eyebrow-s">{formatState(match,bestOf)==='live'?'Live':formatState(match,bestOf)==='full-time'?'Full time':matchState(match)}</span></p>
  <h2 className="msheet-title">{stageLabel?<span className="msheet-stage">{stageLabel.split(" · ").map((part,i)=><span className="msheet-stage-part" key={i}>{part.replace(/-/g,"\u2011")}{i<stageLabel.split(" · ").length-1?" · ":""}</span>)}</span>:<>{round}{pos?<> <em>{pos}</em></>:null}</>}</h2>
  {meta?<p className="msheet-metaline">{meta}</p>:null}
 </div>;
}

export function MatchSheet({match,lastRound,sport,tournament,stageLabel,actions,bestOf}:{match:SheetMatch;lastRound:number;sport:string;tournament?:string|null;stageLabel?:string|null;actions?:ReactNode;bestOf?:number|null}){
 const round=roundName(match.round,lastRound);
 const court=courtLine(match.court);
 const sets=match.sets||[];
 const games=sets.length;
 /* the category's length decides whether a result is complete: a match is won
    only when the winner has the games the format needs, so a record short of
    them is shown as incomplete instead of crowning someone. With no length on
    the record nothing is inferred and the sheet behaves as it always has. */
 const board=gamesOnBoard(match);
 const need=bestOf&&bestOf>1?Math.ceil(bestOf/2):0;
 const played=Math.max(board.a,board.b);
 const state=formatState(match,bestOf);
 const live=state==='live';
 const aWon=state==='full-time'&&!!match.winner_name&&match.winner_name===match.player_a_name;
 const bWon=state==='full-time'&&!!match.winner_name&&match.winner_name===match.player_b_name;
 const where=[match.group_label?`Group ${match.group_label}`:'',court].filter(Boolean).join(' · ');
 const score=match.score_a!=null&&match.score_b!=null?`${match.score_a}-${match.score_b}`:'';
 const line=(name:string|null|undefined,academy:string|null|undefined,city:string|null|undefined,state:string|null|undefined)=>{
  const bits=[academy,city,state].filter(Boolean);
  return bits.length?bits.join(', '):'';
 };
 return <div className="msheet">
  <div className="msheet-card">
   <div className="msheet-card-top"><span className="msheet-where">{[...new Set((stageLabel?[stageLabel,where]:[round,match.position?`${match.position}`:'',where]).filter(Boolean))].join(' · ')}</span>{score?<b className="msheet-gamescore">{score}</b>:null}</div>
   <div className="msheet-rows" style={{['--msheet-cols' as string]:Math.max(1,sets.length)}}>
    <div className={'msheet-row'+(aWon?' is-win':'')}>
     <span className="msheet-tick" aria-hidden={!aWon}>{aWon?'✓':''}</span>
     <span className="msheet-who">
      <b>{match.player_a_name||(match.status==='bye'?'Bye':'To be decided')}{match.player_a_seed!=null?<em className="msheet-seed"> ({match.player_a_seed})</em>:null}</b>
      {line(match.player_a_name,match.player_a_academy,match.player_a_city,match.player_a_state)?<small>{line(match.player_a_name,match.player_a_academy,match.player_a_city,match.player_a_state)}</small>:null}
     </span>
     {sets.map((s,i)=><b key={i} className={'msheet-g'+(s.a>s.b?' g-win':'')}>{s.a}</b>)}
    </div>
    <div className={'msheet-row'+(bWon?' is-win':'')}>
     <span className="msheet-tick" aria-hidden={!bWon}>{bWon?'✓':''}</span>
     <span className="msheet-who">
      <b>{match.player_b_name||(match.status==='bye'?'Bye':'To be decided')}{match.player_b_seed!=null?<em className="msheet-seed"> ({match.player_b_seed})</em>:null}</b>
      {line(match.player_b_name,match.player_b_academy,match.player_b_city,match.player_b_state)?<small>{line(match.player_b_name,match.player_b_academy,match.player_b_city,match.player_b_state)}</small>:null}
     </span>
     {sets.map((s,i)=><b key={i} className={'msheet-g'+(s.b>s.a?' g-win':'')}>{s.b}</b>)}
    </div>
   </div>
   {games===0&&(match.score_a==null||match.score_b==null)?<p className="msheet-nogames">{match.status==='bye'?'A bye: no match is played in this slot.':matchState(match)==='Upcoming'?'No games played yet.':'No game scores recorded.'}</p>:null}
  </div>
  {games>0||match.status==='bye'||match.status==='walkover'||match.status==='completed'?<p className="msheet-status">{live?`Live \u00b7 ${played} of ${need||'?'} games`:match.status==='bye'?'A bye: no match is played in this slot.':match.status==='completed'?(match.winner_name?`${match.winner_name} won${match.result_type&&match.result_type!=='played'?` by ${match.result_type}`:''}.`:'Result recorded.'):'Walkover recorded.'}</p>:null}
  {actions&&<div className="msheet-actions">{actions}</div>}
 </div>;
}

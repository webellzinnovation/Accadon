import type {ReactNode} from 'react';
import {sportDefinitions} from './config/sports';

/* One match sheet, opened from wherever a match appears: the bracket, the match
   list, the schedule and the results. Round and court, best of, both entrants with
   the academy they play for, the set-by-set scores, then whatever the opener is
   allowed to do with it (a manager gets the score and fixture actions here). */
export type SheetMatch={id?:string;round:number;position?:number;group_label?:string|null;player_a?:string|null;player_b?:string|null;player_a_name?:string|null;player_b_name?:string|null;player_a_academy?:string|null;player_b_academy?:string|null;score_a?:number|null;score_b?:number|null;sets?:{a:number;b:number}[]|null;status?:string;court?:string|null;scheduled_at?:string|null;winner_name?:string|null;result_type?:string|null};

const ROUND_WORD:Record<number,string>={1:'First round',2:'Second round',3:'Third round'};

export function roundName(round:number,lastRound:number){
 if(!lastRound||lastRound<1)return ROUND_WORD[round]||`Round ${round}`;
 const fromEnd=lastRound-round;
 if(fromEnd===0)return 'Final';
 if(fromEnd===1)return 'Semi-finals';
 if(fromEnd===2)return 'Quarter-finals';
 if(fromEnd===3)return 'Round of 16';
 return ROUND_WORD[round]||`Round ${round}`;
}

export function bestOfLine(sport:string){
 const def=sportDefinitions.find(d=>d.id===sport);
 if(!def)return '';
 const current=def.profiles.find(p=>p.status==='current')||def.profiles[0];
 const bestOf=current?.settings.bestOf;
 return typeof bestOf==='number'?`Best of ${bestOf}`:'';
}

const when=(iso:string|null|undefined)=>{
 if(!iso)return '';
 const d=new Date(iso);
 if(Number.isNaN(d.getTime()))return '';
 return d.toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
};

export function MatchSheet({match,lastRound,sport,actions}:{match:SheetMatch;lastRound:number;sport:string;actions?:ReactNode}){
 const aWon=!!match.winner_name&&match.winner_name===match.player_a_name;
 const bWon=!!match.winner_name&&match.winner_name===match.player_b_name;
 const round=[roundName(match.round,lastRound),match.group_label?`Group ${match.group_label}`:''].filter(Boolean).join(' · ');
 const meta=[round,match.court?`Court ${match.court}`:'',when(match.scheduled_at),bestOfLine(sport)].filter(Boolean);
 const sets=match.sets||[];
 const side=(name:string|null|undefined,academy:string|null|undefined,score:number|null|undefined,won:boolean)=>(
  <div className={'msheet-side'+(won?' win':'')}>
   <span className="msheet-name"><b>{name||(match.status==='bye'?'Bye':'To be decided')}</b>{academy&&<small>{academy}</small>}</span>
   <b className="msheet-score">{score??'—'}</b>
  </div>
 );
 return <div className="msheet">
  <p className="msheet-meta">{meta.length?meta.join(' · '):'No time or court set yet'}</p>
  <div className="msheet-sides">
   {side(match.player_a_name,match.player_a_academy,match.score_a,aWon)}
   {side(match.player_b_name,match.player_b_academy,match.score_b,bWon)}
  </div>
  {sets.length>0&&<table className="msheet-sets"><caption>Set by set</caption><thead><tr><th scope="col">Set</th>{sets.map((_,i)=><th key={i} scope="col">{i+1}</th>)}</tr></thead><tbody>
   <tr><th scope="row">{match.player_a_name||'A'}</th>{sets.map((s,i)=><td key={i} className={s.a>s.b?'won':undefined}>{s.a}</td>)}</tr>
   <tr><th scope="row">{match.player_b_name||'B'}</th>{sets.map((s,i)=><td key={i} className={s.b>s.a?'won':undefined}>{s.b}</td>)}</tr>
  </tbody></table>}
  <p className="msheet-status">{match.status==='bye'?'A bye: no match is played in this slot.':match.status==='completed'?(match.winner_name?`${match.winner_name} won${match.result_type&&match.result_type!=='played'?` by ${match.result_type}`:''}.`:'Result recorded.'):match.status==='walkover'?'Walkover recorded.':'Not played yet.'}</p>
  {actions&&<div className="msheet-actions">{actions}</div>}
 </div>;
}

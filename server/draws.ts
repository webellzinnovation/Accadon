// Draw generation: pure functions over entry player ids, unit-tested directly.
export type MatchSpec={round:number;position:number;player_a:string|null;player_b:string|null;status:'scheduled'|'bye';winner_id:string|null;group_label?:string|null};
// Round robin via the circle method. Odd player counts get a bye slot each round.
export function roundRobin(players:string[]):MatchSpec[]{
 if(players.length<2)throw new Error('need at least 2 players');
 const list:(string|null)[]=[...players];if(list.length%2)list.push(null);
 const n=list.length,rounds=n-1,half=n/2,out:MatchSpec[]=[];
 const ring=[...list];
 for(let r=0;r<rounds;r++){
  for(let i=0;i<half;i++){
   const a=ring[i],b=ring[n-1-i];
   if(a!==null&&b!==null)out.push({round:r+1,position:i+1,player_a:a,player_b:b,status:'scheduled',winner_id:null});
   else if(a!==null||b!==null)out.push({round:r+1,position:i+1,player_a:a||b,player_b:null,status:'bye',winner_id:a||b});}
  // rotate all but the first element
  ring.splice(1,0,ring.pop()!);}
 return out}
// Single elimination: standard seeded bracket (seed 1 vs seed N), byes to top seeds.
// Later rounds are emitted as empty TBD slots so the full bracket is visible.
export function singleElimination(players:string[]):MatchSpec[]{
 if(players.length<2)throw new Error('need at least 2 players');
 let size=2;while(size<players.length)size*=2;
 const rounds=Math.log2(size),out:MatchSpec[]=[];
 // Standard seed order: position of seed s in a bracket of `size`.
 const order:number[]=[1,2];while(order.length<size){const next:number[]=[];const span=order.length*2+1;for(const s of order){next.push(s,span-s)}order.length=0;order.push(...next)}
 for(let i=0;i<size/2;i++){
  const seedA=order[2*i],seedB=order[2*i+1];
  const a=players[seedA-1]||null,b=players[seedB-1]||null;
  if(a&&b)out.push({round:1,position:i+1,player_a:a,player_b:b,status:'scheduled',winner_id:null});
  else out.push({round:1,position:i+1,player_a:a||b,player_b:null,status:'bye',winner_id:a||b});}
 for(let r=2;r<=rounds;r++)for(let p=1;p<=size/2**r;p++)out.push({round:r,position:p,player_a:null,player_b:null,status:'scheduled',winner_id:null});
 return out}
// Seed positions in a standard bracket of `size` (seed 1 meets the last seed).
export function bracketSeedOrder(size:number):number[]{
 const order:number[]=[1,2];while(order.length<size){const next:number[]=[];const span=order.length*2+1;for(const s of order){next.push(s,span-s)}order.length=0;order.push(...next)}
 return order}
// Groups + elimination: snake-seeded groups play a round robin; the top two of
// each group advance to a knockout bracket emitted as TBD slots after the
// group rounds. Group matches carry a group label; knockout matches null.
export function groupsElimination(players:string[],groupCount=2):MatchSpec[]{
 if(players.length<4)throw new Error('need at least 4 players');
 const groups=Math.max(2,Math.min(groupCount,Math.floor(players.length/2)));
 const buckets:string[][]=Array.from({length:groups},()=>[]);
 players.forEach((p,i)=>{const cycle=Math.floor(i/groups);const g=cycle%2?groups-1-(i%groups):i%groups;buckets[g].push(p)});
 const out:MatchSpec[]=[];
 let groupRounds=0;
 buckets.forEach((bucket,g)=>{
  const label=String.fromCharCode(65+g);
  const specs=roundRobin(bucket);
  groupRounds=Math.max(groupRounds,...specs.map(m=>m.round));
  for(const m of specs)out.push({...m,position:g*64+m.position,group_label:label});});
 // Knockout: group winners seeded 1..G, runners-up G+1..2G, standard bracket.
 const qualifiers=groups*2;
 let size=2;while(size<qualifiers)size*=2;
 const kRounds=Math.log2(size);
 for(let r=1;r<=kRounds;r++)for(let p=1;p<=size/2**r;p++)out.push({round:groupRounds+r,position:p,player_a:null,player_b:null,status:'scheduled',winner_id:null,group_label:null});
 return out}
// Knockout round-1 seed order for a completed group stage: winners first.
export function groupQualifiers(standingsByGroup:Map<string,string[]>):string[]{
 const letters=[...standingsByGroup.keys()].sort();
 const winners=letters.map(l=>standingsByGroup.get(l)![0]);
 const runners=letters.map(l=>standingsByGroup.get(l)![1]);
 return [...winners,...runners]}
export const supportedDrawFormats=['round_robin','single_elimination','groups_elimination'] as const;
// Round robin standings: win 2 pts, draw 1, loss 0; tie broken by point difference.
export type StandingRow={player_id:string;played:number;won:number;drawn:number;lost:number;points:number;score_for:number;score_against:number;points_for:number;points_against:number};
// Win 2 pts, draw 1, loss 0. Ties: game difference, then point difference
// (points come from game-by-game scores when they exist, else the totals).
export function roundRobinStandings(matches:{player_a:string|null;player_b:string|null;score_a:number|null;score_b:number|null;status:string;winner_id:string|null;sets?:{a:number;b:number}[]|null}[]):StandingRow[]{
 const table=new Map<string,StandingRow>();
 const row=(id:string)=>{if(!table.has(id))table.set(id,{player_id:id,played:0,won:0,drawn:0,lost:0,points:0,score_for:0,score_against:0,points_for:0,points_against:0});return table.get(id)!};
 for(const m of matches){
  if(m.status==='bye'){if(m.winner_id)row(m.winner_id);continue}
  if(m.status!=='completed'||m.score_a===null||m.score_b===null){if(m.player_a)row(m.player_a);if(m.player_b)row(m.player_b);continue}
  const a=row(m.player_a!),b=row(m.player_b!);
  a.played++;b.played++;a.score_for+=m.score_a;a.score_against+=m.score_b;b.score_for+=m.score_b;b.score_against+=m.score_a;
  if(m.sets&&m.sets.length){for(const g of m.sets){a.points_for+=g.a;a.points_against+=g.b;b.points_for+=g.b;b.points_against+=g.a}}
  else{a.points_for+=m.score_a;a.points_against+=m.score_b;b.points_for+=m.score_b;b.points_against+=m.score_a}
  if(m.score_a===m.score_b){a.drawn++;b.drawn++;a.points++;b.points++}
  else if(m.score_a>m.score_b){a.won++;a.points+=2;b.lost++}
  else{b.won++;b.points+=2;a.lost++}}
 const rows=[...table.values()];
 // Head to head first: players level on points are separated by the points they took in
 // the matches between themselves, then game difference, then point difference, then the
 // player id so the order never depends on the order the matches arrived in.
 const h2h=new Map<string,number>();
 const tied=new Map<number,string[]>();
 for(const r of rows){const g=tied.get(r.points);if(g)g.push(r.player_id);else tied.set(r.points,[r.player_id])}
 for(const ids of tied.values()){
  if(ids.length<2)continue;
  const inTie=new Set(ids);
  for(const m of matches){
   if(m.status!=='completed'||m.score_a===null||m.score_b===null)continue;
   if(!m.player_a||!m.player_b||!inTie.has(m.player_a)||!inTie.has(m.player_b))continue;
   if(m.score_a===m.score_b){h2h.set(m.player_a,(h2h.get(m.player_a)||0)+1);h2h.set(m.player_b,(h2h.get(m.player_b)||0)+1)}
   else if(m.score_a>m.score_b)h2h.set(m.player_a,(h2h.get(m.player_a)||0)+2);
   else h2h.set(m.player_b,(h2h.get(m.player_b)||0)+2);}
 }
 return rows.sort((x,y)=>y.points-x.points||(h2h.get(y.player_id)||0)-(h2h.get(x.player_id)||0)||(y.score_for-y.score_against)-(x.score_for-x.score_against)||(y.points_for-y.points_against)-(x.points_for-x.points_against)||x.player_id.localeCompare(y.player_id))}

// One-based indices into groupQualifiers (winners, then runners). Unoccupied
// seeds above 2G are byes. Four groups use the published crossover exactly.
export function groupKnockoutSlots(groupCount:number):number[]{
 if(!Number.isInteger(groupCount)||groupCount<2||groupCount>8)throw new Error('Expected 2–8 groups');
 if(groupCount===4)return [1,7,2,8,5,3,6,4];
 const qualifiers=2*groupCount;
 const order=bracketSeedOrder(2**Math.ceil(Math.log2(qualifiers)));
 // Retain the standard bye positions, rotating runner-up assignments only if
 // that is needed to avoid a same-group match in the first round.
 for(let shift=0;shift<groupCount;shift++){
  const slots=order.map(seed=>seed<=groupCount||seed>qualifiers?seed:groupCount+1+(seed-groupCount-1+shift)%groupCount);
  if(slots.every((a,i)=>i%2===1||slots[i+1]>qualifiers||a>qualifiers||(a-1)%groupCount!==(slots[i+1]-1)%groupCount))return slots;
 }
 throw new Error('No cross-group seed order found');
}

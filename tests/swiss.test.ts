import test from 'node:test';import assert from 'node:assert/strict';
import {defaultRounds,swissPairings,swissStandings,swissTopKnockout,swissSeasonPoints,type SwissMatch,type SwissPlayer} from '../src/swiss';
const players=(n:number):SwissPlayer[]=>Array.from({length:n},(_,i)=>({id:`p${i+1}`,name:`Player ${i+1}`,seed:i+1}));
// Deterministic simulation: lower seed number wins 3-1 (33-22 points), except every 7th match is an upset.
function simulate(n:number,rounds:number){
  const ps=players(n);const matches:SwissMatch[]=[];let matchNo=0;
  for(let round=1;round<=rounds;round++){
    for(const pair of swissPairings(ps,matches)){
      if(pair.b===null){matches.push({round,a:pair.a,b:null});continue;}
      matchNo++;
      const seedA=Number(pair.a.slice(1)),seedB=Number(pair.b.slice(1));
      const favourite=seedA<seedB?pair.a:pair.b, underdog=seedA<seedB?pair.b:pair.a;
      const winner=matchNo%7===0?underdog:favourite;
      const aWins=winner===pair.a;
      matches.push({round,a:pair.a,b:pair.b,winner,gamesA:aWins?3:1,gamesB:aWins?1:3,pointsA:aWins?33:22,pointsB:aWins?22:33});
    }
  }
  return {ps,matches};
}
test('default rounds follow log2',()=>{assert.equal(defaultRounds(32),5);assert.equal(defaultRounds(64),6);assert.equal(defaultRounds(50),6);assert.equal(defaultRounds(8),3);});
test('round 1 pairs top seed with middle seed',()=>{
  const pairs=swissPairings(players(8),[]);
  assert.deepEqual(pairs[0],{a:'p1',b:'p5'});assert.equal(pairs.length,4);
});
test('50 players, 6 rounds: valid pairings, no repeats, full ranking',()=>{
  const {ps,matches}=simulate(50,6);
  assert.equal(matches.length,25*6);
  const seen=new Set<string>();
  for(const m of matches){assert.ok(m.b);const key=[m.a,m.b].sort().join('|');assert.ok(!seen.has(key),`repeat pairing ${key}`);seen.add(key);}
  const perRound=new Map<number,Set<string>>();
  for(const m of matches){const s=perRound.get(m.round)??new Set();assert.ok(!s.has(m.a)&&!s.has(m.b!),'player twice in a round');s.add(m.a);s.add(m.b!);perRound.set(m.round,s);}
  for(const s of perRound.values())assert.equal(s.size,50);
  const standings=swissStandings(ps,matches);
  assert.equal(standings.length,50);
  assert.deepEqual(standings.map(s=>s.rank),Array.from({length:50},(_,i)=>i+1));
  for(let i=1;i<standings.length;i++)assert.ok(standings[i-1].wins>=standings[i].wins);
  assert.ok(standings[0].explanation.includes('Buchholz'));
  const ko=swissTopKnockout(standings);
  assert.equal(ko[0].a,standings[0].player.id);assert.equal(ko[0].b,standings[3].player.id);
  const pts=swissSeasonPoints(standings);
  assert.equal(pts.get(standings[0].player.id),100);assert.equal(pts.get(standings[1].player.id),70);
});
test('odd count: bye to lowest-ranked without a bye, worth 1 point',()=>{
  const {ps,matches}=simulate(9,3);
  const byes=matches.filter(m=>m.b===null);
  assert.equal(byes.length,3);
  assert.equal(new Set(byes.map(m=>m.a)).size,3,'bye rotates, nobody gets two byes first');
  const standings=swissStandings(ps,matches);
  assert.equal(standings.reduce((s,x)=>s+x.byes,0),3);
});
test('tie-breaks: Buchholz ranks harder path higher',()=>{
  const ps=players(4);
  const matches:SwissMatch[]=[
    {round:1,a:'p1',b:'p3',winner:'p1',gamesA:3,gamesB:0,pointsA:33,pointsB:15},
    {round:1,a:'p2',b:'p4',winner:'p2',gamesA:3,gamesB:0,pointsA:33,pointsB:15},
    {round:2,a:'p1',b:'p2',winner:'p2',gamesA:1,gamesB:3,pointsA:22,pointsB:33},
    {round:2,a:'p3',b:'p4',winner:'p3',gamesA:3,gamesB:1,pointsA:33,pointsB:22},
  ];
  const s=swissStandings(ps,matches);
  assert.equal(s[0].player.id,'p2'); // 2 wins
  // p1 and p3 both 1 win; p1 opponents p3(1)+p2(2)=3 Buchholz, p3 opponents p1(1)+p4(0)=1
  assert.equal(s[1].player.id,'p1');assert.equal(s[1].buchholz,3);
  assert.equal(s[2].player.id,'p3');assert.equal(s[2].buchholz,1);
});
test('winners play winners in round 2',()=>{
  const ps=players(8);
  const r1=swissPairings(ps,[]);
  const matches:SwissMatch[]=r1.map(p=>({round:1,a:p.a,b:p.b,winner:p.a,gamesA:3,gamesB:0,pointsA:33,pointsB:10}));
  const winners=new Set(matches.map(m=>m.winner));
  for(const p of swissPairings(ps,matches))assert.equal(winners.has(p.a),winners.has(p.b!),'paired across win groups');
});

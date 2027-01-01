// Swiss-system tournament engine for Accadon.
// Pure, deterministic, no I/O: pairing, standings, tie-breaks, season points.
// Rules (owner approved 2027-01-01): fixed rounds, nobody eliminated,
// pair by wins, never repeat an opponent, bye for odd counts,
// tie-break order announced in advance (see TIE_BREAK_ORDER).

export interface SwissPlayer { id: string; name: string; seed: number }
export interface SwissMatch {
  round: number; a: string; b: string | null; // b=null => bye for a
  winner?: string; gamesA?: number; gamesB?: number; pointsA?: number; pointsB?: number;
}
export interface SwissOptions { rounds?: number; byePoints?: number; topKnockout?: boolean }
export const TIE_BREAK_ORDER = ['wins','buchholz','sonnebornBerger','headToHead','gameDifference','pointsDifference','progressive','seed'] as const;

export function defaultRounds(playerCount: number): number {
  return Math.max(1, Math.ceil(Math.log2(Math.max(2, playerCount))));
}

interface Rec {
  player: SwissPlayer; wins: number; losses: number; byes: number;
  opponents: string[]; beaten: string[]; gamesFor: number; gamesAgainst: number;
  pointsFor: number; pointsAgainst: number; progressive: number; cumulative: number;
}

function records(players: SwissPlayer[], matches: SwissMatch[], byePoints: number): Map<string, Rec> {
  const map = new Map<string, Rec>(players.map(p => [p.id, {
    player: p, wins: 0, losses: 0, byes: 0, opponents: [], beaten: [],
    gamesFor: 0, gamesAgainst: 0, pointsFor: 0, pointsAgainst: 0, progressive: 0, cumulative: 0,
  }]));
  const ordered = [...matches].sort((x, y) => x.round - y.round);
  let currentRound = 0;
  for (const m of ordered) {
    if (m.round !== currentRound) { // close previous round for progressive score
      for (const r of map.values()) r.progressive += r.cumulative;
      currentRound = m.round;
    }
    const ra = map.get(m.a); if (!ra) continue;
    if (m.b === null) { ra.byes++; ra.wins += byePoints; ra.cumulative += byePoints; continue; }
    const rb = map.get(m.b); if (!rb) continue;
    ra.opponents.push(m.b); rb.opponents.push(m.a);
    ra.gamesFor += m.gamesA ?? 0; ra.gamesAgainst += m.gamesB ?? 0;
    rb.gamesFor += m.gamesB ?? 0; rb.gamesAgainst += m.gamesA ?? 0;
    ra.pointsFor += m.pointsA ?? 0; ra.pointsAgainst += m.pointsB ?? 0;
    rb.pointsFor += m.pointsB ?? 0; rb.pointsAgainst += m.pointsA ?? 0;
    if (m.winner === m.a) { ra.wins++; ra.cumulative++; ra.beaten.push(m.b); rb.losses++; }
    else if (m.winner === m.b) { rb.wins++; rb.cumulative++; rb.beaten.push(m.a); ra.losses++; }
  }
  for (const r of map.values()) r.progressive += r.cumulative;
  return map;
}

export interface SwissStanding {
  rank: number; player: SwissPlayer; wins: number; losses: number; byes: number;
  buchholz: number; sonnebornBerger: number; gameDifference: number;
  pointsDifference: number; progressive: number; explanation: string;
}

export function swissStandings(players: SwissPlayer[], matches: SwissMatch[], options: SwissOptions = {}): SwissStanding[] {
  const byePoints = options.byePoints ?? 1;
  const recs = records(players, matches, byePoints);
  const winsOf = (id: string) => recs.get(id)?.wins ?? 0;
  const rows = [...recs.values()].map(r => ({
    r,
    buchholz: r.opponents.reduce((s, id) => s + winsOf(id), 0),
    sonnebornBerger: r.beaten.reduce((s, id) => s + winsOf(id), 0),
    gameDifference: r.gamesFor - r.gamesAgainst,
    pointsDifference: r.pointsFor - r.pointsAgainst,
  }));
  const headToHead = (x: typeof rows[number], y: typeof rows[number]) => {
    const m = matches.find(m => (m.a === x.r.player.id && m.b === y.r.player.id) || (m.a === y.r.player.id && m.b === x.r.player.id));
    if (!m?.winner) return 0;
    return m.winner === x.r.player.id ? -1 : 1;
  };
  rows.sort((x, y) =>
    y.r.wins - x.r.wins ||
    y.buchholz - x.buchholz ||
    y.sonnebornBerger - x.sonnebornBerger ||
    headToHead(x, y) ||
    y.gameDifference - x.gameDifference ||
    y.pointsDifference - x.pointsDifference ||
    y.r.progressive - x.r.progressive ||
    x.r.player.seed - y.r.player.seed);
  return rows.map((row, i) => ({
    rank: i + 1, player: row.r.player, wins: row.r.wins, losses: row.r.losses, byes: row.r.byes,
    buchholz: row.buchholz, sonnebornBerger: row.sonnebornBerger,
    gameDifference: row.gameDifference, pointsDifference: row.pointsDifference,
    progressive: row.r.progressive,
    explanation: `Rank ${i + 1}: ${row.r.wins} win(s), Buchholz ${row.buchholz} (opponents' wins), Sonneborn-Berger ${row.sonnebornBerger}, game difference ${row.gameDifference >= 0 ? '+' : ''}${row.gameDifference}, points difference ${row.pointsDifference >= 0 ? '+' : ''}${row.pointsDifference}. Tie-break order: ${TIE_BREAK_ORDER.join(' → ')}.`,
  }));
}

export interface SwissPairing { a: string; b: string | null }

/** Pair the next round. Round 1: seed 1 vs middle seed, etc.
 *  Later rounds: standings order, greedy pairing within/near win groups,
 *  never repeating an opponent (backtracking search for a valid pairing). */
export function swissPairings(players: SwissPlayer[], matches: SwissMatch[], options: SwissOptions = {}): SwissPairing[] {
  const byePoints = options.byePoints ?? 1;
  const recs = records(players, matches, byePoints);
  const played = new Set<string>();
  for (const m of matches) if (m.b) { played.add(`${m.a}|${m.b}`); played.add(`${m.b}|${m.a}`); }
  const round = matches.length ? Math.max(...matches.map(m => m.round)) + 1 : 1;

  let order: SwissPlayer[];
  if (round === 1) {
    const seeded = [...players].sort((x, y) => x.seed - y.seed);
    const half = Math.ceil(seeded.length / 2);
    order = [];
    for (let i = 0; i < half; i++) { order.push(seeded[i]); if (seeded[i + half]) order.push(seeded[i + half]); }
    // order is now [1,mid+1,2,mid+2,...]; pair adjacent below
    const pairings: SwissPairing[] = [];
    for (let i = 0; i < order.length; i += 2) pairings.push({ a: order[i].id, b: order[i + 1]?.id ?? null });
    return pairings;
  }
  order = swissStandings(players, matches, options).map(s => s.player);

  let pool = [...order];
  const pairings: SwissPairing[] = [];
  if (pool.length % 2 === 1) {
    // Bye: lowest-ranked player who has not had a bye (else lowest-ranked overall)
    let byeIdx = -1;
    for (let i = pool.length - 1; i >= 0; i--) if ((recs.get(pool[i].id)?.byes ?? 0) === 0) { byeIdx = i; break; }
    if (byeIdx < 0) byeIdx = pool.length - 1;
    pairings.push({ a: pool[byeIdx].id, b: null });
    pool.splice(byeIdx, 1);
  }
  // Backtracking perfect matching preferring closest standings neighbours.
  const wins = (id: string) => recs.get(id)?.wins ?? 0;
  const solve = (rest: SwissPlayer[]): SwissPairing[] | null => {
    if (!rest.length) return [];
    const first = rest[0];
    const candidates = rest.slice(1)
      .filter(c => !played.has(`${first.id}|${c.id}`))
      .sort((x, y) => Math.abs(wins(x.id) - wins(first.id)) - Math.abs(wins(y.id) - wins(first.id))
        || rest.indexOf(x) - rest.indexOf(y));
    for (const c of candidates) {
      const tail = solve(rest.filter(p => p.id !== first.id && p.id !== c.id));
      if (tail) return [{ a: first.id, b: c.id }, ...tail];
    }
    return null;
  };
  const matched = solve(pool);
  if (matched) return [...pairings, ...matched];
  // Fallback (should not happen in valid events): adjacent pairing.
  for (let i = 0; i < pool.length; i += 2) pairings.push({ a: pool[i].id, b: pool[i + 1]?.id ?? null });
  return pairings;
}

/** Optional Swiss + top-4 knockout seeds: 1v4, 2v3. */
export function swissTopKnockout(standings: SwissStanding[]): SwissPairing[] {
  if (standings.length < 4) return [];
  return [
    { a: standings[0].player.id, b: standings[3].player.id },
    { a: standings[1].player.id, b: standings[2].player.id },
  ];
}

/** Season points from final Swiss ranking, mirroring knockout stage points:
 *  winner/runner-up/semi/quarter/R16/group-exit/played scale. */
export function swissSeasonPoints(standings: SwissStanding[]): Map<string, number> {
  const points = new Map<string, number>();
  for (const s of standings) {
    const p = s.rank === 1 ? 100 : s.rank === 2 ? 70 : s.rank <= 4 ? 45
      : s.rank <= 8 ? 25 : s.rank <= 16 ? 12 : s.wins > 0 ? 5 : 2;
    points.set(s.player.id, p);
  }
  return points;
}

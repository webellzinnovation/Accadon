// Season ranking: turns the draws and results of the tournaments inside a
// season into one ranking table per season category.
//
// Points come from the season's own points table (series_points), set by the
// organizer who creates the season. A player's finishing position in each
// tournament category is read from the draw that is already scored: the final
// winner, the beaten finalist, the semi-final losers and so on for a knockout,
// or the finishing order for a round robin. Nothing here writes anything.
import {roundRobinStandings} from './draws.js';

export type FinishPosition = 'winner' | 'runner_up' | 'semi_finalist' | 'quarter_finalist' | 'participation';

export const FINISH_POSITIONS: FinishPosition[] = ['winner', 'runner_up', 'semi_finalist', 'quarter_finalist', 'participation'];

export const DEFAULT_SEASON_POINTS: Record<FinishPosition, number> = {
  winner: 100,
  runner_up: 60,
  semi_finalist: 40,
  quarter_finalist: 20,
  participation: 10,
};

export const POSITION_LABEL: Record<FinishPosition, string> = {
  winner: 'Winner',
  runner_up: 'Runner-up',
  semi_finalist: 'Semi-finalist',
  quarter_finalist: 'Quarter-finalist',
  participation: 'Played',
};

const POSITION_RANK: Record<FinishPosition, number> = {winner: 1, runner_up: 2, semi_finalist: 3, quarter_finalist: 4, participation: 5};

type ScoredMatch = {
  round: number;
  position: number;
  player_a: string | null;
  player_b: string | null;
  winner_id: string | null;
  status: string;
  score_a: number | null;
  score_b: number | null;
  group_label?: string | null;
};

/** Finishing position per player for one scored draw. */
export function placementsFromMatches(format: string, matches: ScoredMatch[]): Map<string, FinishPosition> {
  const out = new Map<string, FinishPosition>();
  // An event that has not been played yet awards nothing.
  if (!matches.some(m => m.status === 'completed')) return out;
  const touch = (id: string | null) => {
    if (id && !out.has(id)) out.set(id, 'participation');
  };
  for (const m of matches) {
    touch(m.player_a);
    touch(m.player_b);
  }
  const knockout = format === 'round_robin' ? [] : matches.filter(m => !m.group_label);
  if (format === 'round_robin') {
    const order = roundRobinStandings(matches).map(r => r.player_id);
    order.forEach((id, index) => {
      const pos: FinishPosition =
        index === 0 ? 'winner' : index === 1 ? 'runner_up' : index < 4 ? 'semi_finalist' : index < 8 ? 'quarter_finalist' : 'participation';
      out.set(id, pos);
    });
    return out;
  }
  const finalRound = knockout.reduce((max, m) => Math.max(max, m.round), 0);
  for (const m of knockout) {
    if (m.status !== 'completed' || !m.winner_id) continue;
    const loser = m.winner_id === m.player_a ? m.player_b : m.player_a;
    if (m.round === finalRound) {
      out.set(m.winner_id, 'winner');
      if (loser) out.set(loser, 'runner_up');
    } else if (loser) {
      const pos: FinishPosition =
        m.round === finalRound - 1 ? 'semi_finalist' : m.round === finalRound - 2 ? 'quarter_finalist' : 'participation';
      // A player who reached a later stage keeps the better finish.
      const existing = out.get(loser);
      if (!existing || POSITION_RANK[pos] < POSITION_RANK[existing]) out.set(loser, pos);
    }
  }
  return out;
}

export type SeasonRankingInput = {
  categories: {id: string; label: string; family: string; kind: string; level: string | null}[];
  tournaments: {id: string; name: string; starts_on: string | null; status: string}[];
  draws: {
    tournament_id: string;
    series_category_id: string;
    format: string;
    matches: ScoredMatch[];
  }[];
  points: Record<string, number>;
  names: Record<string, string>;
};

export type SeasonRankingRow = {
  player_id: string;
  name: string;
  events: number;
  won: number;
  lost: number;
  points: number;
  best: FinishPosition;
  results: {tournament_id: string; tournament_name: string; position: FinishPosition; points: number}[];
};

export type SeasonRankingTable = {category_id: string; category_label: string; family: string; level: string | null; rows: SeasonRankingRow[]};

export function computeSeasonRanking(input: SeasonRankingInput): SeasonRankingTable[] {
  const points = (pos: FinishPosition) => input.points[pos] ?? DEFAULT_SEASON_POINTS[pos];
  return input.categories.map(cat => {
    const byPlayer = new Map<string, SeasonRankingRow>();
    for (const draw of input.draws.filter(d => d.series_category_id === cat.id)) {
      const tournament = input.tournaments.find(t => t.id === draw.tournament_id);
      if (!tournament) continue;
      // Won-lost is read from the same scored matches the placement comes from:
      // a completed match is one win for the winner and one loss for the loser.
      const tally = new Map<string, {won: number; lost: number}>();
      for (const m of draw.matches) {
        if (m.status !== 'completed' || !m.winner_id) continue;
        const loser = m.winner_id === m.player_a ? m.player_b : m.player_a;
        if (!loser) continue;
        const w = tally.get(m.winner_id) ?? {won: 0, lost: 0};
        w.won += 1;
        tally.set(m.winner_id, w);
        const l = tally.get(loser) ?? {won: 0, lost: 0};
        l.lost += 1;
        tally.set(loser, l);
      }
      for (const [playerId, position] of placementsFromMatches(draw.format, draw.matches)) {
        const row = byPlayer.get(playerId) ?? {
          player_id: playerId,
          name: input.names[playerId] || 'Unknown player',
          events: 0,
          won: 0,
          lost: 0,
          points: 0,
          best: position,
          results: [],
        };
        row.events += 1;
        row.won += tally.get(playerId)?.won ?? 0;
        row.lost += tally.get(playerId)?.lost ?? 0;
        row.points += points(position);
        if (POSITION_RANK[position] < POSITION_RANK[row.best]) row.best = position;
        row.results.push({tournament_id: tournament.id, tournament_name: tournament.name, position, points: points(position)});
        byPlayer.set(playerId, row);
      }
    }
    const rows = [...byPlayer.values()].sort(
      (a, b) => b.points - a.points || POSITION_RANK[a.best] - POSITION_RANK[b.best] || b.events - a.events || a.name.localeCompare(b.name),
    );
    return {category_id: cat.id, category_label: cat.label, family: cat.family, level: cat.level, rows};
  });
}

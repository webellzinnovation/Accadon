// Demo data for the season ranking preview: one season, three tournaments
// (two played with scored draws, one championship still to play), season
// categories from both families, and a points table. DEMO ONLY - scratch
// database, .test accounts.
import {randomUUID} from 'node:crypto';
import {hashPassword} from './live.js';
import type {Queryable} from './seed-demo.js';

type Player = {id: string; profile: string; name: string};

const SEASON_NAME = 'Winter Ranking Series 2026-27';
const PASSWORD = 'PreviewDemo2026!';

const CATEGORIES = [
  {key: 'u13', family: 'age', kind: 'age', level: null, label: 'Under 13', gender: null, min_age: null, max_age: 12},
  {key: 'u15', family: 'age', kind: 'age', level: null, label: 'Under 15', gender: null, min_age: null, max_age: 14},
  {key: 'mens', family: 'age', kind: 'mens', level: null, label: "Men's", gender: 'male', min_age: null, max_age: null},
  {key: 'womens', family: 'age', kind: 'womens', level: null, label: "Women's", gender: 'female', min_age: null, max_age: null},
  {key: 'intermediate', family: 'level', kind: 'level', level: 'intermediate', label: 'Intermediate', gender: null, min_age: null, max_age: null},
  {key: 'advanced', family: 'level', kind: 'level', level: 'advanced', label: 'Advanced', gender: null, min_age: null, max_age: null},
] as const;

const POINTS = [
  {position: 'winner', points: 100},
  {position: 'runner_up', points: 60},
  {position: 'semi_finalist', points: 40},
  {position: 'quarter_finalist', points: 20},
  {position: 'participation', points: 10},
];

// Player pool. `bands` is which season categories each player enters.
const PLAYERS: {name: string; email: string; bands: string[]}[] = [
  {name: 'Aarav Menon', email: 'aarav.menon@preview.test', bands: ['u13', 'intermediate']},
  {name: 'Riya Nair', email: 'riya.nair@preview.test', bands: ['u13', 'intermediate']},
  {name: 'Ishaan Verma', email: 'ishaan.verma@preview.test', bands: ['u13']},
  {name: 'Tara Menon', email: 'tara.menon@preview.test', bands: ['u13']},
  {name: 'Kabir Shah', email: 'kabir.shah@preview.test', bands: ['u15', 'advanced']},
  {name: 'Dev Malhotra', email: 'dev.malhotra@preview.test', bands: ['u15', 'intermediate']},
  {name: 'Om Prakash', email: 'om.prakash@preview.test', bands: ['u15']},
  {name: 'Yash Patel', email: 'yash.patel@preview.test', bands: ['u15']},
  {name: 'Arnav Joshi', email: 'arnav.joshi@preview.test', bands: ['mens', 'advanced']},
  {name: 'Kabir Sen', email: 'kabir.sen@preview.test', bands: ['mens', 'advanced']},
  {name: 'Vihaan Rao', email: 'vihaan.rao@preview.test', bands: ['mens']},
  {name: 'Rohan Das', email: 'rohan.das@preview.test', bands: ['mens']},
  {name: 'Meera Iyer', email: 'meera.iyer@preview.test', bands: ['womens', 'advanced']},
  {name: 'Ananya Bose', email: 'ananya.bose@preview.test', bands: ['womens']},
  {name: 'Sara Khan', email: 'sara.khan@preview.test', bands: ['womens', 'intermediate']},
  {name: 'Nisha Rao', email: 'nisha.rao@preview.test', bands: ['womens']},
];

// The three tournaments of the season. The last one is the championship.
const TOURNAMENTS = [
  {name: 'Winter Open', starts: '2026-10-11', status: 'completed', venue: 'SmashCrafters Hall A', cats: ['u13', 'u15', 'mens', 'advanced']},
  {name: 'Winter Cup', starts: '2026-11-15', status: 'completed', venue: 'SmashCrafters Hall B', cats: ['u15', 'mens', 'womens', 'intermediate', 'advanced']},
  {name: 'Winter Championship', starts: '2026-12-27', status: 'published', venue: 'SmashCrafters Centre Court', cats: ['u13', 'u15', 'mens', 'womens', 'intermediate', 'advanced']},
];

/** A 4-player single-elimination draw with scored games. `order` is the finishing order. */
async function writeDraw(
  q: Queryable,
  opts: {tournamentId: string; categoryId: string; createdBy: string; order: string[]; played: boolean},
) {
  const drawId = randomUUID();
  await q.query("INSERT INTO tournament_draws(id,tournament_id,category_id,format,status,created_by) VALUES($1,$2,$3,'single_elimination','active',$4)", [
    drawId,
    opts.tournamentId,
    opts.categoryId,
    opts.createdBy,
  ]);
  const [first, second, third, fourth] = opts.order;
  const sets = (winnerIsA: boolean) =>
    JSON.stringify(winnerIsA ? [{a: 11, b: 7}, {a: 9, b: 11}, {a: 11, b: 8}] : [{a: 7, b: 11}, {a: 11, b: 9}, {a: 8, b: 11}]);
  const rows = [
    {round: 1, position: 1, a: first, b: fourth, winner: first},
    {round: 1, position: 2, a: second, b: third, winner: second},
    {round: 2, position: 1, a: first, b: second, winner: first},
  ];
  for (const row of rows) {
    const done = opts.played;
    await q.query(
      'INSERT INTO tournament_matches(id,draw_id,round,position,player_a,player_b,score_a,score_b,status,winner_id,played_at,sets,result_type) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)',
      [
        randomUUID(),
        drawId,
        row.round,
        row.position,
        row.a,
        row.b,
        done ? 2 : null,
        done ? 1 : null,
        done ? 'completed' : 'scheduled',
        done ? row.winner : null,
        done ? new Date(`${'2026-01-01'}T10:00:00Z`).toISOString() : null,
        done ? sets(row.winner === row.a) : null,
        'played',
      ],
    );
  }
  return drawId;
}

export async function seedSeasonDemo(q: Queryable, passwords: Record<string, string>): Promise<{summary: string}> {
  const ownerEmail = 'tournaments@smashcrafters.test';
  const owner = (await q.query('SELECT id,academy_id FROM app_users WHERE email=$1', [ownerEmail])).rows[0];
  if (!owner) throw new Error('The demo organizer account is missing; run the role seed first.');
  const ownerId = String(owner.id);
  const academyId = owner.academy_id ? String(owner.academy_id) : null;

  // Re-seed cleanly: drop this season and its tournaments, leave everything else alone.
  const existing = (await q.query('SELECT id FROM tournament_series WHERE name=$1', [SEASON_NAME])).rows[0];
  if (existing) {
    const ids = `SELECT id FROM tournaments WHERE series_id='${existing.id}'`;
    await q.query(`DELETE FROM tournament_entries WHERE tournament_id IN (${ids})`);
    await q.query(`DELETE FROM tournament_categories WHERE tournament_id IN (${ids})`);
    await q.query(`DELETE FROM tournament_draws WHERE tournament_id IN (${ids})`);
    await q.query(`DELETE FROM tournament_prizes WHERE tournament_id IN (${ids})`);
    await q.query('DELETE FROM tournaments WHERE series_id=$1', [existing.id]);
    await q.query('DELETE FROM tournament_series WHERE id=$1', [existing.id]);
  }

  // Players.
  const players: Record<string, Player> = {};
  for (const spec of PLAYERS) {
    const found = (await q.query('SELECT id FROM app_users WHERE email=$1', [spec.email])).rows[0];
    if (found) {
      const profile = (await q.query('SELECT id FROM player_profiles WHERE account_id=$1', [found.id])).rows[0];
      const profileId = profile ? String(profile.id) : randomUUID();
      if (!profile) await q.query('INSERT INTO player_profiles(id,account_id,display_name) VALUES($1,$2,$3)', [profileId, found.id, spec.name]);
      players[spec.name] = {id: String(found.id), profile: profileId, name: spec.name};
      continue;
    }
    const id = randomUUID();
    const profileId = randomUUID();
    const hash = await hashPassword(passwords.PLAYER ?? PASSWORD);
    await q.query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')", [id, spec.email, spec.name, hash]);
    await q.query('INSERT INTO player_profiles(id,account_id,display_name) VALUES($1,$2,$3)', [profileId, id, spec.name]);
    players[spec.name] = {id, profile: profileId, name: spec.name};
  }

  // Season.
  const seasonId = randomUUID();
  await q.query(
    "INSERT INTO tournament_series(id,academy_id,owner_id,name,sport,ranking_standard,points,description,starts_on,ends_on) VALUES($1,$2,$3,$4,'table_tennis',$5,'[]',$6,$7,$8)",
    [
      seasonId,
      academyId,
      ownerId,
      SEASON_NAME,
      'Accadon season ranking points',
      'Three table tennis events across the winter. Every event feeds one ranking per category, and the last event is the championship.',
      '2026-10-01',
      '2026-12-27',
    ],
  );
  const catIds: Record<string, string> = {};
  for (const [sort, cat] of CATEGORIES.entries()) {
    const id = randomUUID();
    catIds[cat.key] = id;
    await q.query(
      'INSERT INTO series_categories(id,series_id,family,kind,level,label,gender,min_age,max_age,sort) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
      [id, seasonId, cat.family, cat.kind, cat.level, cat.label, cat.gender, cat.min_age, cat.max_age, sort],
    );
  }
  for (const row of POINTS) {
    await q.query('INSERT INTO series_points(series_id,position,points) VALUES($1,$2,$3)', [seasonId, row.position, row.points]);
  }

  // Tournaments, categories, entries, draws.
  const tournamentIds: string[] = [];
  for (const [index, spec] of TOURNAMENTS.entries()) {
    const tid = randomUUID();
    tournamentIds.push(tid);
    await q.query(
      "INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,venue,starts_on,ends_on,series_id,entry_scope,description) VALUES($1,$2,$3,$4,'table_tennis','single_elimination',$5,$6,$7,$8,$9,'open',$10)",
      [
        tid,
        academyId,
        ownerId,
        spec.name,
        spec.status,
        spec.venue,
        spec.starts,
        spec.starts,
        seasonId,
        index === 2 ? 'The championship event of the season.' : 'A ranking event in the season.',
      ],
    );
    for (const key of spec.cats) {
      const cat = CATEGORIES.find(c => c.key === key)!;
      const tcatId = randomUUID();
      await q.query(
        'INSERT INTO tournament_categories(id,tournament_id,event_type,kind,label,min_age,max_age,gender,fee_paise,format,level,series_category_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',
        [
          tcatId,
          tid,
          'singles',
          cat.kind === 'level' ? 'open' : cat.kind,
          cat.label,
          cat.min_age,
          cat.max_age,
          cat.gender,
          index === 2 ? 50000 : 40000,
          'single_elimination',
          cat.level,
          catIds[key],
        ],
      );
      const roster = PLAYERS.filter(p => p.bands.includes(key)).map(p => players[p.name]);
      const field = roster.map(p => p.profile);
      // A stable but different finishing order per event and category, so the
      // ranking table shows accumulation rather than one repeated winner.
      const rotated = [...field.slice((index + spec.cats.indexOf(key)) % Math.max(field.length, 1)), ...field.slice(0, (index + spec.cats.indexOf(key)) % Math.max(field.length, 1))];
      for (const player of roster) {
        await q.query("INSERT INTO tournament_entries(id,tournament_id,player_id,profile_id,category_id,status) VALUES($1,$2,$3,$4,$5,'accepted')", [
          randomUUID(),
          tid,
          player.id,
          player.profile,
          tcatId,
        ]);
      }
      await writeDraw(q, {
        tournamentId: tid,
        categoryId: tcatId,
        createdBy: ownerId,
        order: rotated.length >= 4 ? rotated : [...rotated, ...rotated].slice(0, 4),
        played: spec.status === 'completed',
      });
    }
  }

  // The last tournament of the season is the championship.
  await q.query('UPDATE tournament_series SET championship_tournament_id=$2 WHERE id=$1', [seasonId, tournamentIds[tournamentIds.length - 1]]);

  return {
    summary: `${SEASON_NAME}: ${CATEGORIES.length} categories, ${TOURNAMENTS.length} tournaments (championship: ${TOURNAMENTS[2].name}), ${PLAYERS.length} players`,
  };
}

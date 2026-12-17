// Seed five table tennis tournaments for the Accadon demo, with real entries,
// groups + elimination draws and every result played through, inside one season
// so the ranking table has points.
//
// Safe to re-run: it removes only its own season, its own five tournaments and
// the player accounts on the @players.example.test domain, then rebuilds them.
// It never touches any other tournament, academy or account.
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { createPool } from '../server/db.js';
import { hashPassword } from '../server/live.js';
import { groupsElimination, groupQualifiers, groupKnockoutSlots, roundRobinStandings } from '../server/draws.js';

const config = z.object({ DATABASE_URL: z.string().min(1) }).parse(process.env);
const PLAYER_DOMAIN = '@players.example.test';
const SEASON_NAME = 'Accadon Table Tennis Series 2026-27';
const OWNER_EMAIL = 'qa-organiser@example.test';
const GROUPS = 8;

type Q = { query: (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount?: number | null }> };

// Deterministic PRNG so a re-run produces the same draws and scores.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MALE_FIRST = ['Aarav', 'Vihaan', 'Aditya', 'Arjun', 'Rohan', 'Kabir', 'Ishaan', 'Dev', 'Karthik', 'Nikhil', 'Rahul', 'Sanjay', 'Varun', 'Yash', 'Om', 'Aniket', 'Harsh', 'Manav', 'Siddharth', 'Pranav', 'Rishi', 'Tanmay', 'Uday', 'Vivek', 'Aryan', 'Dhruv', 'Gaurav', 'Harish', 'Jatin', 'Kunal', 'Lakshya', 'Mohit', 'Naveen', 'Parth', 'Raghav', 'Sahil', 'Tejas', 'Utkarsh', 'Vikram', 'Yuvraj'];
const FEMALE_FIRST = ['Ananya', 'Diya', 'Isha', 'Meera', 'Riya', 'Sara', 'Tara', 'Nisha', 'Aditi', 'Aisha', 'Bhavna', 'Charu', 'Deepa', 'Esha', 'Gauri', 'Ira', 'Jaya', 'Kavya', 'Lavanya', 'Maya', 'Neha', 'Oviya', 'Pooja', 'Radhika', 'Shreya', 'Sneha', 'Trisha', 'Uma', 'Vidya', 'Zara', 'Amrita', 'Bindu', 'Divya', 'Gita', 'Jyoti', 'Kiran', 'Lata', 'Mira', 'Nandini', 'Rekha'];
const LAST = ['Menon', 'Nair', 'Iyer', 'Rao', 'Sharma', 'Verma', 'Patel', 'Shah', 'Khan', 'Bose', 'Das', 'Joshi', 'Kulkarni', 'Bhat', 'Gowda', 'Reddy', 'Naidu', 'Pillai', 'Shetty', 'Kamath', 'Hegde', 'Prasad', 'Gupta', 'Mehta', 'Chopra', 'Malhotra', 'Kapoor', 'Singh', 'Yadav', 'Acharya', 'Shenoy', 'Prabhu', 'Rangan', 'Subramanian', 'Krishnan', 'Desai'];

type Player = { account: string; profile: string; name: string; gender: 'male' | 'female'; dob: string; junior: boolean; academy: string; club: string; phone: string };

const TOURNAMENTS = [
  { key: 'open', name: 'Open Singles 2026', label: 'Open Singles', event: 'singles', kind: 'open', gender: 'mixed', starts: '2026-12-19', ends: '2026-12-20', venue: 'SmashCrafters Centre Court, Bengaluru', blurb: 'The open table tennis singles draw of the Accadon series.', finalPlayed: true },
  { key: 'womens', name: "Women's Singles 2026", label: "Women's Singles", event: 'singles', kind: 'womens', gender: 'female', starts: '2026-12-20', ends: '2026-12-21', venue: 'SmashCrafters Hall A, Bengaluru', blurb: "The women's singles draw of the Accadon series.", finalPlayed: true },
  { key: 'doubles', name: 'Open Doubles 2026', label: 'Open Doubles', event: 'doubles', kind: 'open', gender: 'mixed', starts: '2026-12-26', ends: '2026-12-27', venue: 'SpinCity Arena, Indiranagar', blurb: 'Sixty-four pairs, groups into a knockout.', finalPlayed: true },
  { key: 'team', name: 'Team Event 2026', label: 'Team Event', event: 'team', kind: 'team', gender: 'mixed', starts: '2026-12-27', ends: '2026-12-28', venue: 'SmashCrafters Centre Court, Bengaluru', blurb: 'Club teams from across the city, groups into a knockout.', finalPlayed: true },
  { key: 'u19', name: 'Under-19 Singles 2026', label: 'Under-19 Singles', event: 'singles', kind: 'age', gender: 'mixed', starts: '2026-12-28', ends: '2026-12-29', venue: 'SpinCity Arena, Indiranagar', blurb: 'The under-19 singles draw. The final is still to be played.', finalPlayed: false },
] as const;

// Champions already on the board, kept through a re-score so the standings and
// season points still tell the same story. Under-19 has no champion yet; its
// finalist is kept as the strongest player instead.
const KEEP_CHAMPION: Record<string, string> = {
  open: 'Aarav Joshi',
  womens: 'Rekha Shah',
  doubles: 'Raghav Rao',
  team: 'Shreya Das',
  u19: 'Vihaan Verma',
};

const TEAM_SUFFIX = ['Smashers', 'Spinners', 'Chargers', 'Racquets', 'Volley', 'Aces', 'Rally', 'Topspin', 'Backhand', 'Forehand', 'Paddlers', 'Netplay', 'Smash', 'Drive', 'Loop', 'Spin'];

// City -> state. Deterministic, and empty where the city is unknown.
function stateForCity(city: string) {
  const c = (city || '').toLowerCase();
  if (c.includes('bengaluru') || c.includes('bangalore')) return 'Karnataka';
  return '';
}

function shortAcademy(name: string) {
  return name.replace(/ Academy$/, '').replace(/ (Cricket|Football|Table Tennis)$/, '').split(' ')[0];
}

// A match as sets. `aWins` decides who takes it; the games are scored so that
// the winner really is ahead, which is what the standings read.
function playSets(r: () => number, aWins: boolean) {
  const straight = r() < 0.62;
  const close = r() < 0.45 ? 2 : 3 + Math.floor(r() * 6);
  const game = (winnerScores: boolean) => {
    const loser = Math.max(2, 11 - close - Math.floor(r() * 3));
    return winnerScores ? { a: 11, b: loser } : { a: loser, b: 11 };
  };
  const sets = [game(aWins)];
  if (!straight) sets.push(game(!aWins));
  sets.push(game(aWins));
  return sets;
}

export async function seedFive(q: Q, password: string) {
  const owner = (await q.query('SELECT id,display_name FROM app_users WHERE email=$1', [OWNER_EMAIL])).rows[0];
  if (!owner) throw new Error(`${OWNER_EMAIL} is missing.`);
  const ownerId = String(owner.id);

  const academies = (await q.query("SELECT id,name,city FROM academies WHERE name NOT LIKE 'QA Test%' ORDER BY created_at")).rows as { id: string; name: string; city: string }[];
  if (academies.length < 3) throw new Error('Not enough academies to place players in.');
  // Who is recorded as having brought a player in: the academy's own admin.
  const adminFor: Record<string, string> = {};
  for (const acad of academies) {
    const admin = (await q.query("SELECT id FROM app_users WHERE academy_id=$1 AND role='academy_admin' ORDER BY created_at LIMIT 1", [acad.id])).rows[0];
    adminFor[acad.id] = admin ? String(admin.id) : ownerId;
  }

  // ---- clean up our own previous run -------------------------------------
  const names = TOURNAMENTS.map(t => t.name);
  // Keep the ids the five already carry, so the links already handed out stay good.
  const priorIds: Record<string, { tid: string; catId: string }> = {};
  for (const spec of TOURNAMENTS) {
    const row = (await q.query('SELECT t.id,(SELECT id FROM tournament_categories c WHERE c.tournament_id=t.id LIMIT 1) AS cat FROM tournaments t WHERE t.name=$1', [spec.name])).rows[0];
    if (row) priorIds[spec.name] = { tid: String(row.id), catId: row.cat ? String(row.cat) : '' };
  }
  const priorSeries = (await q.query('SELECT id FROM tournament_series WHERE name=$1', [SEASON_NAME])).rows[0];
  if (priorSeries) {
    const ids = (await q.query('SELECT id FROM tournaments WHERE series_id=$1 OR name = ANY($2)', [priorSeries.id, names])).rows.map(r => String(r.id));
    for (const tid of ids) {
      await q.query('DELETE FROM tournament_matches WHERE draw_id IN (SELECT id FROM tournament_draws WHERE tournament_id=$1)', [tid]);
      await q.query('DELETE FROM tournament_draws WHERE tournament_id=$1', [tid]);
      await q.query('DELETE FROM tournament_entries WHERE tournament_id=$1', [tid]);
      await q.query('DELETE FROM tournament_categories WHERE tournament_id=$1', [tid]);
      await q.query('DELETE FROM tournament_prizes WHERE tournament_id=$1', [tid]);
      await q.query('DELETE FROM tournament_media WHERE tournament_id=$1', [tid]);
      await q.query('DELETE FROM tournament_staff WHERE tournament_id=$1', [tid]);
      await q.query('DELETE FROM tournaments WHERE id=$1', [tid]);
    }
    await q.query('DELETE FROM series_points WHERE series_id=$1', [priorSeries.id]);
    await q.query('DELETE FROM series_categories WHERE series_id=$1', [priorSeries.id]);
    await q.query('DELETE FROM tournament_series WHERE id=$1', [priorSeries.id]);
  }

  // ---- players -----------------------------------------------------------
  // Clear our own previous players, so a re-run does not stack duplicate people.
  const ours = `SELECT id FROM app_users WHERE email LIKE '%${PLAYER_DOMAIN}'`;
  const ourProfiles = `SELECT id FROM player_profiles WHERE account_id IN (${ours})`;
  await q.query(`DELETE FROM notification_email_outbox WHERE notification_id IN (SELECT id FROM notifications WHERE account_id IN (${ours}))`);
  await q.query(`DELETE FROM notifications WHERE account_id IN (${ours})`);
  await q.query(`DELETE FROM app_sessions WHERE user_id IN (${ours})`);
  await q.query(`DELETE FROM guardian_profile_links WHERE child_profile_id IN (${ourProfiles})`);
  await q.query(`DELETE FROM player_packages WHERE membership_id IN (SELECT id FROM academy_memberships WHERE profile_id IN (${ourProfiles}))`);
  await q.query("DELETE FROM academy_memberships WHERE profile_id IN (SELECT id FROM player_profiles WHERE account_id IN (SELECT id FROM app_users WHERE email LIKE $1))", [`%${PLAYER_DOMAIN}`]);
  await q.query("DELETE FROM player_profiles WHERE account_id IN (SELECT id FROM app_users WHERE email LIKE $1)", [`%${PLAYER_DOMAIN}`]);
  await q.query('DELETE FROM app_users WHERE email LIKE $1', [`%${PLAYER_DOMAIN}`]);
  const hash = await hashPassword(password);
  const players: Player[] = [];
  const used = new Set<string>();
  const rand = rng(20261217);
  const makeName = (pool: string[]) => {
    for (let i = 0; i < 400; i++) {
      const n = `${pool[Math.floor(rand() * pool.length)]} ${LAST[Math.floor(rand() * LAST.length)]}`;
      if (!used.has(n)) { used.add(n); return n; }
    }
    throw new Error('ran out of names');
  };
  const roster: { gender: 'male' | 'female'; junior: boolean }[] = [];
  // 120 male and 120 female; the first 96 of each are juniors (under 19 on 2026-12-17).
  for (const gender of ['male', 'female'] as const) for (let i = 0; i < 120; i++) roster.push({ gender, junior: i < 96 });

  for (const [index, spec] of roster.entries()) {
    const name = makeName(spec.gender === 'male' ? MALE_FIRST : FEMALE_FIRST);
    const academy = academies[index % academies.length];
    const dob = spec.junior
      ? `${2008 + Math.floor(rand() * 5)}-${String(1 + Math.floor(rand() * 12)).padStart(2, '0')}-${String(1 + Math.floor(rand() * 28)).padStart(2, '0')}`
      : `${1988 + Math.floor(rand() * 19)}-${String(1 + Math.floor(rand() * 12)).padStart(2, '0')}-${String(1 + Math.floor(rand() * 28)).padStart(2, '0')}`;
    const email = `${name.toLowerCase().replace(/[^a-z]+/g, '.')}.${index}${PLAYER_DOMAIN}`;
    const accountId = randomUUID();
    const profileId = randomUUID();
    const phone = `+9198${String(10000000 + Math.floor(rand() * 89999999))}`;
    await q.query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id,active) VALUES($1,$2,$3,$4,'player',NULL,true)", [accountId, email, name, hash]);
    await q.query('INSERT INTO player_profiles(id,account_id,display_name,date_of_birth,phone,email,gender,state) VALUES($1,$2,$3,$4,$5,$6,$7,$8)', [profileId, accountId, name, dob, phone, email, spec.gender, stateForCity(academy.city)]);
    await q.query("INSERT INTO academy_memberships(id,academy_id,profile_id,sport,status,invited_by,accepted_at,created_at) VALUES($1,$2,$3,'table_tennis','active',$4,now(),now())", [randomUUID(), academy.id, profileId, adminFor[academy.id]]);
    players.push({ account: accountId, profile: profileId, name, gender: spec.gender, dob, junior: spec.junior, academy: academy.name, club: academy.name, phone });
  }

  const males = players.filter(p => p.gender === 'male');
  const females = players.filter(p => p.gender === 'female');
  const juniors = players.filter(p => p.junior);

  // ---- season ------------------------------------------------------------
  const seasonId = randomUUID();
  await q.query(
    "INSERT INTO tournament_series(id,academy_id,owner_id,name,sport,ranking_standard,points,description,starts_on,ends_on) VALUES($1,NULL,$2,$3,'table_tennis',$4,'[]',$5,'2026-12-01','2026-12-31')",
    [seasonId, ownerId, SEASON_NAME, 'Accadon season ranking points', 'Five table tennis events across December. Every event feeds one ranking per category.'],
  );
  const seriesCat: Record<string, string> = {};
  for (const [sort, t] of TOURNAMENTS.entries()) {
    const id = randomUUID();
    seriesCat[t.key] = id;
    await q.query(
      'INSERT INTO series_categories(id,series_id,family,kind,level,label,gender,min_age,max_age,sort) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
      [id, seasonId, 'age', t.kind === 'team' ? 'open' : t.kind, null, t.label, t.gender === 'mixed' ? null : t.gender, null, t.kind === 'age' ? 18 : null, sort],
    );
  }
  for (const [position, points] of [['winner', 100], ['runner_up', 60], ['semi_finalist', 40], ['quarter_finalist', 20], ['participation', 10]] as [string, number][]) {
    await q.query('INSERT INTO series_points(series_id,position,points) VALUES($1,$2,$3)', [seasonId, position, points]);
  }

  // ---- tournaments -------------------------------------------------------
  const summary: { name: string; id: string; entries: number; matches: number; played: number; groups: number; url: string }[] = [];

  for (const [tIndex, spec] of TOURNAMENTS.entries()) {
    const prior = priorIds[spec.name];
    const tid = prior ? prior.tid : randomUUID();
    const catId = prior && prior.catId ? prior.catId : randomUUID();
    await q.query(
      "INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,venue,starts_on,ends_on,series_id,entry_scope,description,registration_opens,registration_closes) VALUES($1,NULL,$2,$3,'table_tennis','groups_elimination','published',$4,$5,$6,$7,'open',$8,'2026-11-20','2026-12-15')",
      [tid, ownerId, spec.name, spec.venue, spec.starts, spec.ends, seasonId, spec.blurb],
    );
    await q.query(
      'INSERT INTO tournament_categories(id,tournament_id,event_type,kind,label,fee_paise,format,gender,min_age,max_age,series_category_id) VALUES($1,$2,$3,$4,$5,0,$6,$7,$8,$9,$10)',
      [catId, tid, spec.event, spec.kind, spec.label, 'groups_elimination', spec.gender === 'mixed' ? 'mixed' : spec.gender, spec.kind === 'age' ? null : null, spec.kind === 'age' ? 18 : null, seriesCat[spec.key]],
    );

    // Who enters.
    const pick = (pool: Player[], n: number, offset: number) => {
      const out: Player[] = [];
      for (let i = 0; i < n; i++) out.push(pool[(offset + i * 3) % pool.length]);
      return out;
    };
    let field: Player[];
    if (spec.key === 'open') field = [...pick(males, 40, 0), ...pick(females, 24, 5)];
    else if (spec.key === 'womens') field = pick(females, 64, 11);
    else if (spec.key === 'doubles') field = [...pick(males, 32, 2), ...pick(females, 32, 7)];
    else if (spec.key === 'team') field = [...pick(males, 32, 4), ...pick(females, 32, 9)];
    else field = pick(juniors, 64, 1);
    // de-duplicate while keeping the field at 64
    const seen = new Set<string>();
    field = field.filter(p => (seen.has(p.profile) ? false : (seen.add(p.profile), true)));
    for (let i = 0; field.length < 64; i++) {
      const p = players[(tIndex * 37 + i * 5) % players.length];
      if (!seen.has(p.profile)) { seen.add(p.profile); field.push(p); }
    }

    const r = rng(9000 + tIndex * 137);
    const teamUsed = new Set<string>();
    for (const [i, p] of field.entries()) {
      let partnerName: string | null = null;
      let teamName: string | null = null;
      if (spec.event === 'doubles') {
        const pool = p.gender === 'male' ? males : females;
        partnerName = pool[(i * 7 + 3) % pool.length].name;
      }
      if (spec.event === 'team') {
        const base = `${shortAcademy(p.academy)} ${TEAM_SUFFIX[i % TEAM_SUFFIX.length]}`;
        teamName = teamUsed.has(base) ? `${base} ${String.fromCharCode(65 + Math.floor(i / TEAM_SUFFIX.length))}` : base;
        teamUsed.add(teamName);
      }
      await q.query(
        "INSERT INTO tournament_entries(id,tournament_id,player_id,profile_id,category_id,status,partner_name,team_name,date_of_birth,contact_phone,club_name,entry_source,created_at) VALUES($1,$2,$3,$4,$5,'accepted',$6,$7,$8,$9,$10,'organizer',now() - ($11 || ' hours')::interval)",
        [randomUUID(), tid, p.account, p.profile, catId, partnerName, teamName, p.dob, p.phone, p.club, String(96 - i)],
      );
    }

    // ---- the draw --------------------------------------------------------
    const ids = field.map(p => p.profile);
    const specs = groupsElimination(ids, GROUPS);
    const byProfile = new Map(field.map(p => [p.profile, p]));

    const rows: { round: number; position: number; a: string | null; b: string | null; group: string | null; status: string; winner: string | null; scoreA: number | null; scoreB: number | null; sets: { a: number; b: number }[] | null }[] = [];
    // Each entrant carries a rating, so a group table reads like a real one:
    // the strongest player is not losing to the weakest.
    const rating = new Map<string, number>();
    const keep = KEEP_CHAMPION[spec.key];
    for (const p of field) {
      let r0 = 1500 + (r() - 0.5) * 320;
      if (keep && p.name === keep) r0 = 2100;
      rating.set(p.profile, r0);
    }
    const play = (a: string, b: string) => {
      const pA = 1 / (1 + Math.pow(10, ((rating.get(b) ?? 1500) - (rating.get(a) ?? 1500)) / 400));
      const aWins = r() < pA;
      const sets = playSets(r, aWins);
      const scoreA = sets.filter(g => g.a > g.b).length;
      const scoreB = sets.filter(g => g.b > g.a).length;
      return { winner: aWins ? a : b, scoreA, scoreB, sets };
    };

    for (const m of specs) {
      const row = { round: m.round, position: m.position, a: m.player_a, b: m.player_b, group: m.group_label ?? null, status: m.status, winner: m.winner_id, scoreA: null as number | null, scoreB: null as number | null, sets: null as { a: number; b: number }[] | null };
      if (m.status === 'scheduled' && m.player_a && m.player_b) {
        const res = play(m.player_a, m.player_b);
        row.status = 'completed'; row.winner = res.winner; row.scoreA = res.scoreA; row.scoreB = res.scoreB; row.sets = res.sets;
      }
      rows.push(row);
    }

    // group tables -> knockout seeding, exactly as the server does it
    const groupMatches = rows.filter(x => x.group);
    const byGroup = new Map<string, string[]>();
    for (const gl of [...new Set(groupMatches.map(m => m.group!))].sort()) {
      const table = roundRobinStandings(groupMatches.filter(m => m.group === gl).map(m => ({ player_a: m.a, player_b: m.b, score_a: m.scoreA, score_b: m.scoreB, status: m.status, winner_id: m.winner, sets: m.sets })));
      byGroup.set(gl, table.map(t => t.player_id));
    }
    const qualifiers = groupQualifiers(byGroup);
    const kRound = Math.min(...rows.filter(x => !x.group).map(x => x.round));
    const order = groupKnockoutSlots(qualifiers.length / 2);
    const ko = rows.filter(x => !x.group && x.round === kRound).sort((x, y) => x.position - y.position);
    for (const km of ko) {
      const pa = qualifiers[order[(km.position - 1) * 2] - 1] || null;
      const pb = qualifiers[order[(km.position - 1) * 2 + 1] - 1] || null;
      km.a = pa; km.b = pb;
      if (pa && pb) { km.status = 'scheduled'; }
      else if (pa || pb) { km.status = 'bye'; km.winner = pa || pb; }
    }

    // play the knockout round by round
    const rounds = [...new Set(rows.filter(x => !x.group).map(x => x.round))].sort((x, y) => x - y);
    const lastRound = rounds[rounds.length - 1];
    for (const round of rounds) {
      const inRound = rows.filter(x => !x.group && x.round === round).sort((x, y) => x.position - y.position);
      for (const m of inRound) {
        if (m.status !== 'scheduled' || !m.a || !m.b) continue;
        if (!spec.finalPlayed && round === lastRound) continue; // leave the final open
        const res = play(m.a, m.b);
        m.status = 'completed'; m.winner = res.winner; m.scoreA = res.scoreA; m.scoreB = res.scoreB; m.sets = res.sets;
      }
      // advance winners
      for (const m of inRound) {
        if (!m.winner || m.status === 'bye') continue;
        const nxt = rows.find(x => !x.group && x.round === round + 1 && x.position === Math.ceil(m.position / 2));
        if (nxt) { if (m.position % 2) nxt.a = m.winner; else nxt.b = m.winner; }
      }
    }

    // ---- write the draw --------------------------------------------------
    const drawId = randomUUID();
    await q.query("INSERT INTO tournament_draws(id,tournament_id,format,status,created_by,group_count,category_id) VALUES($1,$2,'groups_elimination','active',$3,$4,$5)", [drawId, tid, ownerId, GROUPS, catId]);
    const now = Date.now();
    const chunks: string[] = [];
    const params: unknown[] = [];
    rows.forEach((m, i) => {
      params.push(randomUUID(), drawId, m.round, m.position, m.a, m.b, m.scoreA, m.scoreB, m.status, m.winner, m.sets ? JSON.stringify(m.sets) : null, m.group, m.status === 'completed' ? new Date(now - (rows.length - i) * 60000).toISOString() : null, 'played');
      const base = i * 14;
      chunks.push(`($${base + 1},$${base + 2},$${base + 3},$${base + 4},$${base + 5},$${base + 6},$${base + 7},$${base + 8},$${base + 9},$${base + 10},$${base + 11}::jsonb,$${base + 12},$${base + 13},$${base + 14})`);
    });
    await q.query(
      `INSERT INTO tournament_matches(id,draw_id,round,position,player_a,player_b,score_a,score_b,status,winner_id,sets,group_label,played_at,result_type) VALUES ${chunks.join(',')}`,
      params,
    );

    const played = rows.filter(x => x.status === 'completed').length;
    const allPlayed = rows.every(x => x.status !== 'scheduled');
    if (allPlayed) await q.query("UPDATE tournaments SET status='completed' WHERE id=$1", [tid]);

    summary.push({ name: spec.name, id: tid, entries: field.length, matches: rows.length, played, groups: GROUPS, url: `https://accadon.onrender.com/#/t/${tid}` });
  }

  return { seasonId, summary };
}

const pool = createPool(config.DATABASE_URL);
try {
  const password = process.env.SEED_FIVE_PASSWORD || randomUUID() + 'Aa1!';
  const result = await seedFive(pool, password);
  console.log(`Season ${SEASON_NAME}: ${result.summary.length} tournaments`);
  for (const t of result.summary) console.log(`  ${t.name} | entries ${t.entries} | matches ${t.matches} | played ${t.played} | groups ${t.groups} | ${t.url}`);
} finally {
  await pool.end();
}

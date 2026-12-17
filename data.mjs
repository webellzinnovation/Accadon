const ids = {
  'Open Singles 2026': '9438db62-2abd-4f08-abc4-fabaed3537b8',
  'Under-19 Singles 2026': '37733773-963d-4f52-99dc-29bcb0cea005',
  'Team Event 2026': '0991b00c-7266-4181-9b6b-1f416bf2af77',
  'Open Doubles 2026': '929765ed-9cd8-49e0-84c8-9251227d9338',
  "Women's Singles 2026": '96f975e9-f0bf-4121-874e-428876d3e164',
};
for (const [name, id] of Object.entries(ids)) {
  const d = await fetch('https://accadon.onrender.com/api/live/public/tournaments/' + id).then(r => r.json());
  const ms = (d.category_draws || []).flatMap(c => c.matches || []);
  const withCourt = ms.filter(m => (m.court || '').trim());
  const withDate = ms.filter(m => m.scheduled_at);
  const maxRound = ms.length ? Math.max(...ms.map(m => m.round)) : 0;
  const finals = ms.filter(m => !m.group_label && m.round === maxRound).slice(0, 3);
  console.log('==', name, '| matches', ms.length, '| court', withCourt.length, '| date', withDate.length, '| maxRound', maxRound);
  for (const f of finals) console.log('   final:', JSON.stringify({a: f.player_a_name, b: f.player_b_name, sa: f.score_a, sb: f.score_b, sets: (f.sets || []).length, court: f.court, at: f.scheduled_at, winner: f.winner_name, status: f.status}));
  if (withCourt[0]) console.log('   sample with court:', JSON.stringify({a: withCourt[0].player_a_name, b: withCourt[0].player_b_name, court: withCourt[0].court, at: withCourt[0].scheduled_at, sa: withCourt[0].score_a, sb: withCourt[0].score_b, sets: (withCourt[0].sets || []).length}));
  if (withDate[0]) console.log('   sample with date:', JSON.stringify({a: withDate[0].player_a_name, court: withDate[0].court, at: withDate[0].scheduled_at}));
}

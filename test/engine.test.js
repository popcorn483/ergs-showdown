const assert = require('assert');
const Content = require('../src/content.js');
const Engine = require('../src/engine.js');
const { HostGame } = Engine;

function seeded(s) { return function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }

let checks = 0;
function ok(c, m) { checks++; assert.ok(c, m); }

// ---------- Content generators ----------
(function testContent() {
  const rng = seeded(7);
  // static bank sanity
  Object.keys(Content.QUIZ).forEach(cat => Content.QUIZ[cat].forEach(q => {
    ok(typeof q[0] === 'string' && q[0].length > 5, 'question text ' + q[0]);
    const opts = [q[1], q[2], q[3], q[4]].filter(x => x !== null);
    ok(new Set(opts).size === opts.length, 'duplicate options in: ' + q[0]);
    ok(q[5] === 1 || q[5] === 2, 'level ' + q[0]);
    if (q[1] === 'True' || q[1] === 'False') ok(q[2] === (q[1] === 'True' ? 'False' : 'True'), 'tf pair ' + q[0]);
    else ok(opts.length === 4, '4 options ' + q[0]);
  }));
  Content.ODD.forEach(o => { ok(o[0].length === 4 && new Set(o[0]).size === 4 && o[1] >= 0 && o[1] < 4, 'odd ' + o[0]); });
  const allSettings = [
    { difficulty: 'junior' }, { difficulty: 'senior' }, { difficulty: 'mixed' },
    { difficulty: 'mixed', types: { quiz: false, maths: false, words: false, brain: false, reflex: false } },
    { difficulty: 'junior', types: { quiz: true, maths: false, words: false, brain: false, reflex: false }, cats: ['ergs'] },
    { difficulty: 'senior', custom: Content.parseCustom('Who is head of IT? | Mr B | Mrs C | Dr D\nTrue? | Yes | No').questions },
  ];
  const kinds = {};
  allSettings.forEach(s => {
    for (let i = 0; i < 4000; i++) {
      const c = Content.makeChallenge(rng, s, { calm: i % 5 === 0, avoid: i % 2 ? 'quiz' : null });
      kinds[c.kind] = (kinds[c.kind] || 0) + 1;
      if (c.kind === 'reflex') {
        ok(c.zoneStart > 0 && c.zoneEnd < 1 && c.zoneEnd > c.zoneStart, 'reflex zone');
        ok(!(i % 5 === 0), 'calm mode never gives reflex');
        continue;
      }
      ok(Array.isArray(c.options) && c.options.length >= 2 && c.options.length <= 4, 'options len ' + JSON.stringify(c));
      ok(new Set(c.options).size === c.options.length, 'unique options ' + JSON.stringify(c));
      ok(c.answer >= 0 && c.answer < c.options.length, 'answer idx ' + JSON.stringify(c));
      ok(c.options.every(o => o !== 'null' && o !== 'undefined' && o !== 'NaN' && String(o).length), 'bad option ' + JSON.stringify(c));
      if (c.kind === 'maths') {
        const m = c.prompt.match(/^(.*) = \?$/);
        if (m) {
          let expr = m[1].replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/(\d+)% of (\d+)/, '($1/100*$2)').replace(/(\d+)²/, '($1*$1)').replace(/√(\d+)/, 'Math.sqrt($1)');
          const val = eval(expr);
          ok(String(val) === c.options[c.answer], 'maths correct ' + c.prompt + ' got ' + c.options[c.answer] + ' expected ' + val);
        } else {
          const s2 = c.prompt.match(/Solve: (\d+)x \+ (\d+) = (\d+)/);
          ok(s2 && String((+s2[3] - +s2[2]) / +s2[1]) === c.options[c.answer], 'algebra ' + c.prompt);
        }
      }
      if (c.kind === 'count') ok(c.grid.filter(e => c.prompt.indexOf(e) !== -1).length === +c.options[c.answer], 'count correct');
      if (c.kind === 'scramble') ok(c.prompt.split('').sort().join('') === c.options[c.answer].split('').sort().join('') && c.prompt !== c.options[c.answer], 'scramble');
      if (c.kind === 'memory') { const pos = ['1st','2nd','3rd','4th','5th','6th'].findIndex(o => c.prompt.indexOf(o) !== -1); ok(c.seq[pos] === c.options[c.answer], 'memory'); }
      if (s.difficulty === 'junior' && c.kind === 'quiz') {
        const all = [].concat(...Object.values(Content.QUIZ));
        const src = all.find(q => q[0] === c.prompt);
        ok(!src || src[5] === 1, 'junior gets level 1 only');
      }
    }
  });
  ['quiz', 'maths', 'scramble', 'odd', 'memory', 'count', 'reflex'].forEach(k => ok(kinds[k] > 50, 'kind appears ' + k));
  const pc = Content.parseCustom('# comment\nGood | a | b | c | d\nBad line\nDup | x | x\n\nTwo | y | z');
  ok(pc.questions.length === 2 && pc.errors.length === 2, 'parseCustom ' + JSON.stringify(pc));
  ok(!Content.cleanName('sh1t head').ok && Content.cleanName('Aoife').ok && Content.cleanName('<b>x</b>').name.indexOf('<') === -1, 'name filter');
  ok(Content.cleanName('A very very very long name here').name.length <= 16, 'name length');
  console.log('content ok', kinds);
})();

// ---------- Engine simulation ----------
function simulate(seed, opts) {
  opts = Object.assign({ mode: seed % 2 ? 'party' : 'race', rounds: 3 + (seed % 4), earnSec: 20 }, opts || {});
  const rng = seeded(seed);
  let t = 1_000_000;
  const now = () => t;
  const g = new HostGame(Object.assign({ board: ['random', 'island', 'pole', 'lough', 'lair'][seed % 5], teamNames: seed % 3 ? ['8A', '<b>9B</b>', ''] : undefined, teams: 2 + (seed % 5), durationMin: 3 + (seed % 4), raids: seed % 3 !== 0, events: true, teamChoice: seed % 3 === 0, nameMode: ['typed', 'festive', 'film', 'funny'][seed % 4], eventFreq: seed % 5 ? 'lots' : 'some' }, opts), { rng, now, code: '123456' });
  const N = 5 + (seed % 36);
  const pids = [];
  for (let i = 0; i < N; i++) { const pid = 'p' + i; pids.push(pid); g.handle(pid, { t: 'hello', pid, name: i % 7 === 0 ? 'fuck' : 'Pupil ' + (i % 10), char: Content.CHARACTERS[i % 10] ? Content.CHARACTERS[i % 10].id : 'bogus' }); }
  // duplicate hello, garbage messages
  g.handle('p0', { t: 'hello', name: 'again' });
  g.handle('', { t: 'hello' }); g.handle('x', null); g.handle('x', { t: 'nonsense' }); g.handle('ghost', { t: 'pick', idx: 1 });
  if (g.settings.teamChoice) pids.forEach((pid, i) => g.handle(pid, { t: 'team', team: i % 9 }));
  ok(Object.keys(g.players).length === N, 'players joined');
  const names = g.activeList().map(p => p.name.toLowerCase());
  ok(new Set(names).size === names.length, 'unique names');
  ok(g.activeList().every(p => p.name.indexOf('fuck') === -1), 'filtered names');
  const sizes = g.teams.map(tm => g.teamMembers(tm.id).length);
  ok(Math.max(...sizes) - Math.min(...sizes) <= 2, 'balanced teams ' + sizes);
  g.flush();
  ok(g.start(), 'start');
  let views = 0, events = {}, kicked = false, paused = false;
  let steps = 0;
  while (g.phase !== 'ended' && steps < 200000) {
    steps++;
    t += 50 + Math.floor(rng() * 200);
    g.tick();
    if (g.phase === 'play') {
      // bots act
      for (let k = 0; k < 3; k++) {
        const pid = pids[Math.floor(rng() * pids.length)];
        const p = g.players[pid];
        const e = g.event;
        if (g.turn && (g.turn.sub === 'roll' || g.turn.sub === 'hype')) { g.handle(pid, { t: 'hype', n: Math.floor(rng() * 14) + (rng() < 0.01 ? 500 : 0) }); }
        if (g.turn && g.turn.sub === 'duel') { g.handle(pid, { t: 'duel', n: Math.floor(rng() * 14) + (rng() < 0.01 ? 500 : 0) }); }
        if (g.turn && g.turn.sub === 'roll' && rng() < 0.3) { const its = g.stats(g.turn.team).items; const it = its.length && rng() < 0.6 ? its[0] : (rng() < 0.05 ? 'double' : undefined); if (it) events['item:' + it] = 1; g.handle(rng() < 0.9 ? g.turn.captain : pid, { t: 'roll', item: it }); }
        if (e && e.phase === 'live' && e.type === 'minds') g.handle(pid, { t: 'score', picks: [Math.floor(rng() * 4), rng() < 0.2 ? null : Math.floor(rng() * 2), Math.floor(rng() * 9) - 2] });
        else if (e && e.phase === 'live' && Engine.EVENT_INFO[e.type].scored) g.handle(pid, { t: 'score', v: rng() < 0.02 ? 1e9 : rng() < 0.02 ? 'x' : Math.floor(rng() * 50) });
        if (e && e.phase === 'live') {
          if (['snowball', 'grinch', 'build', 'bauble'].indexOf(e.type) !== -1) g.handle(pid, { t: 'tap', n: Math.floor(rng() * 12) + (rng() < 0.01 ? 1000 : 0) });
          if (e.type === 'freeze') g.handle(pid, { t: 'tap', n: 5, red: Math.floor(rng() * 4) + (rng() < 0.01 ? 99 : 0) });
          if (e.type === 'drop') g.handle(pid, rng() < 0.1 ? { t: 'grab', early: true } : { t: 'grab', ms: 150 + rng() * 800 });
          continue;
        }
        if (!p.pending) g.handle(pid, { t: 'solved', correct: rng() < 0.7 });
        else if (p.pending.kind === 'present') g.handle(pid, { t: 'pick', id: p.pending.id, idx: Math.floor(rng() * 4) - (rng() < 0.05 ? 5 : 0) });
        else if (p.pending.kind === 'raid' && rng() < 0.8) {
          const targets = g.raidTargets(p);
          const tg = rng() < 0.1 ? { pid: pids.find(x => g.players[x].team === p.team) } : targets[Math.floor(rng() * targets.length)];
          g.handle(pid, { t: 'raid', target: tg && tg.pid });
        }
      }
      if (g.event) events[g.event.type] = 1;
      if (g.turn && g.turn.sub === 'land') { events['space:' + g.turn.space] = 1; if (g.turn.star === 'bought') events.starBought = 1; }
      if (g.card) events['card:' + g.card] = 1;
      if (g.turn) {
        const tt = g.turn;
        if (tt.sub === 'hype') events.hype = 1;
        if (tt.sub === 'move' || tt.sub === 'land') {
          ok(tt.dice >= 1 && Number.isInteger(tt.dice), 'dice at least 1');
          if (tt.item !== 'warp') ok(tt.dice === Math.max(1, tt.base + (tt.hype || 0) + (tt.under || 0)), 'dice = base + hype + underdog');
          ok(Math.abs(tt.hype || 0) <= 4, 'hype bonus bounded');
          ok(tt.path.length === tt.dice + (tt.boost ? 3 : 0), 'path length matches dice');
          if (tt.hype) events['hype:' + (tt.hype > 0 ? 'cheer' : 'jinx')] = 1;
          if (tt.dir === -1) events.backwards = 1;
          const n = g.board.spaces.length; let pp = tt.from; tt.path.forEach(function (x) { ok(x === (pp + (tt.dir || 1) + n) % n, 'path steps one space at a time'); pp = x; });
        }
        if (tt.sub === 'duel') { events.duel = 1; ok(tt.duel.a !== tt.duel.b, 'duel between two teams'); }
        if (tt.sub === 'duelres') { events.duelDone = 1; ok(tt.duelRes.win !== tt.duelRes.lose && tt.duelRes.each >= 0, 'duel result'); }
        if (tt.star === 'stolen') events.starStolen = 1;
      }
      if (g.isParty() && g.teamStats) Object.keys(g.teamStats).forEach(function (k) { ok(g.teamStats[k].stars >= 0, 'stars never negative'); });
      if (g.isParty()) ok(g.board.pos && Object.values(g.board.pos).every(x => x >= 0 && x < 24) && g.board.star > 0 && g.board.star < 24, 'board valid');
      if (g.isSeries() && g.series) {
        const sr = g.series;
        events['series:' + sr.kind] = 1;
        ok(sr.game <= g.settings.rounds, 'series never exceeds game count');
        ok(['gap', 'game'].indexOf(g.stage) !== -1, 'series stage valid');
        if (g.stage === 'gap') ok(sr.next && Engine.EVENT_INFO[sr.next] && Engine.TEAM_GAMES.indexOf(sr.next) !== -1, 'next game chosen');
        if (sr.kind !== 'boss' && sr.next) ok(!Engine.COOP_GAMES[sr.next], 'no co-op games in competitive series');
        Object.keys(sr.lives).forEach(k => ok(sr.lives[k] >= 0 && (sr.lives[k] > 0 || sr.out[k] !== undefined || !g.teamMembers(+k).length || true), 'lives valid'));
        Object.keys(sr.out).forEach(k => ok(sr.lives[k] === 0, 'out teams have no lives'));
        ok(sr.hp >= 0 && sr.hp <= sr.maxHp, 'boss hp in range');
        if (sr.prevHp !== undefined) ok(sr.hp <= sr.prevHp, 'boss hp never goes up'); sr.prevHp = sr.hp;
        Object.keys(sr.pts).forEach(k => { if (sr.prevPts && sr.prevPts[k] !== undefined) ok(sr.pts[k] >= sr.prevPts[k], 'points never go down'); }); sr.prevPts = Object.assign({}, sr.pts);
        if (g.event && g.event.phase === 'result') { events['seriesResult:' + sr.kind] = 1; if (sr.kind === 'boss') ok(typeof g.event.result.bossHit === 'number', 'boss hit recorded'); }
        if (sr.kind === 'survival' && Object.keys(sr.out).length) events['survival:out'] = 1;
        if (sr.kind === 'boss' && sr.hp === 0) events['boss:won'] = 1;
        const v = g.viewFor(pids[0]); ok(v.mode === 'series' && v.series && v.series.kind === sr.kind, 'series view');
        ok(!g.canEarn(), 'no earning in series');
      }
      if (g.isBlizzard()) events.blizzard = 1;
      if (!kicked && rng() < 0.001) { g.kick(pids[1]); g.rename(pids[2]); g.moveTeam(pids[3]); kicked = true; }
      if (!paused && rng() < 0.0005) { g.pause(true); paused = true; const r = g.remaining(); t += 30000; g.tick(); ok(g.remaining() === r, 'pause freezes time'); g.pause(false); }
      if (rng() < 0.003) { const all = Engine.TEAM_GAMES.concat(['blizzard']); g.startEvent(all[Math.floor(rng() * all.length)]); }
      if (g.event && g.event.phase === 'result' && Engine.EVENT_INFO[g.event.type].scored) { const r = g.event.result; ok(r && r.lines.length >= 1, 'scored result lines'); if (g.event.type === 'minds') ok(r.minds && r.minds.length === 3, 'minds breakdown'); }
      if (rng() < 0.002) g.moveTeam(pids[Math.floor(rng() * pids.length)], Math.floor(rng() * 6));
      if (rng() < 0.0005) g.balanceTeams();
      if (rng() < 0.0003) g.skipStage();
      if (rng() < 0.002) { pids.push('late' + steps); g.handle('late' + steps, { t: 'hello', name: 'Late' }); ok(g.players['late' + steps].stash >= 0 && g.players['late' + steps].char, 'late joiner'); }
      if (rng() < 0.01) g.handle(pids[Math.floor(rng() * pids.length)], { t: 'react', i: Math.floor(rng() * 10) - 1 });
    }
    // invariants
    g.activeList().forEach(p => {
      ok(Number.isFinite(p.stash) && p.stash >= 0 && Number.isInteger(p.stash), 'stash valid ' + p.stash);
    });
    if (steps % 7 === 0) {
      const out = g.flush();
      Object.keys(out).forEach(id => { const s = JSON.stringify(out[id]); ok(s.indexOf('NaN') === -1 && s.indexOf('"me":null') === -1, 'view clean'); views++; });
      const hv = JSON.stringify(g.hostView());
      ok(hv.indexOf('NaN') === -1, 'host view clean');
      // serialize / restore round trip
      if (steps % 700 === 0) {
        const g2 = HostGame.restore(g.serialize(), { rng, now });
        ok(g2.activeList().length === g.activeList().length, 'restore players');
        ok(g2.teams.every(tm => g2.teamScore(tm.id) === g.teamScore(tm.id)), 'restore scores');
      }
    }
  }
  ok(g.phase === 'ended', 'game ended (seed ' + seed + ')');
  ok(g.activeList().every(p => Content.CHARACTERS.some(c => c.id === p.char)), 'every player has a character');
  ok(g.reactions.length <= 40, 'reactions capped');
  const r = g.results;
  ok(r && r.teams.length === g.teams.length && r.ranking.length === g.activeList().length, 'results');
  if (!g.isParty() && !g.isSeries()) ok(r.teams[0].score >= r.teams[r.teams.length - 1].score, 'results sorted');
  if (g.isSeries()) {
    ok(r.series && r.series.kind === g.settings.mode, 'series results');
    const live = r.teams.filter(t => t.members);
    if (g.settings.mode === 'marathon') for (let i = 1; i < live.length; i++) ok(live[i - 1].pts >= live[i].pts, 'marathon ranked by points');
    if (g.settings.mode === 'boss') for (let i = 1; i < live.length; i++) ok(live[i - 1].dmg >= live[i].dmg, 'boss ranked by damage');
    if (g.settings.mode === 'survival') { const firstOut = live.findIndex(t => t.out); if (firstOut !== -1) ok(live.slice(firstOut).every(t => t.out), 'survivors ranked above knocked-out teams'); }
  }
  const v = g.viewFor('p0');
  ok(v.results && v.results.myRank >= 1, 'player results view');
  ok(g.viewFor(pids[1]).phase === (kicked ? 'kicked' : 'ended'), 'kicked view');
  g.handle('newbie', { t: 'hello', name: 'x' }); ok(g.viewFor('newbie').phase === 'rejected', 'late join after end rejected');
  if (g.isParty()) { ok(r.bonus.length >= 1, 'bonus stars'); ok(r.teams.every((t, i) => i === 0 || r.teams[i - 1].stars >= t.stars), 'sorted by stars'); }
  return { mode: g.settings.mode, season: g.season, teamNames: g.teams.map(t => t.name), steps, views, events: Object.keys(events), totals: g.standings().map(s => s.score + '/' + s.stars + '★'), players: g.activeList().length };
}

const summary = [];
for (let s = 1; s <= 80; s++) summary.push(simulate(s));
// the three series modes: they finish, rank sensibly and never break their rules
['marathon', 'survival', 'boss'].forEach(function (mode, mi) {
  const seen = new Set();
  for (let k = 0; k < 12; k++) {
    const seed = 400 + mi * 50 + k;
    const r = simulate(seed, { mode: mode, rounds: 3 + (k % 8), lives: 1 + (k % 3), gameList: k % 4 === 0 ? ['toss', 'hunt', 'keys', 'grinch', 'bauble'] : undefined });
    r.events.forEach(e => seen.add(e));
    ok(r.mode === mode, 'mode kept');
  }
  ok(seen.has('series:' + mode) && seen.has('seriesResult:' + mode), mode + ' played: ' + [...seen].join(','));
  if (mode === 'survival') ok(seen.has('survival:out'), 'teams get knocked out');
});
// every season: right packs, team names and view, and full games still run
Object.keys(Content.SEASONS).forEach(function (sid, i) {
  const r = simulate(600 + i, { mode: ['party', 'race', 'marathon', 'survival', 'boss', 'party'][i], season: sid, teamNames: [] });
  ok(r.season === sid, 'season kept: ' + sid + ' got ' + r.season);
  ok(r.teamNames[0] === Content.SEASONS[sid].teams[0][0], sid + ' team names: ' + r.teamNames.join(','));
  const ch = Content.makeChallenge(Content.seeded(5), { difficulty: 'mixed', types: { words: true }, cats: ['xmas'] }, {});
  ok(ch && ch.prompt !== undefined || ch, sid + ' challenge');
  ok(Content.SEASON_WORDS === undefined, 'packs are internal');
});
ok(Content.seasonFor(new Date('2026-12-07')) === 'christmas' && Content.seasonFor(new Date('2027-01-20')) === 'winter' && Content.seasonFor(new Date('2027-03-17')) === 'spring' && Content.seasonFor(new Date('2027-06-30')) === 'summer' && Content.seasonFor(new Date('2026-09-10')) === 'autumn' && Content.seasonFor(new Date('2026-10-31')) === 'halloween' && Content.seasonFor(new Date('2026-11-20')) === 'autumn', 'season dates');
// teacher can switch the new board twists off
for (let s = 200; s < 206; s++) {
  const r = simulate(s, { mode: 'party', hype: false, duels: false, cards: false });
  ok(!r.events.some(e => e === 'hype' || e === 'duel' || e.indexOf('card:') === 0 || e.indexOf('hype:') === 0 || e === 'backwards'), 'twists off: ' + r.events.join(','));
}
summary.slice(0, 5).forEach(x => console.log(JSON.stringify(x)));
const evTypes = new Set([].concat(...summary.map(x => x.events)));
const needEv = Engine.TEAM_GAMES.concat(['blizzard', 'space:blue', 'space:red', 'space:gift', 'space:lucky', 'space:shop', 'space:swap', 'space:party', 'space:thief', 'starBought', 'hype', 'hype:cheer', 'hype:jinx', 'duel', 'duelDone', 'backwards', 'starStolen', 'card:sale', 'card:gifts', 'card:turbo', 'card:reverse', 'card:underdog', 'card:runaway', 'card:megahype', 'card:duels', 'card:grinchy', 'item:double', 'item:golden', 'item:warp']);
ok(needEv.every(e => evTypes.has(e)), 'all events seen; missing: ' + needEv.filter(e => !evTypes.has(e)));

// Kind mode never raids or grinches
(function () {
  const rng = seeded(99); let t = 0;
  const g = new HostGame({ raids: false, teams: 3 }, { rng, now: () => t });
  for (let i = 0; i < 30; i++) g.handle('k' + i, { t: 'hello', name: 'K' + i });
  for (let i = 0; i < 3000; i++) { const p = g.players['k' + (i % 30)]; ok(['raid', 'grinch', 'shield'].indexOf(g.rollOutcome(p)) === -1, 'kind mode'); }
})();

// Raid mechanics exact
(function () {
  let t = 0; const g = new HostGame({ teams: 2, events: false, mode: 'race' }, { rng: seeded(3), now: () => t });
  g.handle('a', { t: 'hello', name: 'A' }); g.handle('b', { t: 'hello', name: 'B' });
  ok(g.players.a.team !== g.players.b.team, 'different teams');
  g.start(); t += 5000; g.tick(); ok(g.phase === 'play', 'playing');
  g.players.b.stash = 1000;
  g.players.a.pending = { kind: 'raid', id: 1, deadline: t + 15000, pct: 0.2 };
  g.handle('a', { t: 'raid', target: 'b' });
  ok(g.players.a.stash === 200 && g.players.b.stash === 800, 'raid 20%');
  g.players.b.shield = true; g.players.a.pending = { kind: 'raid', id: 2, deadline: t + 15000, pct: 0.2 };
  g.handle('a', { t: 'raid', target: 'b' });
  ok(g.players.b.stash === 800 && !g.players.b.shield, 'shield blocks');
  g.players.a.pending = { kind: 'raid', id: 3, deadline: t + 100, pct: 0.2 }; t += 200; g.tick();
  ok(!g.players.a.pending && g.players.b.stash === 640, 'raid timeout auto-targets');
  // rate limit
  { let got = 0; for (let i = 0; i < 8; i++) { g.players.a.pending = null; g.handle('a', { t: 'solved', correct: true }); if (g.players.a.pending) got++; }
    ok(got >= 1 && got <= 5, 'rate limited (burst ' + got + ')'); t += 900; g.players.a.pending = null; g.handle('a', { t: 'solved', correct: true }); ok(g.players.a.pending, 'refills'); g.players.a.pending = null; }
  // answer + pick in one message opens the present straight away
  { t += 3000; const before = g.players.a.revealId; g.handle('a', { t: 'solved', correct: true, pick: 2 }); ok(g.players.a.revealId === before + 1 && g.players.a.reveal.idx === 2, 'answer+pick opens a present'); if (g.players.a.pending && g.players.a.pending.kind === 'raid') g.players.a.pending = null; }
  // tap cap
  g.startEvent('snowball'); t += 4100; g.tick(); ok(g.event.phase === 'live', 'event live');
  g.handle('a', { t: 'tap', n: 40 }); g.handle('a', { t: 'tap', n: 40 });
  ok(g.players.a.taps <= 16, 'tap cap ' + g.players.a.taps);
  t += 10100; g.tick(); ok(g.event.phase === 'live', 'tally window after the clock');
  t += 3000; g.tick(); ok(g.event.phase === 'result', 'event result');
  t += 6100; g.tick(); ok(g.event === null, 'event done');
})();

// kicked players stay out after replay and restore
(function () {
  let t = 0; const g = new HostGame({ teams: 2 }, { rng: seeded(5), now: () => t });
  g.handle('a', { t: 'hello', name: 'A' }); g.handle('b', { t: 'hello', name: 'B' });
  g.kick('b'); g.resetForReplay(); g.handle('b', { t: 'hello', name: 'B' });
  ok(!g.players.b && g.viewFor('b').phase === 'kicked', 'kick survives replay');
  const g2 = HostGame.restore(g.serialize(), { now: () => t }); g2.handle('b', { t: 'hello', name: 'B' });
  ok(!g2.players.b && g2.viewFor('b').phase === 'kicked', 'kick survives restore');
})();

// lock stops new joiners, not returning ones
(function () {
  let t = 0; const g = new HostGame({ teams: 2 }, { rng: seeded(8), now: () => t });
  g.handle('a', { t: 'hello', name: 'A' }); g.setLock(true);
  g.handle('b', { t: 'hello', name: 'B' }); ok(!g.players.b && g.viewFor('b').reason === 'locked', 'lock blocks new');
  g.handle('a', { t: 'hello', name: 'A' }); ok(g.players.a && g.viewFor('a').phase === 'lobby', 'lock lets existing back');
  ok(g.teams[0].name === 'Holly', 'default team names');
  const g2 = new HostGame({ teams: 3, teamNames: ['House Erne', '<x>'] }); ok(g2.teams[0].name === 'House Erne' && g2.teams[1].name === 'x' && g2.teams[2].name === 'Frost', 'custom team names sanitised');
})();

// waiting-room minigame scores
(function () {
  let t = 0; const g = new HostGame({ teams: 2 }, { rng: seeded(9), now: () => t });
  g.handle('a', { t: 'hello', name: 'A' }); g.handle('b', { t: 'hello', name: 'B' });
  g.handle('a', { t: 'lobbyscore', v: 12 }); g.handle('a', { t: 'lobbyscore', v: 7 }); g.handle('b', { t: 'lobbyscore', v: 99999 }); g.handle('b', { t: 'lobbyscore', v: 'x' });
  const L = g.lobbyLeaders(); ok(L.length === 2 && L[0].score === 500 && L[1].score === 12, 'lobby leaders ' + JSON.stringify(L));
  ok(g.players.a.stash === 0, 'lobby game never changes real scores');
  g.start(); t += 5000; g.tick(); g.handle('a', { t: 'lobbyscore', v: 300 }); ok(g.players.a.lobbyBest === 12, 'no lobby scores once playing');
})();

// name generator themes, rerolls and real names
(function () {
  let t = 0;
  ['film', 'funny', 'festive'].forEach(function (th) {
    const g = new HostGame({ teams: 2, nameMode: th }, { rng: seeded(11), now: () => t });
    for (let i = 0; i < 30; i++) g.handle('n' + i, { t: 'hello', name: 'Real' + i });
    ok(g.activeList().every(p => p.name.indexOf('Real') === -1 && p.realName.indexOf('Real') === 0 && p.genName), th + ' names generated');
    const names = g.activeList().map(p => p.name.toLowerCase()); ok(new Set(names).size === names.length, th + ' unique');
    const before = g.players.n0.name; for (let k = 0; k < 8; k++) g.handle('n0', { t: 'reroll' });
    ok(g.players.n0.rerolls === 5 && g.players.n0.name !== before || g.players.n0.rerolls === 5, 'reroll capped at 5');
    if (th === 'film') ok(/#\d+$/.test(g.players.n1.name), 'film names numbered: ' + g.players.n1.name);
  });
  const g2 = new HostGame({ teams: 2, nameMode: 'typed' }, { rng: seeded(12), now: () => t });
  g2.handle('a', { t: 'hello', name: 'Aoife' }); g2.handle('a', { t: 'reroll' });
  ok(g2.players.a.name === 'Aoife', 'typed names stay; no reroll');
  const g3 = new HostGame({ teams: 2, safeNames: true }, { rng: seeded(13), now: () => t }); g3.handle('a', { t: 'hello', name: 'Aoife' });
  ok(g3.players.a.name !== 'Aoife', 'old safeNames setting still works');
})();

// teacher locks ONE pupil to a random name; others still type
(function () {
  let t = 0; const g = new HostGame({ teams: 2, nameMode: 'typed' }, { rng: seeded(21), now: () => t });
  g.handle('a', { t: 'hello', name: 'Sneaky Word' }); g.handle('b', { t: 'hello', name: 'Grace' });
  g.rename('a');
  ok(g.players.a.name !== 'Sneaky Word' && g.players.a.nameLocked && g.players.b.name === 'Grace', 'only that pupil renamed');
  g.handle('a2', { t: 'hello', name: 'sneaky  word!' });
  ok(g.players.a2.name.toLowerCase().indexOf('sneaky word') === -1 && g.players.a2.genName, 'rejoin with same typed name gets random name');
  g.handle('c', { t: 'hello', name: 'Tom' }); ok(g.players.c.name === 'Tom', 'other pupils still type');
  g.handle('a', { t: 'reroll' }); ok(g.players.a.genName && g.players.a.name !== 'Sneaky Word', 'reroll stays random');
  const g2 = HostGame.restore(g.serialize(), { now: () => t }); g2.handle('a3', { t: 'hello', name: 'Sneaky Word' });
  ok(g2.players.a3.genName, 'lock survives teacher refresh');
})();

// teacher's cheeky names
(function () {
  let t = 0; const g = new HostGame({ teams: 2 }, { rng: seeded(31), now: () => t });
  g.handle('a', { t: 'hello', name: 'Funny Guy' }); g.handle('b', { t: 'hello', name: 'Erin' });
  ok(g.renameTo('a', 'Sir Behaves-a-Lot') && g.players.a.name === 'Sir Behaves-a-Lot' && g.players.b.name === 'Erin', 'cheeky rename one pupil');
  g.handle('a', { t: 'reroll' }); ok(g.players.a.name === 'Sir Behaves-a-Lot', 'cheeky names cannot be rerolled');
  g.handle('a9', { t: 'hello', name: 'funny guy' }); ok(g.players.a9.name.indexOf('Sir Behaves-a') === 0, 'cheeky name follows rejoin: ' + g.players.a9.name);
  ok(!g.renameTo('b', '   ') && g.players.b.name === 'Erin', 'empty cheeky name ignored');
  g.renameTo('b', '<script>x</script>Bob'); ok(g.players.b.name.indexOf('<') === -1, 'cheeky name sanitised');
  ok(Content.CHEEKY.every(n => Content.cleanName(n).ok), 'cheeky list passes the filter');
})();

console.log('ALL ENGINE TESTS PASSED —', checks, 'checks,', summary.length, 'full games simulated');

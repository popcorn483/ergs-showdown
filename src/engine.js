/* ===== ENGINE: authoritative host game logic (no DOM) =====
   Two modes:
   - party: Mario Party-style rounds — Earn (challenges + presents) → Board (captains roll, buy Stars) → Team game
   - race:  timed sleigh race with surprise team games                                                        */
(function (root) {
  'use strict';
  const Content = (typeof module !== 'undefined' && module.exports) ? require('./content.js') : root.Content;

  const TEAM_DEFS = [
    { id: 0, name: 'Holly', emblem: '🎁', color: '#e0313f' },
    { id: 1, name: 'Ivy', emblem: '🎄', color: '#1f9d55' },
    { id: 2, name: 'Frost', emblem: '❄️', color: '#2f80ed' },
    { id: 3, name: 'Ember', emblem: '🔥', color: '#f2862e' },
    { id: 4, name: 'Starlight', emblem: '⭐', color: '#d9a400' },
    { id: 5, name: 'Plum', emblem: '🔔', color: '#9b51e0' },
  ];

  const OUTCOMES = {
    small: { emoji: '❄️', label: 'Snowflakes' },
    medium: { emoji: '❄️', label: 'Snow pile' },
    large: { emoji: '☃️', label: 'Snowdrift!' },
    jackpot: { emoji: '💎', label: 'JACKPOT!' },
    boost: { emoji: '📈', label: 'Stash boost' },
    raid: { emoji: '⚪', label: 'Snowball raid!' },
    teamgift: { emoji: '🎀', label: 'Team gift' },
    shield: { emoji: '🛡️', label: 'Elf shield' },
    cracker: { emoji: '🎉', label: 'Cracker joke' },
    grinch: { emoji: '😈', label: 'Grinched!' },
    coal: { emoji: '🪨', label: 'Lump of coal' },
  };
  const WEIGHTS = { small: 22, medium: 18, large: 9, jackpot: 2, boost: 9, raid: 13, teamgift: 9, shield: 7, cracker: 6, grinch: 5 };
  const WEIGHTS_KIND = { small: 22, medium: 20, large: 10, jackpot: 2, boost: 9, raid: 0, teamgift: 20, shield: 0, cracker: 10, grinch: 0, coal: 4 };

  const EVENT_INFO = {
    snowball: { name: 'Snowball Fight!', emoji: '⚔️', blurb: 'Tap as fast as you can! Best team average wins.', live: 10000 },
    build: { name: 'Snowman Build-Off!', emoji: '⛄', blurb: 'Tap together to build your team snowman. First team to finish wins!', live: 20000 },
    freeze: { name: 'Freeze!', emoji: '🚦', blurb: 'Tap like mad on GREEN… FREEZE on RED! Red taps cost your team.', live: 15000 },
    bauble: { name: 'Hot Bauble!', emoji: '🔴', blurb: 'If your team holds the bauble, TAP together to throw it on. Don\'t be holding it when it pops!', live: 25000 },
    drop: { name: 'Present Drop!', emoji: '🎁', blurb: 'Wait for green… then GRAB the present first!', live: 9000 },
    grinch: { name: 'Grinch Attack!', emoji: '😈', blurb: 'The whole school taps together to chase the Grinch away!', live: 12000 },
    rhythm: { name: 'Jingle Bell Rhythm!', emoji: '🔔', blurb: 'Tap just as each bell reaches the line. Best team average wins!', live: 20000, scored: 60 },
    whack: { name: 'Whack-a-Grinch!', emoji: '🔨', blurb: 'Bop the Grinches 😈 but NOT the snowmen ⛄!', live: 20000, scored: 90 },
    catch: { name: 'Snowflake Catch!', emoji: '❄️', blurb: 'Tap the falling snowflakes. Avoid the coal!', live: 20000, scored: 90 },
    santa: { name: 'Santa Says!', emoji: '🎅', blurb: 'Only tap when it says “Santa Says”. Don\'t get tricked!', live: 21000, scored: 20 },
    lights: { name: 'Fairy Light Memory!', emoji: '💡', blurb: 'Watch the lights flash, then copy the pattern. How long can you go?', live: 32000, scored: 30 },
    blitz: { name: 'Brain Blitz!', emoji: '🧠', blurb: 'Answer as many quick-fire puzzles as you can!', live: 25000, scored: 40 },
    reflex: { name: 'Reindeer Reflex!', emoji: '🦌', blurb: 'Tap the instant the reindeer appears. Five rounds!', live: 22000, scored: 500 },
    minds: { name: 'Great Minds!', emoji: '🤝', blurb: 'Pick the answer you think your TEAMMATES will pick. Match each other to win!', live: 25500, scored: 3 },
    toss: { name: 'Snowball Toss!', emoji: '🎯', blurb: 'Throw when the target slides under the crosshair. Bullseyes score triple!', live: 20000, scored: 60 },
    stroop: { name: 'Colour Clash!', emoji: '🌈', blurb: 'Tap the colour of the INK, not the word. Harder than it sounds!', live: 20000, scored: 40 },
    pairs: { name: 'Sock Pairs!', emoji: '🧦', blurb: 'Flip the cards and find the matching pairs!', live: 30000, scored: 40 },
    dodge: { name: 'Icicle Dodge!', emoji: '🐧', blurb: 'Steer the penguin: dodge the icicles, catch the fish!', live: 22000, scored: 60 },
    stack: { name: 'Cookie Stack!', emoji: '🍪', blurb: 'Drop each cookie right on top of the stack. Perfect drops score double!', live: 20000, scored: 40 },
    scramble: { name: 'Word Scramble!', emoji: '🔤', blurb: 'Unscramble the Christmas and computing words by tapping the letters in order!', live: 25000, scored: 30 },
    odd: { name: 'Spot the Odd One!', emoji: '🔍', blurb: 'One picture is different. Find it fast — the grids keep growing!', live: 20000, scored: 40 },
    hilo: { name: 'Higher or Lower!', emoji: '⬆️', blurb: 'Will the next card be higher or lower? Streaks score more!', live: 20000, scored: 40 },
    hunt: { name: 'Number Hunt!', emoji: '🔢', blurb: 'Tap the numbers 1 to 16 in order as fast as you can!', live: 25000, scored: 60 },
    runner: { name: 'Sleigh Surfers!', emoji: '🛷', blurb: 'Swipe left and right to switch lanes, up to jump. Grab the coins, dodge the blocks!', live: 25000, scored: 80 },
    blast: { name: 'Present Blast!', emoji: '🧩', blurb: 'Fit the pieces on the grid. Fill whole rows or columns to blast them away!', live: 35000, scored: 120 },
    flappy: { name: 'Flappy Robin!', emoji: '🐦', blurb: 'Tap to flap. Fly through the gaps between the chimneys!', live: 25000, scored: 30 },
    crossy: { name: 'Crossy Reindeer!', emoji: '🦌', blurb: 'Hop across the busy lanes — time it right, getting run over costs points!', live: 25000, scored: 30 },
    merge: { name: 'Snowball 2048!', emoji: '🔢', blurb: 'Swipe to slide the tiles. Matching numbers merge into bigger ones!', live: 30000, scored: 80 },
    slice: { name: 'Bauble Slice!', emoji: '🔪', blurb: 'Swipe through everything that flies up — but never slice the bombs!', live: 22000, scored: 60 },
    keys: { name: 'Carol Keys!', emoji: '🎹', blurb: 'Play Jingle Bells! Tap each key as its bell reaches the line.', live: 22000, scored: 80 },
    blizzard: { name: 'Blizzard Bonus!', emoji: '🌨️', blurb: 'All presents are worth DOUBLE for 40 seconds!', live: 0 },
  };
  const TEAM_GAMES = ['snowball', 'build', 'freeze', 'bauble', 'drop', 'grinch', 'rhythm', 'whack', 'catch', 'santa', 'lights', 'blitz', 'reflex', 'minds', 'toss', 'stroop', 'pairs', 'dodge', 'stack', 'scramble', 'odd', 'hilo', 'hunt', 'keys', 'runner', 'blast', 'flappy', 'crossy', 'merge', 'slice'];
  const MINDS_Q = 3;
  const ITEMS = {
    double: { emoji: '🎲', name: 'Double Dice', desc: 'Roll two dice' },
    golden: { emoji: '🛷', name: 'Golden Sleigh', desc: '+4 spaces' },
    warp: { emoji: '🦌', name: 'Reindeer Express', desc: 'Fly to just before the Star' },
  };
  const TAP_GAMES = { snowball: 1, grinch: 1, build: 1, freeze: 1, bauble: 1 };
  const TALLY_MS = 3000, INTRO_MS = 4000, RESULT_MS = 6000, BLIZZARD_MS = 40000, COUNTDOWN_MS = 4000, GOLDEN_MS = 60000;
  // Series modes: back-to-back team minigames with a short "up next" gap between them
  const MODES = {
    party: { emoji: '🎲', name: 'Party Board' },
    race: { emoji: '🛷', name: 'Sleigh Race' },
    marathon: { emoji: '🏆', name: 'Minigame Marathon', series: true, desc: 'Back-to-back team minigames. 1st place scores 10 points, 2nd 6, 3rd 4. The final game is worth double!' },
    survival: { emoji: '💀', name: 'Last Team Standing', series: true, desc: 'Every team has lives. Finish last in a minigame and you lose one. The last team standing wins!' },
    boss: { emoji: '👹', name: 'Boss Battle', series: true, desc: 'The whole school teams up to defeat the Grinch King! Every minigame you play well knocks off some of his health.' },
  };
  const SERIES_PTS = [10, 6, 4, 3, 2, 1];
  const GAP_MS = 7000, FIRST_GAP_MS = 5000;
  const COOP_GAMES = { grinch: 1 };
  const ROLL_MS = 10000, STEP_MS = 380, LAND_MS = 3600, HYPE_MS = 3500, DUEL_READY_MS = 2500, DUEL_MS = 6000, DUEL_RES_MS = 4200;
  // Round cards: one twist per round (from round 2) to keep every board round different
  const CARDS = {
    sale: { emoji: '🏷️', name: 'Star Sale!', desc: 'Stars are half price this round' },
    gifts: { emoji: '🎁', name: 'Gift Rain', desc: '❄️ spaces pay triple this round' },
    turbo: { emoji: '🚀', name: 'Turbo Dice', desc: 'Every team rolls two dice' },
    reverse: { emoji: '↩️', name: 'Backwards Round', desc: 'Everyone moves backwards!' },
    underdog: { emoji: '🐢', name: 'Underdog Boost', desc: 'Teams in the bottom half get +3 on their roll' },
    runaway: { emoji: '💨', name: 'Runaway Star', desc: 'The ⭐ hops to a new space after every turn' },
    megahype: { emoji: '📣', name: 'Mega Hype', desc: 'Cheers and jinxes count double' },
    duels: { emoji: '⚔️', name: 'Duel Day', desc: 'Landing on or next to another team starts a duel' },
    grinchy: { emoji: '😈', name: 'Grinch Night', desc: 'Grinch spaces take 20%', raids: true },
  };

  // 24-space loop. The Star sits on one space and moves after each purchase.
  const BOARD = ['start', 'blue', 'shop', 'gift', 'red', 'blue', 'lucky', 'blue', 'sleigh', 'party', 'red', 'blue', 'gift', 'blue', 'thief', 'swap', 'red', 'blue', 'sleigh', 'blue', 'gift', 'red', 'shop', 'lucky'];
  // Four maps for replay value — same 24-space loop, different layouts and moods
  const BOARDS = {
    island: { name: 'Island Town', emoji: '🏝️', desc: 'Balanced — a bit of everything', spaces: BOARD },
    pole: { name: 'North Pole Express', emoji: '🚂', desc: 'Lots of sleigh boosts and shops — fast and chaotic',
      spaces: ['start', 'sleigh', 'blue', 'shop', 'blue', 'lucky', 'red', 'sleigh', 'gift', 'blue', 'party', 'blue', 'shop', 'sleigh', 'red', 'blue', 'thief', 'gift', 'blue', 'sleigh', 'swap', 'blue', 'red', 'lucky'] },
    lough: { name: 'Lough Erne Loop', emoji: '🛶', desc: 'Gentle — more gifts, fewer Grinches', spaces: ['start', 'blue', 'gift', 'blue', 'lucky', 'blue', 'shop', 'gift', 'blue', 'party', 'blue', 'red', 'gift', 'blue', 'thief', 'blue', 'swap', 'gift', 'blue', 'sleigh', 'blue', 'shop', 'gift', 'lucky'] },
    lair: { name: 'Grinch\'s Lair', emoji: '😈', desc: 'Risky — Grinch spaces everywhere, big lucky rewards', spaces: ['start', 'red', 'lucky', 'blue', 'red', 'swap', 'thief', 'red', 'sleigh', 'blue', 'red', 'party', 'lucky', 'red', 'gift', 'blue', 'red', 'thief', 'shop', 'red', 'blue', 'swap', 'red', 'lucky'] },
  };
  const SPACE_INFO = {
    start: { emoji: '🏫', label: 'ERGS' },
    blue: { emoji: '❄️', label: 'Snowflakes' },
    red: { emoji: '😈', label: 'Grinch' },
    gift: { emoji: '🎁', label: 'Gift' },
    lucky: { emoji: '❓', label: 'Lucky' },
    sleigh: { emoji: '🛷', label: 'Sleigh boost' },
    shop: { emoji: '🏪', label: 'Elf Shop' },
    swap: { emoji: '🔀', label: 'Snow Globe swap' },
    party: { emoji: '🎉', label: 'Party' },
    thief: { emoji: '🦹', label: 'Star Thief' },
  };

  function HostGame(settings, opts) {
    opts = opts || {};
    this.rng = opts.rng || Math.random;
    this.now = opts.now || function () { return Date.now(); };
    this.settings = Object.assign({
      mode: 'party', rounds: 8, earnSec: 40, teams: 4, durationMin: 10, difficulty: 'mixed', raids: true, events: true, eventFreq: 'lots', teamChoice: false, safeNames: false,
      types: { quiz: true, maths: true, words: true, brain: true, reflex: true }, cats: ['xmas', 'general', 'ergs', 'dt'], custom: [],
    }, settings || {});
    this.settings.teams = Math.max(2, Math.min(6, this.settings.teams | 0));
    this.settings.rounds = Math.max(1, Math.min(30, this.settings.rounds | 0));
    this.code = opts.code || '000000';
    this.phase = 'lobby';
    this.players = Object.create(null); // no built-in base object: no lookup can ever reach Object.prototype
    this.order = [];
    this.teams = this.makeTeams();
    this.feed = [];
    this.feedId = 0;
    this.toastId = 0;
    this.event = null;
    this.blizzardUntil = 0;
    this.paused = false;
    this.pausedAt = 0;
    this.startedAt = 0;
    this.endsAt = 0;
    this.countdownEnds = 0;
    this.nextEventAt = 0;
    this.eventCount = 0;
    this.results = null;
    this.dirty = Object.create(null);
    this.allDirty = true;
    this.hostDirty = true;
    this.goldenAnnounced = false;
    this.banned = Object.create(null);
    this.reactions = []; this.reactId = 0; this.lockedTyped = Object.create(null);
    this.resetParty();
  }

  const P = HostGame.prototype;
  P.makeTeams = function () {
    const names = this.settings.teamNames || [];
    this.season = Content.resolveSeason(this.settings.season);
    const S = Content.setSeason(this.season);
    return TEAM_DEFS.slice(0, this.settings.teams).map(function (t, i) {
      const n = String(names[i] || '').replace(/[<>&"]/g, '').trim().slice(0, 14);
      const sd = S.teams[i] || [t.name, t.emblem];
      return Object.assign({}, t, { name: sd[0], emblem: sd[1] }, n ? { name: n } : {});
    });
  };
  P.isSeries = function () { return !!(MODES[this.settings.mode] && MODES[this.settings.mode].series); };
  P.isParty = function () { return this.settings.mode !== 'race' && !this.isSeries(); };
  // which minigames are in rotation (teacher can untick some)
  P.gamePool = function (excludeCoop) {
    const list = Array.isArray(this.settings.gameList) && this.settings.gameList.length ? this.settings.gameList.filter(function (g) { return TEAM_GAMES.indexOf(g) !== -1; }) : TEAM_GAMES.slice();
    const pool = list.length ? list : TEAM_GAMES.slice();
    const out = excludeCoop ? pool.filter(function (g) { return !COOP_GAMES[g]; }) : pool;
    return out.length ? out : ['snowball', 'toss', 'hunt'];
  };
  P.initSeries = function () {
    const self = this, m = this.settings.mode;
    const lives = Math.max(1, Math.min(9, this.settings.lives | 0 || 3));
    const teams = this.teamsWithPlayers(false);
    const maxHp = Math.max(100, this.settings.rounds * 45);
    this.series = { kind: m, game: 0, pts: {}, lives: {}, out: {}, outOrder: [], dmg: {}, hp: maxHp, maxHp: maxHp, last: null, next: null, bag: [], won: null };
    this.teams.forEach(function (t) { self.series.pts[t.id] = 0; self.series.lives[t.id] = lives; self.series.dmg[t.id] = 0; });
    void teams;
  };
  P.aliveTeams = function () { const self = this; return this.teamsWithPlayers(false).filter(function (t) { return !self.series || !self.series.out[t]; }); };
  P.pickNextGame = function () {
    const sr = this.series, excl = sr.kind !== 'boss';
    if (!sr.bag.length) sr.bag = Content.shuffle(this.rng, this.gamePool(excl));
    if (this.teamsWithPlayers(true).length < 2 && sr.kind !== 'boss') sr.bag = sr.bag.filter(function (g) { return g !== 'bauble'; });
    let g = sr.bag.shift() || 'snowball';
    if (g === sr.lastType && sr.bag.length) { sr.bag.push(g); g = sr.bag.shift(); }
    return g;
  };
  P.startGap = function (first) {
    const sr = this.series;
    this.stage = 'gap';
    sr.next = this.pickNextGame();
    this.stageEnds = this.now() + (first ? FIRST_GAP_MS : GAP_MS);
    this.touchAll();
  };
  P.startSeriesGame = function (type) {
    const sr = this.series;
    if (!this.startEvent(type, true)) return false;
    sr.game++; sr.lastType = type; this.stage = 'game';
    if (this.isFinalSeriesGame()) this.addFeed(sr.kind === 'marathon' ? '⭐ FINAL GAME — double points!' : '⭐ FINAL GAME!', null, 'event');
    return true;
  };
  P.isFinalSeriesGame = function () { return this.series && this.series.game >= this.settings.rounds; };
  // per-pupil performance 0..1 for the minigame just played (boss damage + fairness)
  P.perfOf = function (e, p) {
    const sec = Math.max(1, (e.liveDur || 10000) / 1000), info = EVENT_INFO[e.type];
    if (e.type === 'snowball' || e.type === 'build' || e.type === 'grinch') return Math.min(1, p.taps / (sec * 5.5));
    if (e.type === 'freeze') return Math.min(1, Math.max(0, p.taps - 3 * p.redTaps) / (sec * 3));
    if (e.type === 'bauble') return Math.min(1, p.taps / 35);
    if (e.type === 'drop') return p.grabMs ? Math.max(0, Math.min(1, 1 - (p.grabMs - 200) / 900)) : 0;
    if (e.type === 'minds') { const r = this.mindsTeam(p.team); return r ? r.score / MINDS_Q : 0; }
    if (info.scored) return Math.min(1, (p.gscore || 0) / (info.scored * 0.4));
    return 0;
  };
  P.applySeries = function (e, result) {
    const sr = this.series, self = this;
    if (!sr) return;
    const groups = result.groups || [];
    const live = function (tid) { return self.teamMembers(tid).length > 0; };
    const lines = [];
    sr.last = { type: e.type, groups: groups };
    if (sr.kind === 'marathon' || sr.kind === 'survival') {
      const mult = sr.kind === 'marathon' && this.isFinalSeriesGame() ? 2 : 1;
      const award = [];
      groups.forEach(function (g, i) { g.filter(live).forEach(function (tid) { if (sr.kind === 'survival' && sr.out[tid]) return; const pts = (SERIES_PTS[i] || 1) * mult; sr.pts[tid] += pts; award.push(self.teams[tid].emblem + ' +' + pts); }); });
      if (sr.kind === 'marathon' && award.length) lines.push({ text: '🏅 Points: ' + award.join(' · ') + (mult > 1 ? ' (double!)' : '') });
      if (sr.kind === 'survival') {
        const alive = this.aliveTeams();
        const ranks = groups.map(function (g) { return g.filter(function (t) { return alive.indexOf(t) !== -1; }); }).filter(function (g) { return g.length; });
        if (ranks.length > 1) {
          const losers = ranks[ranks.length - 1];
          losers.forEach(function (tid) {
            sr.lives[tid] = Math.max(0, sr.lives[tid] - 1);
            self.teamMembers(tid).forEach(function (p) { self.toast(p, sr.lives[tid] ? '💔 Your team lost a life! ' + sr.lives[tid] + ' left' : '💀 Your team is OUT — keep playing for pride!', 'bad'); });
            if (!sr.lives[tid]) { sr.out[tid] = sr.game; sr.outOrder.push(tid); self.addFeed('💀 Team ' + self.teams[tid].name + ' is OUT!', tid, 'bad'); lines.push({ team: tid, text: '💀 Team ' + self.teams[tid].name + ' is OUT!' }); }
            else lines.push({ team: tid, text: '💔 Team ' + self.teams[tid].name + ' lost a life (' + sr.lives[tid] + ' left)' });
          });
        } else if (ranks.length === 1 && alive.length > 1) lines.push({ text: '😅 A tie — nobody loses a life!' });
      }
    } else if (sr.kind === 'boss') {
      const act = this.activeList().filter(function (p) { return p.online || p.perf; });
      const avg = act.length ? act.reduce(function (sum, p) { return sum + (p.perf || 0); }, 0) / act.length : 0;
      const dmg = Math.round(avg * 100 * (this.isFinalSeriesGame() ? 1.5 : 1));
      this.teams.forEach(function (t) { const m = self.teamMembers(t.id); if (m.length) sr.dmg[t.id] += Math.round(m.reduce(function (sum, p) { return sum + (p.perf || 0); }, 0) / m.length * 100); });
      sr.hp = Math.max(0, sr.hp - dmg);
      result.bossHit = dmg;
      lines.push({ text: '💥 The school hit the Grinch King for ' + dmg + '! (' + sr.hp + ' / ' + sr.maxHp + ' HP left)' });
      this.addFeed('💥 ' + dmg + ' damage to the Grinch King!', null, 'event');
      if (!sr.hp) { sr.won = true; this.addFeed('🎉 The Grinch King is DEFEATED!', null, 'jackpot'); }
    }
    lines.forEach(function (l) { result.lines.push(l); });
  };
  P.seriesOver = function () {
    const sr = this.series;
    if (sr.kind === 'boss') return sr.hp <= 0 || sr.game >= this.settings.rounds;
    if (sr.kind === 'survival') return this.aliveTeams().length <= 1 || sr.game >= this.settings.rounds;
    return sr.game >= this.settings.rounds;
  };
  P.resetParty = function () {
    this.stage = null; this.stageEnds = 0; this.round = 0; this.board = null; this.turn = null; this.turnOrder = []; this.turnIdx = 0;
    this.teamStats = {}; this.gameBag = []; this.blizzardNext = false; this.card = null; this.cardBag = [];
    const self = this;
    this.teams.forEach(function (t) { self.teamStats[t.id] = { stars: 0, games: 0, capIdx: 0, items: [] }; });
  };
  P.stats = function (tid) { if (!this.teamStats[tid]) this.teamStats[tid] = { stars: 0, games: 0, capIdx: 0, items: [] }; if (!this.teamStats[tid].items) this.teamStats[tid].items = []; return this.teamStats[tid]; };
  P.isLastChance = function () { return this.isParty() && this.settings.rounds >= 5 && this.round > this.settings.rounds - 3; };

  P.rand = function (n) { return Math.floor(this.rng() * n); };
  // Mr Butler's excuses when he confiscates your stuff
  const QUIPS = ['“Phones away, please.”', '“You’ll get them back at the end of the lesson.”', '“That’s going in my drawer.”', '“Did you save your work? No? Mine now.”',
    '“Have you tried turning it off and on again?”', '“It’s for your own digital wellbeing.”', '“Ctrl+X… Ctrl+V into my pocket.”', '“Your password was ‘password’.”',
    '“Consider it a cloud backup.”', '“Mr Glass said I could.”', '“Show your working next time.”', '“Read the question!”'];
  P.quip = function () { return QUIPS[this.rand(QUIPS.length)]; };
  P.touchAll = function () { this.allDirty = true; this.hostDirty = true; };
  P.touch = function (pid) { this.dirty[pid] = true; this.hostDirty = true; };
  P.list = function () { const self = this; return this.order.map(function (id) { return self.players[id]; }).filter(Boolean); };
  P.activeList = function () { return this.list().filter(function (p) { return !p.kicked; }); };
  P.teamMembers = function (tid) { return this.activeList().filter(function (p) { return p.team === tid; }); };
  P.onlineMembers = function (tid) { return this.teamMembers(tid).filter(function (p) { return p.online; }); };
  P.teamScore = function (tid) { return this.teamMembers(tid).reduce(function (s, p) { return s + p.stash; }, 0); };
  P.standings = function () {
    const self = this, party = this.isParty();
    const arr = this.teams.map(function (t) {
      const o = { id: t.id, name: t.name, emblem: t.emblem, color: t.color, score: self.teamScore(t.id), members: self.teamMembers(t.id).length, stars: self.stats(t.id).stars, pos: self.board ? self.board.pos[t.id] : 0 };
      return o;
    });
    const sr = this.isSeries() ? this.series : null;
    if (sr) arr.forEach(function (o) { o.pts = sr.pts[o.id] || 0; o.lives = sr.lives[o.id]; o.out = !!sr.out[o.id]; o.dmg = sr.dmg[o.id] || 0; o.outAt = sr.outOrder.indexOf(o.id); });
    const key = function (a, b) {
      if (sr && sr.kind === 'survival') return (a.out ? 1 : 0) - (b.out ? 1 : 0) || (a.out && b.out ? b.outAt - a.outAt : 0) || b.lives - a.lives || b.pts - a.pts;
      if (sr && sr.kind === 'marathon') return b.pts - a.pts;
      if (sr && sr.kind === 'boss') return b.dmg - a.dmg;
      return party ? b.stars - a.stars : 0;
    };
    const sorted = arr.slice().sort(function (a, b) { return (b.members ? 1 : 0) - (a.members ? 1 : 0) || key(a, b) || b.score - a.score || a.id - b.id; });
    sorted.forEach(function (t, i) { t.rank = i + 1; });
    return arr.map(function (t) { return sorted.find(function (s) { return s.id === t.id; }); });
  };
  P.clock = function () { return this.paused ? this.pausedAt : this.now(); };
  P.remaining = function () {
    if (this.phase !== 'play') return 0;
    if (this.isSeries()) return this.stage === 'gap' && !this.event ? Math.max(0, this.stageEnds - this.clock()) : 0;
    if (this.isParty()) return this.stage === 'earn' && !this.event ? Math.max(0, this.stageEnds - this.clock()) : 0;
    return Math.max(0, this.endsAt - this.clock());
  };
  P.isGolden = function () {
    if (this.phase !== 'play') return false;
    if (this.isSeries()) return false;
    if (this.isParty()) return this.round >= this.settings.rounds && this.round > 0;
    return this.remaining() <= GOLDEN_MS;
  };
  P.isBlizzard = function () { return this.phase === 'play' && this.now() < this.blizzardUntil; };

  P.addFeed = function (text, team, kind) {
    this.feed.push({ id: ++this.feedId, text: text, team: team, kind: kind || 'info' });
    if (this.feed.length > 30) this.feed.shift();
    this.hostDirty = true;
  };
  P.toast = function (p, text, kind) {
    p.toasts.push({ id: ++this.toastId, text: text, kind: kind || 'info' });
    if (p.toasts.length > 6) p.toasts.shift();
    this.touch(p.pid);
  };

  P.uniqueName = function (name, pid) {
    const taken = {};
    this.activeList().forEach(function (p) { if (p.pid !== pid) taken[p.name.toLowerCase()] = true; });
    if (!taken[name.toLowerCase()]) return name;
    for (let i = 2; i < 100; i++) { const n = name.slice(0, 13) + ' ' + i; if (!taken[n.toLowerCase()]) return n; }
    return name + ' ' + this.rand(1000);
  };
  P.smallestTeam = function () {
    const self = this;
    let best = this.teams[0].id, bestN = Infinity, bestScore = Infinity;
    this.teams.forEach(function (t) {
      const n = self.teamMembers(t.id).length, sc = self.teamScore(t.id);
      if (n < bestN || (n === bestN && sc < bestScore)) { best = t.id; bestN = n; bestScore = sc; }
    });
    return best;
  };

  // ---------- message handling ----------
  // Every message from a phone comes through here, so this is where junk is stopped: ids must look like the game's own
  // ids (no "__proto__" tricks), the type must be a known string, and numbers are forced to sensible finite values.
  const PID_OK = /^[A-Za-z0-9_-]{1,40}$/, NUM_KEYS = ['n', 'v', 'pick', 'idx', 'ms', 'red', 'score', 'opt', 'seq'];
  P.handle = function (pid, msg) {
    if (!msg || typeof msg !== 'object' || Array.isArray(msg) || typeof pid !== 'string' || !PID_OK.test(pid) || (pid in Object.prototype) || typeof msg.t !== 'string') return; // no __proto__ / constructor / toString…
    const clean = {};
    Object.keys(msg).forEach(function (k) { if (k !== '__proto__' && k !== 'constructor' && k !== 'prototype') clean[k] = msg[k]; });
    NUM_KEYS.forEach(function (k) { if (k in clean && typeof clean[k] !== 'string') { const x = Number(clean[k]); clean[k] = Number.isFinite(x) ? Math.max(-1e6, Math.min(1e6, x)) : 0; } });
    if (typeof clean.name === 'string' && clean.name.length > 200) clean.name = clean.name.slice(0, 200);
    msg = clean;
    const p = Object.prototype.hasOwnProperty.call(this.players, pid) ? this.players[pid] : undefined;
    if (p) { p.lastSeen = this.now(); if (!p.online) { p.online = true; this.touch(pid); } }
    switch (msg.t) {
      case 'hello': return this.onHello(pid, msg);
      case 'ping': return;
      case 'team': return this.onTeamChoice(p, msg);
      case 'solved': return this.onSolved(p, msg);
      case 'pick': return this.onPick(p, msg);
      case 'raid': return this.onRaid(p, msg);
      case 'tap': return this.onTap(p, msg);
      case 'grab': return this.onGrab(p, msg);
      case 'roll': return this.onRoll(p, msg);
      case 'hype': return this.onHype(p, msg);
      case 'duel': return this.onDuel(p, msg);
      case 'score': return this.onScore(p, msg);
      case 'react': return this.onReact(p, msg);
      case 'lobbyscore': return this.onLobbyScore(p, msg);
      case 'reroll': return this.onReroll(p);
      case 'char': return this.onCharacter(p, msg);
      case 'leave': if (p) { p.online = false; this.touch(pid); } return;
    }
  };

  P.onHello = function (pid, msg) {
    if (Object.prototype.hasOwnProperty.call(this.banned, pid)) { this.dirty[pid] = true; return; }
    let p = Object.prototype.hasOwnProperty.call(this.players, pid) ? this.players[pid] : undefined;
    if (p) {
      if (p.kicked) { this.touch(pid); return; }
      p.online = true; this.touch(pid); return;
    }
    if (this.phase === 'ended') { this.dirty[pid] = true; this.rejected = this.rejected || Object.create(null); this.rejected[pid] = 'ended'; return; }
    if (this.settings.locked) { this.dirty[pid] = true; this.rejected = this.rejected || Object.create(null); this.rejected[pid] = 'locked'; return; }
    if (this.activeList().length >= 80) { this.dirty[pid] = true; this.rejected = this.rejected || Object.create(null); this.rejected[pid] = 'full'; return; }
    let name;
    const cleaned = Content.cleanName(msg.name, this.settings.extraBlock);
    const gen = this.nameTheme();
    const typedKey = String(cleaned.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const lockedByTeacher = !!(typedKey && this.lockedTyped[typedKey]);
    const lockedTo = lockedByTeacher && typeof this.lockedTyped[typedKey] === 'string' ? this.lockedTyped[typedKey] : null;
    if (lockedTo) name = lockedTo;
    else if (gen || !cleaned.ok || lockedByTeacher) name = Content.funName(this.rng, gen || 'festive'); else name = cleaned.name;
    name = this.uniqueName(name, pid);
    const act = this.activeList();
    const avg = act.length ? act.reduce(function (s, q) { return s + q.stash; }, 0) / act.length : 0;
    const chars = Content.CHARACTERS.map(function (c) { return c.id; });
    const late = this.phase === 'play';
    p = {
      pid: pid, name: name, char: chars.indexOf(msg.char) !== -1 ? msg.char : chars[this.rand(chars.length)], team: this.smallestTeam(), stash: late ? Math.round(avg * 0.75) : 0, lastReact: 0, shield: false, streak: 0, bestStreak: 0,
      solved: 0, correct: 0, stolen: 0, lost: 0, given: 0, raids: 0, jackpots: 0, pending: null, reveal: null, revealId: 0,
      online: true, lastSeen: this.now(), joinedAt: this.now(), toasts: [], lastSolve: 0, kicked: false, renamed: (!cleaned.ok || lockedByTeacher) && !gen && String(msg.name || '').trim().length > 0, realName: cleaned.name, rerolls: 0, genName: !lockedTo && (!!gen || !cleaned.ok || lockedByTeacher), nameLocked: lockedByTeacher, cheeky: !!lockedTo,
      taps: 0, redTaps: 0, tapTotal: 0, grabMs: null, offers: 0,
    };
    this.players[pid] = p;
    this.order.push(pid);
    if (p.renamed) this.toast(p, 'Your name was swapped for a festive one 🎄', 'info');
    if (late) {
      this.addFeed('👋 ' + p.name + ' joined Team ' + this.teams[p.team].name + '!', p.team, 'join');
      this.toast(p, '👋 Welcome! You\'re on Team ' + this.teams[p.team].name + (p.stash ? ' — here\'s ' + p.stash + ' snowflakes to catch up!' : '!'), 'good');
    }
    this.touchAll();
  };

  // Waiting-room minigame: personal bests only, never part of the real scores
  P.onLobbyScore = function (p, msg) {
    if (!p || p.kicked || (this.phase !== 'lobby' && this.phase !== 'countdown')) return;
    const v = Math.max(0, Math.min(500, Math.floor(Number(msg.v)) || 0));
    if (v > (p.lobbyBest || 0)) { p.lobbyBest = v; this.hostDirty = true; }
  };
  P.lobbyLeaders = function (n) {
    return this.activeList().filter(function (p) { return p.lobbyBest > 0; }).sort(function (a, b) { return b.lobbyBest - a.lobbyBest; }).slice(0, n || 5)
      .map(function (p) { return { name: p.name, char: p.char, team: p.team, score: p.lobbyBest }; });
  };
  // Name generator: 'typed' (pupils choose) or a theme; older saves used safeNames
  P.nameTheme = function () {
    const m = this.settings.nameMode || (this.settings.safeNames ? 'festive' : 'typed');
    return m === 'typed' ? null : m;
  };
  P.onReroll = function (p) {
    if (!p || p.kicked || this.phase !== 'lobby' || !p.genName || p.rerolls >= 5) return;
    p.rerolls++;
    p.name = this.uniqueName(Content.funName(this.rng, this.nameTheme() || 'festive'), p.pid);
    this.touchAll();
  };
  P.setLock = function (on) { this.settings.locked = !!on; this.touchAll(); };
  P.onReact = function (p, msg) {
    if (!p || p.kicked || this.settings.reactions === false || this.phase === 'ended') return;
    const now = this.now();
    if (now - (p.lastReact || 0) < 1500) return;
    const i = msg.i | 0; if (i < 0 || i >= Content.REACTIONS.length) return;
    p.lastReact = now;
    this.reactions.push({ id: ++this.reactId, e: Content.REACTIONS[i], char: p.char, team: p.team });
    if (this.reactions.length > 40) this.reactions.shift();
    this.hostDirty = true;
  };
  P.onCharacter = function (p, msg) {
    if (!p || p.kicked || this.phase !== 'lobby') return;
    if (Content.CHARACTERS.some(function (c) { return c.id === msg.char; })) { p.char = msg.char; this.touchAll(); }
  };

  P.onTeamChoice = function (p, msg) {
    if (!p || p.kicked || this.phase !== 'lobby' || !this.settings.teamChoice) return;
    const t = msg.team | 0;
    if (t < 0 || t >= this.teams.length) return;
    const self = this;
    const counts = this.teams.map(function (tt) { return self.teamMembers(tt.id).filter(function (q) { return q.pid !== p.pid; }).length; });
    const min = Math.min.apply(null, counts);
    if (counts[t] - min >= 2) { this.toast(p, 'That team is full for now — try another!', 'warn'); return; }
    p.team = t; this.touchAll();
  };

  P.base = function (p) {
    let b = 20 + (p.char === 'owl' ? 7 : 4) * Math.min(p.streak, 15);
    const st = this.standings();
    const me = st.find(function (t) { return t.id === p.team; });
    const leader = st.find(function (t) { return t.rank === 1; });
    if (st.length > 1 && me && me.rank === st.length && leader && leader.score > 0) b *= 1.25; // underdog spirit
    if (this.isBlizzard()) b *= 2;
    if (this.isGolden()) b *= 2;
    return Math.round(b);
  };

  P.rollOutcome = function (p) {
    const kind = !this.settings.raids;
    const w = Object.assign({}, kind ? WEIGHTS_KIND : WEIGHTS);
    const hasRivals = this.activeList().some(function (q) { return q.team !== p.team; });
    if (!hasRivals) { w.teamgift = (w.teamgift || 0) + (w.raid || 0); w.raid = 0; }
    if (p.shield) { w.medium += w.shield; w.shield = 0; }
    if (p.char === 'squirrel') w.jackpot = (w.jackpot || 0) * 2.5;
    if (p.char === 'robot') { w.small += (w.coal || 0) + (w.grinch || 0) / 2; w.coal = 0; w.grinch = (w.grinch || 0) / 2; }
    let total = 0; Object.keys(w).forEach(function (k) { total += w[k]; });
    let r = this.rng() * total;
    for (const k in w) { r -= w[k]; if (r < 0) return k; }
    return 'small';
  };

  P.canEarn = function () {
    if (this.phase !== 'play' || this.paused) return false;
    if (this.event && EVENT_INFO[this.event.type].live) return false;
    if (this.isSeries()) return false;
    if (this.isParty() && this.stage !== 'earn') return false;
    return true;
  };

  // answers made just before the earn stage ended still count (on a slow school link they arrive a few seconds late)
  P.inEarnGrace = function () {
    return this.phase === 'play' && !this.paused && this.isParty() && this.stage === 'board' && !this.event && this.earnEndedAt && this.now() - this.earnEndedAt < 8000;
  };
  P.onSolved = function (p, msg) {
    if (!p || p.kicked || !(this.canEarn() || this.inEarnGrace())) return;
    const pick = msg.pick === undefined || msg.pick === null ? null : Math.max(0, Math.min(2, msg.pick | 0));
    if (p.pending && pick === null) return;
    // rate limit as a token bucket: about one answer per 0.9 s on average, but a few that arrive bundled together after a
    // slow patch on the network all count
    const now = this.now();
    const tok = Math.min(5, (p.solveTok === undefined ? 3 : p.solveTok) + (now - (p.lastSolve || 0)) / 900);
    if (tok < 1) return;
    p.solveTok = tok - 1; p.lastSolve = now;
    p.solved++;
    if (msg.correct) {
      p.correct++; p.streak++; if (p.streak > p.bestStreak) p.bestStreak = p.streak;
      let outs = [this.rollOutcome(p), this.rollOutcome(p), this.rollOutcome(p)];
      p.offers++;
      if (pick !== null) {
        // the phone showed the presents straight away and already picked one: open it now, no round trip needed
        const keep = p.pending && p.pending.kind === 'raid' ? p.pending : null;
        if (keep) outs = outs.map(function (k) { return k === 'raid' ? 'medium' : k; });
        p.pending = { kind: 'present', id: p.offers, outs: outs, base: this.base(p) };
        this.onPick(p, { idx: pick });
        if (keep) p.pending = keep;
        return;
      }
      p.pending = { kind: 'present', id: p.offers, outs: outs, base: this.base(p) };
    } else {
      p.streak = 0;
    }
    this.touch(p.pid);
  };

  P.amountFor = function (kind, base, p) {
    if (p && p.char === 'reindeer' && ['small', 'medium', 'large', 'jackpot', 'boost', 'cracker'].indexOf(kind) !== -1) return Math.round(this.amountFor0(kind, base, p) * 1.15);
    return this.amountFor0(kind, base, p);
  };
  P.amountFor0 = function (kind, base, p) {
    switch (kind) {
      case 'small': return base;
      case 'medium': return base * 2;
      case 'large': return base * 4;
      case 'jackpot': return base * 10;
      case 'boost': return Math.round(Math.max(base * 2, Math.min(p.stash * 0.25, base * 10)));
      case 'shield': return Math.round(base / 2);
      case 'cracker': return base;
      case 'teamgift': return base;
      default: return 0;
    }
  };

  P.onPick = function (p, msg) {
    if (!p || !p.pending || p.pending.kind !== 'present' || this.phase !== 'play') return;
    if (msg.id !== undefined && msg.id !== p.pending.id) return;
    const idx = Math.max(0, Math.min(2, msg.idx | 0));
    const pend = p.pending;
    const kind = pend.outs[idx];
    const base = pend.base;
    const team = this.teams[p.team];
    let text = '', amount = 0, joke = null;
    p.pending = null;
    switch (kind) {
      case 'small': case 'medium': case 'large': case 'jackpot': case 'boost':
        amount = this.amountFor(kind, base, p); p.stash += amount; text = '+' + amount + ' snowflakes!';
        if (kind === 'jackpot') { p.jackpots++; this.addFeed('💎 ' + p.name + ' hit the JACKPOT (+' + amount + ')!', p.team, 'jackpot'); }
        if (kind === 'large') this.addFeed('☃️ ' + p.name + ' found a snowdrift (+' + amount + ')', p.team, 'gift');
        break;
      case 'shield':
        amount = this.amountFor(kind, base, p); p.stash += amount; p.shield = p.char === 'elf' ? 2 : 1; text = 'Elf shield up! Your next ' + (p.shield > 1 ? '2 raids are' : 'raid is') + ' blocked. +' + amount; break;
      case 'cracker':
        amount = this.amountFor('cracker', base, p); p.stash += amount; joke = Content.JOKES[this.rand(Content.JOKES.length)]; text = '+' + amount + ' and a joke!'; break;
      case 'teamgift': {
        amount = p.char === 'santa' ? Math.round(base * 1.5) : base;
        const mates = this.teamMembers(p.team);
        const self = this;
        mates.forEach(function (m) { m.stash += amount; if (m.pid !== p.pid) self.toast(m, '🎀 ' + p.name + ' gave the whole team +' + amount + '!', 'good'); });
        p.given += amount * Math.max(0, mates.length - 1);
        text = 'Everyone on ' + team.name + ' gets +' + amount + '!';
        this.addFeed('🎀 ' + p.name + ' gave Team ' + team.name + ' +' + amount + ' each', p.team, 'gift');
        break;
      }
      case 'grinch': {
        amount = Math.round(p.stash * (p.char === 'frosty' ? 0.07 : 0.15)); p.stash -= amount; p.lost += amount; text = amount ? 'The Grinch confiscated ' + amount + '! ' + this.quip() : 'The Grinch found nothing to confiscate. Phew!';
        this.addFeed('😈 The Grinch got ' + p.name + (amount ? ' (−' + amount + ')' : ''), p.team, 'bad');
        break;
      }
      case 'coal': text = 'A lump of coal. Better luck next time!'; break;
      case 'raid':
        p.pending = { kind: 'raid', id: pend.id, deadline: this.now() + 15000, pct: this.isGolden() ? 0.3 : 0.2 };
        text = 'Choose a rival to snowball!';
        break;
    }
    p.revealId++;
    p.reveal = { id: p.revealId, idx: idx, outs: pend.outs.map(function (k) { return { kind: k, emoji: OUTCOMES[k].emoji, label: OUTCOMES[k].label }; }), kind: kind, text: text, amount: amount, joke: joke };
    this.touch(p.pid);
    this.hostDirty = true;
  };

  P.raidTargets = function (p) {
    const self = this;
    return this.activeList().filter(function (q) { return q.team !== p.team; }).sort(function (a, b) { return b.stash - a.stash; }).slice(0, 24).map(function (q) {
      return { pid: q.pid, name: q.name, char: q.char, team: q.team, stash: q.stash, emblem: self.teams[q.team].emblem };
    });
  };

  P.onRaid = function (p, msg) {
    if (!p || !p.pending || p.pending.kind !== 'raid') return;
    const target = this.players[msg.target];
    if (!target || target.kicked || target.team === p.team) return;
    this.doRaid(p, target);
  };

  P.doRaid = function (p, target) {
    const pct = (p.pending ? p.pending.pct : 0.2) + (p.char === 'fox' ? 0.05 : 0);
    p.pending = null;
    p.raids++;
    let text;
    if (!target.shield && target.char === 'penguin' && this.rng() < 0.3) {
      text = target.name + ' slid out of the way! 🐧 (Penguin dodge)';
      this.toast(target, '🐧 You slipped away from ' + p.name + '\'s snowball!', 'good');
      this.addFeed('🐧 ' + target.name + ' dodged ' + p.name + '\'s snowball!', target.team, 'block');
    } else if (target.shield) {
      target.shield = Math.max(0, (target.shield === true ? 1 : target.shield) - 1);
      text = target.name + '\'s elf shield blocked your snowball!';
      this.toast(target, '🛡️ Your elf shield blocked a snowball from ' + p.name + '!', 'good');
      this.addFeed('🛡️ ' + target.name + ' blocked ' + p.name + '\'s snowball!', target.team, 'block');
    } else {
      const amt = Math.round(target.stash * pct);
      target.stash -= amt; target.lost += amt; p.stash += amt; p.stolen += amt;
      text = amt ? 'SPLAT! You stole ' + amt + ' from ' + target.name + '!' : 'SPLAT! ' + target.name + ' had nothing to steal…';
      this.toast(target, '⚪ SPLAT! ' + p.name + ' (' + this.teams[p.team].name + ') stole ' + amt + ' from you!', 'bad');
      this.addFeed('⚪ ' + p.name + ' snowballed ' + target.name + (amt ? ' for ' + amt : '') + '!', p.team, 'raid');
    }
    p.reveal = Object.assign({}, p.reveal || {}, { id: ++p.revealId, kind: 'raidResult', text: text, outs: null, joke: null });
    this.touch(p.pid); this.touch(target.pid);
  };

  // ---------- team games (events) ----------
  P.teamsWithPlayers = function (onlineOnly) {
    const self = this;
    return this.teams.filter(function (t) { return (onlineOnly ? self.onlineMembers(t.id) : self.teamMembers(t.id)).length > 0; }).map(function (t) { return t.id; });
  };
  P.baubleNeed = function (tid) { return Math.max(12, this.onlineMembers(tid).length * 5); };

  P.startEvent = function (type, internal) {
    if (this.phase !== 'play' || this.paused) return false;
    if (!EVENT_INFO[type]) return false;
    if (this.isParty() && !internal && this.stage !== 'earn') return false;
    if (this.isSeries() && !internal) {
      // teacher picks the next game during the gap
      if (this.stage !== 'gap' || type === 'blizzard' || this.event) return false;
      return this.startSeriesGame(type);
    }
    if (type === 'blizzard') {
      this.blizzardUntil = this.now() + BLIZZARD_MS;
      this.addFeed('🌨️ BLIZZARD BONUS! Double presents for 40 seconds!', null, 'event');
      this.touchAll();
      return true;
    }
    if (this.event) return false;
    const now = this.now();
    const self = this;
    const e = { type: type, phase: 'intro', phaseEnds: now + INTRO_MS, startedAt: now, progress: 0, target: 0, result: null, liveDur: EVENT_INFO[type].live };
    if (type === 'grinch') e.target = Math.max(40, this.activeList().filter(function (p) { return p.online; }).length * 35);
    if (type === 'drop') e.goDelay = 1500 + this.rand(2500);
    if (type === 'build') {
      e.targets = {}; e.prog = {}; e.finished = [];
      this.teamsWithPlayers(true).forEach(function (tid) { e.targets[tid] = Math.max(20, self.onlineMembers(tid).length * 28); e.prog[tid] = 0; });
    }
    if (type === 'freeze') {
      e.segs = []; let total = 0, green = true;
      while (total < e.liveDur) { const d = green ? 1500 + this.rand(2000) : 1000 + this.rand(1500); e.segs.push(d); total += d; green = !green; }
    }
    if (type === 'bauble') {
      const ts = this.teamsWithPlayers(true);
      e.holder = ts.length ? ts[this.rand(ts.length)] : 0;
      e.need = this.baubleNeed(e.holder); e.passes = 0; e.lastThrower = null;
      e.liveDur = 18000 + this.rand(10000);
    }
    e.seed = 1 + this.rand(2000000000);
    if (type === 'minds') { const qs = Content.shuffle(this.rng, Content.OPINIONS.map(function (_, i) { return i; })); e.qs = qs.slice(0, MINDS_Q); }
    this.event = e;
    this.activeList().forEach(function (p) { p.taps = 0; p.redTaps = 0; p.tapTotal = 0; p.grabMs = null; p.gscore = 0; p.gpicks = []; });
    this.eventCount++;
    this.addFeed(EVENT_INFO[type].emoji + ' ' + EVENT_INFO[type].name, null, 'event');
    this.touchAll();
    return true;
  };

  // Freeze! light at a moment (ms since live started): true = green
  function freezeGreen(segs, t) {
    let acc = 0;
    for (let i = 0; i < segs.length; i++) { acc += segs[i]; if (t < acc) return i % 2 === 0; }
    return false;
  }

  P.onTap = function (p, msg) {
    const e = this.event;
    if (!p || p.kicked || !e || e.phase !== 'live' || !TAP_GAMES[e.type]) return;
    if (e.type === 'bauble' && p.team !== e.holder) return;
    if (e.type === 'build' && (!e.targets[p.team] || e.finished.indexOf(p.team) !== -1)) return;
    const elapsed = Math.min(e.liveDur || 1e9, Math.max(0, this.now() - e.liveAt));
    const cap = Math.ceil(16 * (elapsed / 1000 + 1));
    const n = Math.max(0, Math.min(40, msg.n | 0));
    const add = Math.max(0, Math.min(n, cap - p.tapTotal));
    if (!add) return;
    p.tapTotal += add;
    this.hostDirty = true;
    if (e.type === 'freeze') {
      const red = Math.max(0, Math.min(add, msg.red | 0));
      p.redTaps += red; p.taps += add - red;
    } else if (e.type === 'bauble') {
      p.taps += add; e.progress += add;
      if (e.progress >= e.need) this.passBauble(p);
    } else if (e.type === 'build') {
      p.taps += add; e.prog[p.team] += add;
      if (e.prog[p.team] >= e.targets[p.team]) {
        e.finished.push(p.team);
        this.addFeed('⛄ Team ' + this.teams[p.team].name + ' finished their snowman ' + (['first!', 'second!', 'third!'][e.finished.length - 1] || 'too!'), p.team, 'event');
        this.touchAll();
        if (e.finished.length >= Object.keys(e.targets).length) this.endEventLive();
      }
    } else {
      p.taps += add;
      if (e.type === 'grinch') { e.progress += add; if (e.progress >= e.target) this.endEventLive(); }
    }
  };

  P.onScore = function (p, msg) {
    const e = this.event;
    if (!p || p.kicked || !e || !EVENT_INFO[e.type].scored) return;
    if (e.phase !== 'live' && !(e.phase === 'result' && this.now() - (e.phaseEnds - RESULT_MS) < 800)) return;
    if (e.type === 'minds') {
      if (!Array.isArray(msg.picks)) return;
      p.gpicks = msg.picks.slice(0, MINDS_Q).map(function (x) { return (x === null || x === undefined) ? null : Math.max(0, Math.min(3, x | 0)); });
    } else {
      const v = Number(msg.v);
      if (!Number.isFinite(v)) return;
      p.gscore = Math.max(0, Math.min(EVENT_INFO[e.type].scored, Math.round(v)));
    }
    this.hostDirty = true;
  };
  P.mindsTeam = function (tid) {
    const e = this.event, m = this.onlineMembers(tid);
    if (!m.length) return null;
    let total = 0; const per = [];
    for (let q = 0; q < MINDS_Q; q++) {
      const counts = [0, 0, 0, 0];
      m.forEach(function (p) { const c = p.gpicks && p.gpicks[q]; if (c !== null && c !== undefined) counts[c]++; });
      const best = Math.max.apply(null, counts);
      const share = best / m.length;
      total += share; per.push({ pick: counts.indexOf(best), share: share });
    }
    return { score: total, per: per };
  };

  P.passBauble = function (p) {
    const e = this.event;
    const others = this.teamsWithPlayers(true).filter(function (t) { return t !== e.holder; });
    e.progress = 0;
    if (!others.length) return;
    const from = e.holder;
    e.holder = others[this.rand(others.length)];
    e.need = this.baubleNeed(e.holder);
    e.passes++; e.lastThrower = p.name; e.lastFrom = from;
    this.touchAll();
  };

  P.onGrab = function (p, msg) {
    const e = this.event;
    if (!p || p.kicked || !e || e.type !== 'drop' || e.phase !== 'live' || p.grabMs !== null) return;
    if (msg.early) { p.grabMs = -1; this.touch(p.pid); return; }
    const ms = Number(msg.ms);
    p.grabMs = Number.isFinite(ms) ? Math.max(120, Math.min(5000, Math.round(ms))) : 5000;
    this.touch(p.pid); this.hostDirty = true;
  };

  P.eventBase = function () {
    const act = this.activeList();
    const avg = act.length ? act.reduce(function (s, p) { return s + p.stash; }, 0) / act.length : 0;
    return Math.round((60 + avg * 0.15) * (this.isGolden() ? 1.5 : 1));
  };

  // rank teams by a score function; award prizes per member
  P.awardTeams = function (ranked, eb, label, result) {
    const self = this, prize = [2, 1, 0.4];
    ranked.forEach(function (t, i) {
      const amt = Math.round(eb * (prize[i] !== undefined ? prize[i] : 0.3));
      self.teamMembers(t.id).forEach(function (p) { p.stash += amt; self.toast(p, (i === 0 ? '🏆 Your team won ' + label + '! +' : '❄️ ' + label + ': ' + ordinal(i + 1) + ' place, +') + amt, i === 0 ? 'good' : 'info'); });
      result.lines.push({ team: t.id, text: self.teams[t.id].emblem + ' ' + self.teams[t.id].name + ' — ' + t.text + ' (+' + amt + ' each)' });
    });
    if (ranked.length) { result.winners.push(ranked[0].id); result.winTeam = ranked[0].id; }
    result.groups = ranked.map(function (t) { return [t.id]; });
  };
  function ordinal(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }

  P.endEventLive = function () {
    const e = this.event; if (!e || e.phase !== 'live') return;
    const self = this, eb = this.eventBase();
    const act = this.activeList();
    const result = { lines: [], winners: [], winTeam: null };
    const onlineAvg = function (tid, fn) {
      const m = act.filter(function (p) { return p.team === tid && p.online; });
      return m.length ? m.reduce(function (s, p) { return s + fn(p); }, 0) / m.length : null;
    };
    if (e.type === 'snowball') {
      const ranked = this.teams.map(function (t) { const a = onlineAvg(t.id, function (p) { return p.taps; }); return { id: t.id, v: a }; })
        .filter(function (t) { return t.v !== null; }).sort(function (a, b) { return b.v - a.v; })
        .map(function (t) { return { id: t.id, text: (Math.round(t.v * 10) / 10) + ' taps each' }; });
      this.awardTeams(ranked, eb, 'the Snowball Fight', result);
    } else if (e.type === 'build') {
      const ids = Object.keys(e.targets).map(Number);
      const ranked = e.finished.map(function (id, i) { return { id: id, text: 'built ' + ordinal(i + 1) + '!' }; })
        .concat(ids.filter(function (id) { return e.finished.indexOf(id) === -1; }).sort(function (a, b) { return e.prog[b] / e.targets[b] - e.prog[a] / e.targets[a]; })
          .map(function (id) { return { id: id, text: Math.round(Math.min(1, e.prog[id] / e.targets[id]) * 100) + '% built' }; }));
      this.awardTeams(ranked, eb, 'the Snowman Build-Off', result);
    } else if (e.type === 'freeze') {
      const ranked = this.teams.map(function (t) { return { id: t.id, v: onlineAvg(t.id, function (p) { return p.taps - 3 * p.redTaps; }), red: onlineAvg(t.id, function (p) { return p.redTaps; }) }; })
        .filter(function (t) { return t.v !== null; }).sort(function (a, b) { return b.v - a.v; })
        .map(function (t) { return { id: t.id, text: (Math.round(t.v * 10) / 10) + ' points each (' + (Math.round(t.red * 10) / 10) + ' red taps)' }; });
      this.awardTeams(ranked, eb, 'Freeze!', result);
    } else if (e.type === 'bauble') {
      const holder = e.holder;
      const loserName = this.teams[holder].name;
      const safeAmt = Math.round(eb * 0.6);
      this.teamMembers(holder).forEach(function (p) {
        if (self.settings.raids) { const l = Math.round(p.stash * 0.12); p.stash -= l; p.lost += l; self.toast(p, '💥 POP! Your team was holding the bauble (−' + l + ')', 'bad'); }
        else self.toast(p, '💥 POP! Your team was holding the bauble — no prize this time', 'bad');
      });
      const safe = this.teamsWithPlayers(false).filter(function (t) { return t !== holder; });
      safe.forEach(function (tid) { self.teamMembers(tid).forEach(function (p) { p.stash += safeAmt; self.toast(p, '😅 Your team dodged the bauble! +' + safeAmt, 'good'); }); });
      result.lines.push({ team: holder, text: '💥 Team ' + loserName + ' was left holding the bauble!' + (this.settings.raids ? ' (−12% each)' : '') });
      if (safe.length) result.lines.push({ text: 'Everyone else gets +' + safeAmt + ' each · ' + e.passes + ' throws' });
      result.loser = holder;
      result.winners = safe;
      result.groups = safe.length ? [safe, [holder]] : [[holder]];
      this.addFeed('💥 The Hot Bauble popped on Team ' + loserName + '!', holder, 'bad');
    } else if (e.type === 'grinch') {
      const ok = e.progress >= e.target;
      result.success = ok;
      if (ok) {
        act.forEach(function (p) { p.stash += eb; self.toast(p, '🎉 The Grinch ran away! Everyone +' + eb, 'good'); });
        result.lines.push({ text: 'The Grinch fled! Everyone gets +' + eb });
        this.addFeed('🎉 The school chased the Grinch away!', null, 'event');
      } else {
        act.forEach(function (p) { const l = Math.round(p.stash * 0.1); p.stash -= l; p.lost += l; self.toast(p, '😈 The Grinch escaped with 10% of your stash (−' + l + ')', 'bad'); });
        result.lines.push({ text: 'The Grinch escaped with 10% of everyone\'s snowflakes!' });
        this.addFeed('😈 The Grinch got away with everyone\'s snowflakes!', null, 'bad');
      }
    } else if (EVENT_INFO[e.type].scored) {
      const info = EVENT_INFO[e.type];
      let ranked;
      if (e.type === 'minds') {
        ranked = this.teams.map(function (t) { const r = self.mindsTeam(t.id); return r ? { id: t.id, v: r.score, r: r } : null; }).filter(Boolean)
          .sort(function (a, b) { return b.v - a.v; })
          .map(function (t) { return { id: t.id, text: Math.round(t.v / MINDS_Q * 100) + '% in agreement' }; });
        result.minds = e.qs.map(function (qi, q) { const o = Content.OPINIONS[qi]; return { q: o[0], picks: self.teams.map(function (t) { const r = self.mindsTeam(t.id); return r ? { team: t.id, pick: o[1][r.per[q].pick], share: Math.round(r.per[q].share * 100) } : null; }).filter(Boolean) }; });
      } else {
        ranked = this.teams.map(function (t) { return { id: t.id, v: onlineAvg(t.id, function (p) { return p.gscore || 0; }) }; })
          .filter(function (t) { return t.v !== null; }).sort(function (a, b) { return b.v - a.v; })
          .map(function (t) { return { id: t.id, text: (Math.round(t.v * 10) / 10) + ' points each' }; });
        const best = act.filter(function (p) { return p.gscore > 0; }).sort(function (a, b) { return b.gscore - a.gscore; })[0];
        if (best) result.mvp = { name: best.name, team: best.team, score: best.gscore };
      }
      this.awardTeams(ranked, eb, info.name.replace('!', ''), result);
      if (result.mvp) result.lines.push({ team: result.mvp.team, text: '⭐ Top player: ' + result.mvp.name + ' (' + result.mvp.score + ')' });
      if (!result.lines.length) result.lines.push({ text: 'Nobody played this one — no prizes!' });
    } else if (e.type === 'drop') {
      const grabbers = act.filter(function (p) { return p.grabMs !== null && p.grabMs > 0; }).sort(function (a, b) { return a.grabMs - b.grabMs; });
      const prize = [3, 2, 1.5, 1, 1];
      grabbers.slice(0, 5).forEach(function (p, i) {
        const amt = Math.round(eb * prize[i]); p.stash += amt;
        self.toast(p, '🎁 You grabbed present #' + (i + 1) + ' in ' + p.grabMs + 'ms! +' + amt, 'good');
        result.lines.push({ team: p.team, text: (i + 1) + '. ' + p.name + ' — ' + p.grabMs + 'ms (+' + amt + ')' });
        result.winners.push(p.pid);
      });
      if (grabbers[0]) { result.winTeam = grabbers[0].team; this.addFeed('🎁 ' + grabbers[0].name + ' grabbed the first present in ' + grabbers[0].grabMs + 'ms!', grabbers[0].team, 'event'); }
      if (!grabbers.length) result.lines.push({ text: 'Nobody grabbed a present!' });
      const bestT = {}; grabbers.forEach(function (p) { if (bestT[p.team] === undefined) bestT[p.team] = p.grabMs; });
      result.groups = this.teamsWithPlayers(false).slice().sort(function (a, b) { const x = bestT[a] === undefined ? 1e9 : bestT[a], y = bestT[b] === undefined ? 1e9 : bestT[b]; return x - y; }).map(function (t) { return [t]; });
    }
    if (result.winTeam !== null && result.winTeam !== undefined) {
      this.stats(result.winTeam).games++;
      if (e.type !== 'drop') this.addFeed('🏆 Team ' + this.teams[result.winTeam].name + ' won ' + EVENT_INFO[e.type].name.replace('!', ''), result.winTeam, 'event');
    }
    act.forEach(function (p) { p.perf = self.perfOf(e, p); });
    if (this.isSeries()) this.applySeries(e, result);
    e.result = result;
    e.phase = 'result';
    e.phaseEnds = this.now() + RESULT_MS;
    this.touchAll();
  };

  // ---------- party board ----------
  P.initBoard = function () {
    const self = this;
    let id = this.settings.board;
    const ids = Object.keys(BOARDS);
    if (!BOARDS[id]) id = ids[this.rand(ids.length)];
    this.board = { id: id, name: BOARDS[id].name, spaces: BOARDS[id].spaces.slice(), pos: {}, star: 0 };
    this.teams.forEach(function (t) { self.board.pos[t.id] = 0; });
    this.board.star = this.pickStarSpace(0);
  };
  P.pickStarSpace = function (avoid) {
    const sp = this.board.spaces, n = sp.length, cands = [];
    for (let i = 1; i < n; i++) {
      const d = Math.min(Math.abs(i - avoid), n - Math.abs(i - avoid));
      if (sp[i] !== 'sleigh' && d >= 6) cands.push(i);
    }
    return cands[this.rand(cands.length)];
  };
  P.starEach = function () { const c = 150 + 50 * Math.max(1, this.round); return this.card === 'sale' ? Math.round(c / 2) : c; };
  P.starCost = function (tid) { return this.starEach() * Math.max(1, this.teamMembers(tid).length); };
  P.cardOn = function (id) { return this.settings.cards !== false && this.card === id; };
  P.drawCard = function () {
    this.card = null;
    if (this.settings.cards === false || this.round < 2) return;
    const self = this;
    if (!this.cardBag || !this.cardBag.length) this.cardBag = Content.shuffle(this.rng, Object.keys(CARDS).filter(function (k) { return !CARDS[k].raids || self.settings.raids; }));
    this.card = this.cardBag.shift();
    const c = CARDS[this.card];
    this.addFeed('🃏 Round card: ' + c.emoji + ' ' + c.name + ' — ' + c.desc, null, 'event');
  };
  P.boardBase = function () { return 40 + 10 * Math.max(1, this.round); };

  P.startEarn = function () {
    this.stage = 'earn';
    this.stageEnds = this.now() + this.settings.earnSec * 1000;
    this.turn = null;
    if (this.blizzardNext) { this.blizzardNext = false; this.blizzardUntil = this.now() + BLIZZARD_MS; this.addFeed('🌨️ BLIZZARD! Double presents this round!', null, 'event'); }
    if (this.round === this.settings.rounds && this.settings.rounds > 1) this.addFeed('⭐ FINAL ROUND! Every present is worth double!', null, 'event');
    else if (this.isLastChance() && this.round === this.settings.rounds - 2) this.addFeed('🔥 LAST 3 ROUNDS! Board spaces are worth double!', null, 'event');
    else this.addFeed('🎄 Round ' + this.round + ' of ' + this.settings.rounds + ' — earn snowflakes!', null, 'event');
    this.drawCard();
    this.touchAll();
  };
  P.startBoard = function () {
    this.stage = 'board'; this.earnEndedAt = this.now();
    this.turnOrder = this.teamsWithPlayers(false);
    this.turnIdx = 0;
    this.activeList().forEach(function (p) { if (p.pending && p.pending.kind === 'raid') p.pending.deadline = 0; });
    if (!this.turnOrder.length) { this.startMinigame(); return; }
    this.beginTurn();
  };
  P.beginTurn = function () {
    const tid = this.turnOrder[this.turnIdx];
    const st = this.stats(tid);
    const pool = this.onlineMembers(tid).length ? this.onlineMembers(tid) : this.teamMembers(tid);
    const cap = pool.length ? pool[st.capIdx % pool.length] : null;
    st.capIdx++;
    this.turn = { team: tid, captain: cap ? cap.pid : null, captainName: cap ? cap.name : 'Santa', sub: 'roll', ends: this.now() + ROLL_MS, startAt: this.now(), dice: null, path: [], from: this.board.pos[tid], text: '', star: null, auto: false, cheer: 0, jinx: 0, hy: {} };
    if (cap) this.toast(cap, '🎲 You\'re the captain! Roll the dice for Team ' + this.teams[tid].name + '!', 'good');
    this.touchAll();
  };
  P.onRoll = function (p, msg) {
    const t = this.turn;
    if (!p || !t || this.stage !== 'board' || t.sub !== 'roll' || this.paused) return;
    if (p.pid !== t.captain) return;
    const items = this.stats(t.team).items;
    const item = msg && typeof msg.item === 'string' && items.indexOf(msg.item) !== -1 ? msg.item : null;
    if (item) items.splice(items.indexOf(item), 1);
    this.startHype(false, item);
  };
  // ---- Cheer & Jinx: while the dice spin, teammates cheer (+) and every other team jinxes (−) ----
  P.hypeOn = function () { return this.settings.hype !== false; };
  P.startHype = function (auto, item) {
    const t = this.turn;
    if (!this.hypeOn() || item === 'warp') { this.doRoll(auto, item); return; }
    t.sub = 'hype'; t.auto = auto; t.pitem = item || null; t.ends = this.now() + HYPE_MS;
    this.touchAll();
  };
  P.onHype = function (p, msg) {
    const t = this.turn;
    if (!p || p.kicked || !t || this.stage !== 'board' || this.paused || !this.hypeOn()) return;
    if (t.sub !== 'roll' && t.sub !== 'hype') return;
    const now = this.now(), el = Math.max(0, now - t.startAt);
    const have = t.hy[p.pid] || 0, cap = Math.ceil(14 * (el / 1000 + 1));
    const add = Math.max(0, Math.min(Math.max(0, Math.min(40, msg.n | 0)), cap - have));
    if (!add) return;
    t.hy[p.pid] = have + add;
    if (p.team === t.team) t.cheer += add; else t.jinx += add;
    this.hostDirty = true;
    if (now - (this.liveTouch || 0) > 450) { this.liveTouch = now; this.touchAll(); }
  };
  P.hypeStats = function () {
    const t = this.turn, tid = t.team, self = this;
    const cheerN = Math.max(1, this.onlineMembers(tid).length);
    const jinxN = Math.max(1, this.activeList().filter(function (p) { return p.online && p.team !== tid && self.teamMembers(p.team).length; }).length);
    const c = t.cheer / cheerN, j = t.jinx / jinxN, d = c - j;
    let b = d >= 18 ? 2 : d >= 7 ? 1 : d <= -18 ? -2 : d <= -7 ? -1 : 0;
    if (this.cardOn('megahype')) b *= 2;
    return { cheer: Math.round(c * 10) / 10, jinx: Math.round(j * 10) / 10, bonus: b };
  };
  P.doRoll = function (auto, item) {
    const t = this.turn, SP = this.board.spaces, n = SP.length, self = this;
    t.item = item || null;
    const turbo = !item && this.cardOn('turbo');
    if (item === 'double' || turbo) { t.dice2 = [1 + this.rand(6), 1 + this.rand(6)]; t.dice = t.dice2[0] + t.dice2[1]; }
    else if (item === 'golden') { t.dice = 1 + this.rand(6) + 4; }
    else if (item === 'warp') { t.dice = Math.max(1, (this.board.star - 1 - t.from + n) % n) || n - 1; }
    else t.dice = 1 + this.rand(6);
    t.base = t.dice; t.hype = 0; t.under = 0;
    if (item !== 'warp') {
      if (this.hypeOn()) { const hs = this.hypeStats(); t.hype = hs.bonus; t.cheerAvg = hs.cheer; t.jinxAvg = hs.jinx; }
      if (this.cardOn('underdog')) {
        const st = this.standings().filter(function (x) { return self.teamMembers(x.id).length; });
        const me = st.find(function (x) { return x.id === t.team; });
        if (me && st.length > 1 && me.rank > Math.ceil(st.length / 2)) t.under = 3;
      }
      t.dice = Math.max(1, t.base + t.hype + t.under);
    }
    t.auto = auto;
    const dir = this.cardOn('reverse') && item !== 'warp' ? -1 : 1;
    t.dir = dir;
    const path = [];
    let pos = t.from;
    for (let i = 0; i < t.dice; i++) { pos = (pos + dir + n) % n; path.push(pos); }
    if (SP[pos] === 'sleigh') { t.boost = true; for (let i = 0; i < 3; i++) { pos = (pos + dir + n) % n; path.push(pos); } }
    t.path = path; t.to = pos;
    t.sub = 'move'; t.moveStart = this.now(); t.ends = this.now() + 700 + path.length * STEP_MS;
    const extra = (t.hype ? (t.hype > 0 ? ' 📣+' : ' 🧊') + t.hype : '') + (t.under ? ' 🐢+' + t.under : '');
    this.addFeed((item ? ITEMS[item].emoji + ' ' + ITEMS[item].name + '! ' : '🎲 ') + t.captainName + (item === 'warp' ? ' flew' : ' rolled ' + (t.dice2 ? t.dice2.join('+') : t.base) + (extra ? extra + ' = ' + t.dice : '')) + ' for Team ' + this.teams[t.team].name + (dir < 0 ? ' (backwards!)' : '') + (auto ? ' (auto)' : ''), t.team, 'info');
    this.touchAll();
  };
  P.payFromTeam = function (tid, cost) {
    const m = this.teamMembers(tid), bank = this.teamScore(tid);
    if (bank < cost || !m.length) return false;
    let paid = 0;
    m.forEach(function (p) { const share = Math.floor(cost * p.stash / bank); p.stash -= share; paid += share; });
    let rest = cost - paid;
    m.slice().sort(function (a, b) { return b.stash - a.stash; }).forEach(function (p) { const take = Math.min(rest, p.stash); p.stash -= take; rest -= take; });
    return true;
  };
  P.land = function () {
    const t = this.turn, tid = t.team, team = this.teams[tid], self = this;
    const B = this.boardBase() * (this.isLastChance() ? 2 : 1);
    const members = this.teamMembers(tid);
    this.board.pos[tid] = t.to;
    const lines = [];
    // Star: passing or landing on it
    if (t.path.indexOf(this.board.star) !== -1) {
      const cost = this.starCost(tid);
      if (this.payFromTeam(tid, cost)) {
        this.stats(tid).stars++;
        t.star = 'bought';
        lines.push('⭐ Bought a STAR for ' + cost + '!');
        this.addFeed('⭐ Team ' + team.name + ' bought a STAR!', tid, 'jackpot');
        members.forEach(function (p) { self.toast(p, '⭐ Your team got a STAR!', 'good'); });
        this.board.star = this.pickStarSpace(this.board.star);
      } else {
        t.star = 'short';
        lines.push('⭐ Needed ' + cost + ' for a star — not enough!');
      }
    }
    if (t.boost) lines.push('🛷 Sleigh boost! +3 spaces');
    const SP = this.board.spaces, sp = SP[t.to];
    t.space = sp;
    if (sp === 'shop') {
      const st = this.stats(tid), keys = Object.keys(ITEMS);
      if (st.items.length < 2) {
        const it = keys[this.rand(keys.length)]; st.items.push(it);
        lines.push('🏪 Elf Shop! Got a ' + ITEMS[it].emoji + ' ' + ITEMS[it].name + ' (' + ITEMS[it].desc + ')');
        members.forEach(function (p) { self.toast(p, '🏪 Your team got a ' + ITEMS[it].name + '! Your captain can use it on a roll.', 'good'); });
      } else { members.forEach(function (p) { p.stash += B; }); lines.push('🏪 Shop\'s bag is full! +' + B + ' each instead'); }
    } else if (sp === 'swap') {
      const others = this.teamsWithPlayers(false).filter(function (x) { return x !== tid; });
      if (others.length) {
        const o = others[this.rand(others.length)], op = this.board.pos[o];
        this.board.pos[o] = t.to; this.board.pos[tid] = op; t.warp = op;
        lines.push('🔀 Snow Globe! Swapped places with Team ' + this.teams[o].name + '!');
        this.addFeed('🔀 Team ' + team.name + ' swapped places with Team ' + this.teams[o].name + '!', tid, 'event');
      } else lines.push('🔀 Nobody to swap with!');
    } else if (sp === 'party') {
      const r = this.rand(3);
      if (r === 0) { const a = Math.round(B / 2); this.activeList().forEach(function (p) { p.stash += a; }); lines.push('🎉 Christmas party! EVERYONE gets +' + a); }
      else if (r === 1) { const a = B * 2; members.forEach(function (p) { p.stash += a; }); this.blizzardNext = true; lines.push('🎉 Party bonus +' + a + ' each, and a Blizzard next round!'); }
      else { this.board.star = (t.to + 3) % SP.length; if (SP[this.board.star] === 'sleigh') this.board.star = (this.board.star + 1) % SP.length; lines.push('🎉 Star shuffle! The ⭐ moved just ahead of you!'); }
    } else if (sp === 'blue' || sp === 'start' || sp === 'sleigh') {
      const a = this.cardOn('gifts') ? B * 3 : B;
      members.forEach(function (p) { p.stash += a; });
      lines.push('❄️ +' + a + ' each' + (a !== B ? ' (Gift Rain ×3!)' : ''));
    } else if (sp === 'thief') {
      const victims = this.teamsWithPlayers(false).filter(function (x) { return x !== tid && self.stats(x).stars > 0; }).sort(function (a, b) { return self.stats(b).stars - self.stats(a).stars; });
      if (!this.settings.raids) { members.forEach(function (p) { p.stash += B; }); lines.push('🦹 The Star Thief is on holiday — +' + B + ' each'); }
      else if (!victims.length) { const a = B * 2; members.forEach(function (p) { p.stash += a; }); lines.push('🦹 No stars to steal yet — the thief tips you +' + a + ' each'); }
      else {
        const v = victims[0], cost = Math.round(this.starCost(tid) * 0.6);
        if (this.payFromTeam(tid, cost)) {
          this.stats(v).stars--; this.stats(tid).stars++; t.star = 'stolen';
          lines.push('🦹 STAR THIEF! Paid ' + cost + ' and stole a ⭐ from Team ' + this.teams[v].name + '!');
          this.addFeed('🦹 Team ' + team.name + ' STOLE a star from Team ' + this.teams[v].name + '!', tid, 'jackpot');
          members.forEach(function (p) { self.toast(p, '🦹 Your team stole a STAR!', 'good'); });
          this.teamMembers(v).forEach(function (p) { self.toast(p, '🦹 The Star Thief took one of your team\'s stars!', 'bad'); });
        } else lines.push('🦹 The Star Thief wants ' + cost + ' to steal a star — not enough!');
      }
    } else if (sp === 'gift') {
      const a = Math.round(B * 2.5);
      members.forEach(function (p) { p.stash += a; self.toast(p, '🎁 Gift space! +' + a, 'good'); });
      lines.push('🎁 Gift space! +' + a + ' each');
    } else if (sp === 'red') {
      if (this.settings.raids) {
        const pct = this.cardOn('grinchy') ? 0.2 : 0.1;
        members.forEach(function (p) { const l = Math.round(p.stash * (p.char === 'frosty' ? pct / 2 : pct)); p.stash -= l; p.lost += l; });
        lines.push('😈 Grinch space! −' + Math.round(pct * 100) + '% each. ' + this.quip());
        members.forEach(function (p) { self.toast(p, '😈 Grinch space! Your team lost ' + Math.round(pct * 100) + '%', 'bad'); });
      } else lines.push('😴 Grinch space… but he\'s busy marking coursework!');
    } else if (sp === 'lucky') {
      let r = this.rand(100);
      if (r < 8) { this.stats(tid).stars++; members.forEach(function (p) { self.toast(p, '⭐ FREE STAR for your team!', 'good'); }); lines.push('❓ LUCKY! A FREE STAR! ⭐'); this.addFeed('❓⭐ Team ' + team.name + ' found a FREE STAR!', tid, 'jackpot'); }
      else if (r < 35) { const a = B * 3; members.forEach(function (p) { p.stash += a; }); lines.push('❓ Lucky jackpot! +' + a + ' each'); }
      else if (r < 55 && this.settings.raids) {
        const rivals = this.teamsWithPlayers(false).filter(function (x) { return x !== tid; });
        if (rivals.length && members.length) {
          const rich = rivals.sort(function (a, b) { return self.teamScore(b) - self.teamScore(a); })[0];
          let pot = 0; this.teamMembers(rich).forEach(function (p) { const l = Math.round(p.stash * 0.1); p.stash -= l; p.lost += l; pot += l; });
          const each = Math.floor(pot / members.length); members.forEach(function (p) { p.stash += each; });
          lines.push('❓ Snowball ambush! Stole ' + pot + ' from Team ' + this.teams[rich].name);
          this.addFeed('❓ Team ' + team.name + ' ambushed Team ' + this.teams[rich].name + ' for ' + pot + '!', tid, 'raid');
        } else { const a = B * 2; members.forEach(function (p) { p.stash += a; }); lines.push('❓ +' + a + ' each'); }
      } else if (r < 75) {
        const target = (this.board.star - 1 + SP.length) % SP.length;
        this.board.pos[tid] = target; t.warp = target;
        lines.push('❓ Reindeer express! Flown next to the Star!');
      } else { this.blizzardNext = true; lines.push('❓ Blizzard! Double presents for everyone next round'); }
    }
    // Snowball Duel: sharing a space (or next to one on Duel Day) with another team
    if (this.settings.duels !== false && this.onlineMembers(tid).length) {
      const me = this.board.pos[tid], n = SP.length, reach = this.cardOn('duels') ? 1 : 0;
      const opp = this.teamsWithPlayers(true).filter(function (x) { if (x === tid) return false; const d = Math.abs(self.board.pos[x] - me); return Math.min(d, n - d) <= reach; });
      if (opp.length) { t.duelWith = opp[this.rand(opp.length)]; lines.push('⚔️ Team ' + this.teams[t.duelWith].name + ' is right there — SNOWBALL DUEL!'); }
    }
    if (this.cardOn('runaway') && t.star !== 'bought') { this.board.star = this.pickStarSpace(this.board.star); lines.push('💨 The Star ran off to a new space!'); }
    t.lines = lines;
    t.sub = 'land'; t.ends = this.now() + LAND_MS;
    this.touchAll();
  };
  // ---- Snowball Duel: both teams mash THROW; best average per pupil wins ----
  P.startDuel = function () {
    const t = this.turn, now = this.now(), a = t.team, b = t.duelWith;
    t.duel = { a: a, b: b, live: now + DUEL_READY_MS, ends: now + DUEL_READY_MS + DUEL_MS, sa: 0, sb: 0, taps: {} };
    t.sub = 'duel'; t.ends = t.duel.ends;
    this.addFeed('⚔️ SNOWBALL DUEL! Team ' + this.teams[a].name + ' vs Team ' + this.teams[b].name + '!', a, 'event');
    const self = this;
    this.teamMembers(a).concat(this.teamMembers(b)).forEach(function (p) { self.toast(p, '⚔️ DUEL! Get ready to THROW!', 'good'); });
    this.touchAll();
  };
  P.onDuel = function (p, msg) {
    const t = this.turn;
    if (!p || p.kicked || !t || t.sub !== 'duel' || this.paused) return;
    const d = t.duel, now = this.now();
    if (now < d.live || now >= d.ends || (p.team !== d.a && p.team !== d.b)) return;
    const have = d.taps[p.pid] || 0, cap = Math.ceil(16 * ((now - d.live) / 1000 + 1));
    const add = Math.max(0, Math.min(Math.max(0, Math.min(40, msg.n | 0)), cap - have));
    if (!add) return;
    d.taps[p.pid] = have + add;
    if (p.team === d.a) d.sa += add; else d.sb += add;
    this.hostDirty = true;
    if (now - (this.liveTouch || 0) > 450) { this.liveTouch = now; this.touchAll(); }
  };
  P.duelAvgs = function () {
    const d = this.turn.duel;
    return [Math.round(d.sa / Math.max(1, this.onlineMembers(d.a).length) * 10) / 10, Math.round(d.sb / Math.max(1, this.onlineMembers(d.b).length) * 10) / 10];
  };
  P.resolveDuel = function () {
    const t = this.turn, d = t.duel, av = this.duelAvgs(), self = this;
    const aWins = av[0] > av[1] || (av[0] === av[1] && this.rng() < 0.5);
    const win = aWins ? d.a : d.b, lose = aWins ? d.b : d.a;
    const B = this.boardBase() * (this.isLastChance() ? 2 : 1);
    const wm = this.teamMembers(win), lm = this.teamMembers(lose);
    let pot = 0;
    if (this.settings.raids) lm.forEach(function (p) { const l = Math.round(p.stash * (p.char === 'frosty' ? 0.05 : 0.1)); p.stash -= l; p.lost += l; pot += l; });
    const each = Math.floor(pot / Math.max(1, wm.length)) + B;
    wm.forEach(function (p) { p.stash += each; self.toast(p, '⚔️ Your team WON the duel! +' + each, 'good'); });
    lm.forEach(function (p) { self.toast(p, self.settings.raids ? '⚔️ Lost the duel — your team dropped 10%' : '⚔️ Lost the duel — so close!', 'bad'); });
    t.duelRes = { win: win, lose: lose, avgWin: aWins ? av[0] : av[1], avgLose: aWins ? av[1] : av[0], each: each, pot: pot };
    this.addFeed('⚔️ Team ' + this.teams[win].name + ' won the duel' + (pot ? ' and grabbed ' + pot + ' from Team ' + this.teams[lose].name : '') + '!', win, pot ? 'raid' : 'event');
    t.sub = 'duelres'; t.ends = this.now() + DUEL_RES_MS;
    this.touchAll();
  };
  P.endTurn = function () {
    this.turnIdx++;
    if (this.turnIdx < this.turnOrder.length) this.beginTurn(); else this.startMinigame();
  };
  P.boardTick = function (now) {
    const t = this.turn; if (!t) return;
    if (t.sub === 'roll' && now >= t.ends) this.startHype(true, null);
    else if (t.sub === 'hype' && now >= t.ends) this.doRoll(t.auto, t.pitem);
    else if (t.sub === 'move' && now >= t.ends) this.land();
    else if (t.sub === 'land' && now >= t.ends) {
      if (t.duelWith !== undefined && t.duelWith !== null && !t.duel && this.onlineMembers(t.duelWith).length) this.startDuel(); else this.endTurn();
    }
    else if (t.sub === 'duel' && now >= t.ends) this.resolveDuel();
    else if (t.sub === 'duelres' && now >= t.ends) this.endTurn();
  };
  P.startMinigame = function () {
    this.stage = 'minigame'; this.turn = null;
    if (!this.gameBag.length) {
      this.gameBag = Content.shuffle(this.rng, this.gamePool(false));
      if (this.teamsWithPlayers(true).length < 2) this.gameBag = this.gameBag.filter(function (g) { return g === 'grinch' || g === 'drop'; });
    }
    const type = this.gameBag.shift() || 'grinch';
    if (!this.startEvent(type, true)) this.nextRound();
  };
  P.nextRound = function () {
    if (this.round >= this.settings.rounds) { this.end(); return; }
    this.round++;
    this.startEarn();
  };

  // ---------- host controls ----------
  P.start = function () {
    if (this.phase !== 'lobby') return false;
    if (!this.activeList().length) return false;
    this.phase = 'countdown';
    this.countdownEnds = this.now() + COUNTDOWN_MS;
    this.touchAll();
    return true;
  };
  P.pause = function (on) {
    if (this.phase !== 'play') return;
    const now = this.now();
    if (on && !this.paused) { this.paused = true; this.pausedAt = now; }
    else if (!on && this.paused) {
      const d = now - this.pausedAt;
      this.paused = false; this.endsAt += d; this.nextEventAt += d; this.stageEnds += d;
      if (this.blizzardUntil > this.pausedAt) this.blizzardUntil += d;
      if (this.event) { this.event.phaseEnds += d; if (this.event.liveAt) this.event.liveAt += d; this.event.startedAt += d; }
      if (this.turn) { this.turn.ends += d; if (this.turn.moveStart) this.turn.moveStart += d; this.turn.startAt += d; }
      this.list().forEach(function (p) { if (p.pending && p.pending.deadline) p.pending.deadline += d; });
    }
    this.touchAll();
  };
  P.addTime = function (ms) {
    if (this.phase !== 'play') return;
    if (this.isSeries()) { if (this.stage === 'gap') this.stageEnds += Math.min(ms, 30000); }
    else if (this.isParty()) { if (this.stage === 'earn') this.stageEnds += ms; }
    else this.endsAt += ms;
    this.touchAll();
  };
  P.skipStage = function () { // party: move on from the earn stage now
    if (this.phase === 'play' && this.isParty() && this.stage === 'earn' && !this.event && !this.paused) { this.stageEnds = this.now(); }
    if (this.phase === 'play' && this.isSeries() && this.stage === 'gap' && !this.event && !this.paused) { this.stageEnds = this.now(); }
  };
  P.end = function () {
    if (this.phase === 'ended') return;
    this.phase = 'ended';
    this.event = null;
    this.turn = null;
    this.paused = false;
    this.results = this.computeResults();
    this.touchAll();
  };
  P.kick = function (pid) {
    const p = this.players[pid]; if (!p) return;
    p.kicked = true; p.pending = null; this.banned[pid] = true; this.touch(pid); this.touchAll();
  };
  // Teacher gives ONE pupil a random name and locks it; everyone else keeps typing as normal.
  // The exact name they typed is remembered, so rejoining with it gets a random name again.
  P.rename = function (pid) {
    const p = this.players[pid]; if (!p) return;
    p.name = this.uniqueName(Content.funName(this.rng, this.nameTheme() || 'festive'), pid);
    p.genName = true; p.nameLocked = true;
    const key = String(p.realName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (key) this.lockedTyped[key] = true;
    this.toast(p, '🎲 Your teacher has given you a random name: ' + p.name, 'info');
    this.touchAll();
  };
  // Teacher picks (or types) a cheeky name for one pupil. Locked: no rerolls, and it follows them if they rejoin.
  P.renameTo = function (pid, name) {
    const p = this.players[pid]; if (!p) return false;
    const n = String(name || '').replace(/[\u0000-\u001f<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
    if (!n) return false;
    p.name = this.uniqueName(n, pid);
    p.genName = false; p.nameLocked = true; p.cheeky = true;
    const key = String(p.realName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (key) this.lockedTyped[key] = n;
    this.toast(p, '😇 Your teacher has renamed you: ' + p.name, 'info');
    this.touchAll();
    return true;
  };
  P.moveTeam = function (pid, tid) {
    const p = this.players[pid]; if (!p || p.kicked) return;
    const to = (tid === undefined || tid === null) ? (p.team + 1) % this.teams.length : Math.max(0, Math.min(this.teams.length - 1, tid | 0));
    if (to === p.team) return;
    p.team = to;
    if (this.phase === 'play') { this.toast(p, 'Your teacher moved you to Team ' + this.teams[to].name + ' ' + this.teams[to].emblem, 'info'); this.addFeed('↔️ ' + p.name + ' moved to Team ' + this.teams[to].name, to, 'info'); }
    this.touchAll();
  };
  P.shuffleTeams = function () {
    if (this.phase !== 'lobby') return;
    const self = this;
    const ps = Content.shuffle(this.rng, this.activeList());
    ps.forEach(function (p, i) { p.team = i % self.teams.length; });
    this.touchAll();
  };
  P.balanceTeams = function () { // even out team sizes, moving as few pupils as possible
    const self = this;
    for (let guard = 0; guard < 200; guard++) {
      const sizes = this.teams.map(function (t) { return self.teamMembers(t.id).length; });
      const max = Math.max.apply(null, sizes), min = Math.min.apply(null, sizes);
      if (max - min <= 1) break;
      const from = sizes.indexOf(max), to = sizes.indexOf(min);
      const m = this.teamMembers(from); const p = m[m.length - 1];
      p.team = to;
      if (this.phase === 'play') this.toast(p, 'Your teacher moved you to Team ' + this.teams[to].name + ' ' + this.teams[to].emblem, 'info');
    }
    this.touchAll();
  };

  // Same players, fresh game (keeps everyone connected)
  P.resetForReplay = function (settings) {
    if (settings) {
      this.settings = Object.assign(this.settings, settings);
      this.settings.teams = Math.max(2, Math.min(6, this.settings.teams | 0));
      this.teams = this.makeTeams();
    }
    const self = this;
    this.order = this.order.filter(function (id) { return !self.players[id].kicked; });
    const keep = {}; this.order.forEach(function (id) { keep[id] = self.players[id]; }); this.players = keep;
    this.list().forEach(function (p) {
      Object.assign(p, { stash: 0, shield: false, streak: 0, bestStreak: 0, solved: 0, correct: 0, stolen: 0, lost: 0, given: 0, raids: 0, jackpots: 0, pending: null, reveal: null, toasts: [], taps: 0, redTaps: 0, tapTotal: 0, grabMs: null });
      if (p.team >= self.teams.length) p.team = self.smallestTeam();
    });
    this.phase = 'lobby'; this.event = null; this.results = null; this.feed = []; this.blizzardUntil = 0; this.paused = false;
    this.eventCount = 0; this.goldenAnnounced = false; this.nextEventAt = 0;
    this.resetParty();
    this.touchAll();
  };

  P.scheduleNextEvent = function (fromNow) { this.nextEventAt = this.now() + fromNow; };
  P.eventGap = function () { return this.settings.eventFreq === 'some' ? 100000 + this.rand(40000) : 30000 + this.rand(15000); };

  P.tick = function () {
    const now = this.now();
    const self = this;
    this.list().forEach(function (p) { if (p.online && now - p.lastSeen > 20000) { p.online = false; self.touch(p.pid); } });
    if (this.phase === 'countdown' && now >= this.countdownEnds) {
      this.phase = 'play';
      this.startedAt = now;
      if (this.isSeries()) {
        this.resetParty(); this.initSeries();
        const M = MODES[this.settings.mode];
        this.addFeed(M.emoji + ' ' + M.name + ' — ' + this.settings.rounds + ' minigames. Good luck!', null, 'event');
        this.startGap(true);
      } else if (this.isParty()) {
        this.resetParty(); this.initBoard(); this.round = 1;
        this.addFeed('🎲 Welcome to the ERGS Showdown Party Board!', null, 'event');
        this.startEarn();
      } else {
        this.endsAt = now + this.settings.durationMin * 60000;
        this.scheduleNextEvent(Math.min(this.settings.eventFreq === 'some' ? 75000 : 35000, this.settings.durationMin * 60000 * 0.2));
        this.addFeed('🛷 The race to the North Pole has begun!', null, 'event');
      }
      this.touchAll();
      return;
    }
    if (this.phase !== 'play' || this.paused) return;
    const party = this.isParty(), series = this.isSeries();
    if (!party && !series && now >= this.endsAt) { this.end(); return; }
    if (!party && !series && !this.goldenAnnounced && this.isGolden()) {
      this.goldenAnnounced = true;
      this.addFeed('⭐ GOLDEN MINUTE! Double presents and bigger raids!', null, 'event');
      this.touchAll();
    }
    // raid timeouts
    this.list().forEach(function (p) {
      if (p.pending && p.pending.kind === 'raid' && now >= p.pending.deadline) {
        const targets = self.raidTargets(p).filter(function (t) { return t.stash > 0; });
        const all = targets.length ? targets : self.raidTargets(p);
        if (all.length) self.doRaid(p, self.players[all[self.rand(Math.min(3, all.length))].pid]);
        else { p.pending = null; self.touch(p.pid); }
      }
    });
    const e = this.event;
    if (e) {
      if (e.phase === 'intro' && now >= e.phaseEnds) {
        e.phase = 'live'; e.liveAt = now; e.phaseEnds = now + e.liveDur; this.touchAll();
      } else if (e.phase === 'live' && now >= e.phaseEnds + (EVENT_INFO[e.type].scored || TAP_GAMES[e.type] ? TALLY_MS : 0)) {
        // a short tally after the clock hits zero: the last scores and taps from phones on a slow link still arrive in time
        this.endEventLive();
      } else if (e.phase === 'result' && now >= e.phaseEnds) {
        this.event = null;
        if (series) { if (this.seriesOver()) { this.end(); return; } this.startGap(false); }
        else if (party) {
          if (this.stage === 'minigame') this.nextRound();
          else if (this.stage === 'earn') { this.stageEnds += now - e.startedAt; }
        } else this.scheduleNextEvent(this.eventGap());
        this.touchAll();
      } else if (e.phase === 'live' && e.type === 'drop') {
        const online = this.activeList().filter(function (p) { return p.online; });
        if (online.length && online.every(function (p) { return p.grabMs !== null; }) && now - e.liveAt > e.goDelay + 500) this.endEventLive();
      }
      return;
    }
    if (series) {
      if (this.stage === 'gap' && now >= this.stageEnds) { if (!this.startSeriesGame(this.series.next)) { this.series.next = this.pickNextGame(); this.stageEnds = now + 1000; } }
    } else if (party) {
      if (this.stage === 'earn' && now >= this.stageEnds) this.startBoard();
      else if (this.stage === 'board') this.boardTick(now);
    } else if (this.settings.events && this.nextEventAt && now >= this.nextEventAt && this.remaining() > 45000) {
      const order = ['snowball', 'build', 'drop', 'freeze', 'blizzard', 'bauble', 'grinch'];
      const all = TEAM_GAMES.concat(['blizzard']);
      let t = this.eventCount < order.length ? order[this.eventCount] : all[this.rand(all.length)];
      if (t === this.lastAuto) t = all[(all.indexOf(t) + 1) % all.length];
      this.lastAuto = t;
      this.startEvent(t);
      if (t === 'blizzard') { this.eventCount++; this.scheduleNextEvent(this.eventGap()); }
    }
  };

  P.computeResults = function () {
    const act = this.activeList();
    const self = this;
    const st = this.standings();
    const bonus = [];
    if (this.isParty()) {
      // Mario Party-style bonus stars
      const per = function (tid, fn) { const m = self.teamMembers(tid); return m.length ? m.reduce(function (s, p) { return s + fn(p); }, 0) : 0; };
      const defs = [
        ['🏆', 'Team Game Star', 'Most team games won', function (tid) { return self.stats(tid).games; }, function (v) { return v + ' won'; }],
        ['⚪', 'Snowball Star', 'Stole the most snowflakes', function (tid) { return per(tid, function (p) { return p.stolen; }); }, function (v) { return v + ' stolen'; }],
        ['🧠', 'Brainbox Star', 'Most challenges solved per player', function (tid) { const m = self.teamMembers(tid).length; return m ? Math.round(per(tid, function (p) { return p.correct; }) / m * 10) / 10 : 0; }, function (v) { return v + ' each'; }],
      ];
      defs.forEach(function (d) {
        let best = null, bv = 0;
        st.forEach(function (t) { if (!t.members) return; const v = d[3](t.id); if (v > bv) { bv = v; best = t.id; } });
        if (best !== null) { bonus.push({ emoji: d[0], title: d[1], desc: d[2], team: best, value: d[4](bv) }); }
      });
      bonus.forEach(function (b) { const t = st.find(function (x) { return x.id === b.team; }); t.stars++; t.bonusStars = (t.bonusStars || 0) + 1; });
      st.slice().sort(function (a, b) { return b.stars - a.stars || b.score - a.score || a.id - b.id; }).forEach(function (t, i) { t.rank = i + 1; });
    }
    const teamsSorted = st.slice().sort(function (a, b) { return a.rank - b.rank; });
    function top(key) {
      let best = null;
      act.forEach(function (p) { if (p[key] > 0 && (!best || p[key] > best[key])) best = p; });
      return best;
    }
    const awards = [];
    const defs = [
      ['stash', '👑', 'Snow Monarch', 'Biggest stash', function (p) { return p.stash + ' ❄️'; }],
      ['stolen', '⚪', 'Snowball Sniper', 'Stole the most', function (p) { return p.stolen + ' stolen'; }],
      ['given', '🎀', 'Secret Santa', 'Most generous', function (p) { return p.given + ' given'; }],
      ['bestStreak', '🔥', 'Hot Streak', 'Longest streak', function (p) { return p.bestStreak + ' in a row'; }],
      ['correct', '🧠', 'Brain of the Bauble', 'Most challenges solved', function (p) { return p.correct + ' solved'; }],
      ['jackpots', '💎', 'Lucky Elf', 'Most jackpots', function (p) { return p.jackpots + ' jackpot' + (p.jackpots > 1 ? 's' : ''); }],
    ];
    defs.forEach(function (d) {
      const w = top(d[0]);
      if (w) awards.push({ key: d[0], emoji: d[1], title: d[2], desc: d[3], pid: w.pid, name: w.name, char: w.char, team: w.team, value: d[4](w) });
    });
    const ranking = act.slice().sort(function (a, b) { return b.stash - a.stash; }).map(function (p, i) { return { pid: p.pid, name: p.name, char: p.char, team: p.team, stash: p.stash, rank: i + 1 }; });
    const out = { teams: teamsSorted, awards: awards, ranking: ranking, bonus: bonus, party: this.isParty(), teamDefs: self.teams };
    if (this.isSeries() && this.series) {
      const sr = this.series, M = MODES[sr.kind];
      out.series = { kind: sr.kind, name: M.name, emoji: M.emoji, games: sr.game, won: sr.kind === 'boss' ? sr.hp <= 0 : null, hp: sr.hp, maxHp: sr.maxHp };
    }
    return out;
  };

  // ---------- views ----------
  P.turnView = function () {
    const t = this.turn; if (!t) return null;
    const now = this.clock();
    const pre = t.sub === 'roll' || t.sub === 'hype';
    const v = { team: t.team, captain: t.captain, captainName: t.captainName, sub: t.sub, left: Math.max(0, t.ends - now), dice: pre ? null : t.dice, path: pre ? [] : t.path, from: t.from, to: t.to, since: t.moveStart ? now - t.moveStart : 0, lines: t.sub === 'land' ? t.lines : null, star: t.sub === 'land' ? t.star : null, auto: t.auto, warp: t.warp, idx: this.turnIdx, of: this.turnOrder.length, items: this.stats(t.team).items.slice(), item: pre ? null : t.item, pitem: t.sub === 'hype' ? t.pitem : null, dice2: pre ? null : t.dice2, base: pre ? null : t.base, hype: pre ? null : t.hype, under: pre ? null : t.under, dir: t.dir || 1 };
    if (pre && this.hypeOn()) v.hs = this.hypeStats();
    if (t.duel) { const av = this.duelAvgs(); v.duel = { a: t.duel.a, b: t.duel.b, liveIn: Math.max(0, t.duel.live - now), avgA: av[0], avgB: av[1] }; }
    if (t.duelRes) v.duelRes = t.duelRes;
    return v;
  };
  P.common = function () {
    const now = this.now();
    const c = {
      phase: this.phase, code: this.code, paused: this.paused, season: this.season || 'christmas', mode: this.isParty() ? 'party' : this.isSeries() ? 'series' : 'race',
      remaining: this.remaining(),
      countdown: this.phase === 'countdown' ? Math.max(0, this.countdownEnds - now) : 0,
      blizzard: this.isBlizzard() ? Math.max(0, this.blizzardUntil - now) : 0,
      golden: this.isGolden(),
      teams: this.standings(),
      reactions: this.settings.reactions !== false,
      theme: this.settings.colors || null,
      settings: { difficulty: this.settings.difficulty, types: this.settings.types, cats: this.settings.cats, custom: this.settings.custom, teamChoice: this.settings.teamChoice, raids: this.settings.raids },
    };
    c.event = this.eventView(null);
    c.resync = this.resync || 0; // teacher's 'Refresh phones' counter
    if (this.isSeries() && this.phase === 'play' && this.series) c.series = this.seriesView();
    if (this.isParty() && this.phase === 'play') {
      c.stage = this.stage; c.round = this.round; c.rounds = this.settings.rounds;
      c.turn = this.turnView();
      c.star = this.board ? this.board.star : 0;
      c.lastChance = this.isLastChance();
      c.card = this.card && this.settings.cards !== false ? Object.assign({ id: this.card }, CARDS[this.card]) : null;
      c.starEach = this.starEach();
    }
    return c;
  };

  P.seriesView = function () {
    const sr = this.series, M = MODES[sr.kind], nx = sr.next && EVENT_INFO[sr.next];
    return { kind: sr.kind, name: M.name, emoji: M.emoji, desc: M.desc, game: sr.game, games: this.settings.rounds, stage: this.stage, gapLeft: this.stage === 'gap' ? Math.max(0, this.stageEnds - this.clock()) : 0,
      next: this.stage === 'gap' && nx ? { type: sr.next, name: nx.name, emoji: nx.emoji, blurb: nx.blurb } : null, hp: sr.hp, maxHp: sr.maxHp, won: sr.won, final: this.stage === 'gap' && sr.game + 1 >= this.settings.rounds };
  };
  P.eventView = function (forPid) {
    const e = this.event; if (!e) return null;
    const now = this.clock();
    const self = this;
    const v = { type: e.type, phase: e.phase, info: EVENT_INFO[e.type], left: Math.max(0, e.phaseEnds - now), progress: e.progress, target: e.target, result: e.result, startedAt: e.startedAt };
    if (e.phase === 'live') v.since = now - e.liveAt;
    if (e.type === 'drop' && e.phase === 'live') v.goIn = Math.max(0, e.liveAt + e.goDelay - now);
    if (e.type === 'snowball' || e.type === 'freeze') {
      v.teamTaps = this.teams.map(function (t) {
        const m = self.onlineMembers(t.id);
        return m.length ? Math.round(m.reduce(function (s, p) { return s + (e.type === 'freeze' ? p.taps - 3 * p.redTaps : p.taps); }, 0) / m.length * 10) / 10 : 0;
      });
    }
    if (e.type === 'freeze') v.segs = e.segs;
    if (EVENT_INFO[e.type].scored) {
      v.seed = e.seed;
      if (e.type === 'minds') { v.qs = e.qs; v.answered = this.activeList().filter(function (p) { return p.gpicks && p.gpicks.some(function (x) { return x !== null && x !== undefined; }); }).length; }
      else v.teamTaps = this.teams.map(function (t) { const m = self.onlineMembers(t.id); return m.length ? Math.round(m.reduce(function (s, p) { return s + (p.gscore || 0); }, 0) / m.length * 10) / 10 : 0; });
    }
    if (e.type === 'build') { v.targets = e.targets; v.prog = e.prog; v.finished = e.finished; }
    if (e.type === 'bauble') { v.holder = e.holder; v.need = e.need; v.passes = e.passes; v.lastThrower = e.lastThrower; v.lastFrom = e.lastFrom; if (e.phase === 'live') v.left = null; }
    if (forPid) { const p = this.players[forPid]; if (p) { v.myTaps = p.taps; v.myRed = p.redTaps; v.myGrab = p.grabMs; } }
    return v;
  };

  P.viewFor = function (pid) {
    const p = this.players[pid];
    const c = this.common();
    if (this.banned[pid]) return { phase: 'kicked' };
    if (!p) {
      const why = (this.rejected && this.rejected[pid]) || 'unknown';
      return { phase: 'rejected', reason: why };
    }
    if (p.kicked) return { phase: 'kicked' };
    const v = Object.assign(c, {
      me: { pid: p.pid, name: p.name, genName: !!p.genName, rerollsLeft: Math.max(0, 5 - (p.rerolls || 0)), char: p.char, team: p.team, stash: p.stash, shield: p.shield, streak: p.streak, correct: p.correct, solved: p.solved, base: this.base(p) },
      pending: p.pending ? { kind: p.pending.kind, id: p.pending.id, left: p.pending.deadline ? Math.max(0, p.pending.deadline - this.now()) : 0 } : null,
      reveal: p.reveal,
      toasts: p.toasts,
      event: this.eventView(null), // the same for everyone (sent once on Firebase)
      eventMine: this.event ? { myTaps: p.taps, myRed: p.redTaps, myGrab: p.grabMs } : null, // just this pupil's part
    });
    if (this.isParty() && this.phase === 'play') v.starCost = this.starCost(p.team);
    if (p.pending && p.pending.kind === 'raid') v.targets = p.pending.targets || (p.pending.targets = this.raidTargets(p)); // list fixed when the raid opens, so it isn't resent on every score change
    if (this.phase === 'lobby' || this.phase === 'countdown') v.teammates = this.teamMembers(p.team).map(function (m) { return { name: m.name, char: m.char }; });
    if (this.phase === 'ended' && this.results) {
      v.results = { teams: this.results.teams, party: this.results.party, series: this.results.series || null, bonus: this.results.bonus, awards: this.results.awards.map(function (a) { return { emoji: a.emoji, title: a.title, name: a.name, char: a.char, team: a.team, value: a.value, mine: a.pid === pid }; }),
        myRank: (this.results.ranking.find(function (r) { return r.pid === pid; }) || {}).rank, players: this.results.ranking.length };
    }
    return v;
  };

  P.hostView = function () {
    const c = this.common();
    c.players = this.activeList().map(function (p) { return { pid: p.pid, name: p.name, team: p.team, stash: p.stash, online: p.online, shield: p.shield, streak: p.streak }; });
    c.feed = this.feed.slice(-10);
    c.event = this.eventView(null);
    c.resync = this.resync || 0; // teacher's 'Refresh phones' counter
    c.results = this.results;
    c.duration = this.settings.durationMin * 60000;
    c.settingsFull = this.settings;
    if (this.board) c.board = { id: this.board.id, name: this.board.name, spaces: this.board.spaces, pos: this.board.pos, star: this.board.star };
    return c;
  };

  P.flush = function () {
    const out = {};
    const self = this;
    const ids = this.allDirty ? this.order.concat(Object.keys(this.dirty).filter(function (id) { return self.order.indexOf(id) === -1; })) : Object.keys(this.dirty);
    ids.forEach(function (id) { out[id] = self.viewFor(id); });
    this.dirty = Object.create(null); this.allDirty = false;
    return out;
  };

  const SAVE_KEYS = ['earnEndedAt', 'phase', 'players', 'order', 'teams', 'feed', 'feedId', 'toastId', 'paused', 'pausedAt', 'startedAt', 'endsAt', 'countdownEnds', 'nextEventAt', 'eventCount', 'blizzardUntil', 'results', 'goldenAnnounced', 'banned', 'reactions', 'reactId', 'lockedTyped',
    'stage', 'stageEnds', 'round', 'board', 'turn', 'turnOrder', 'turnIdx', 'teamStats', 'gameBag', 'blizzardNext', 'card', 'cardBag', 'series'];
  P.serialize = function () {
    const d = { v: 2, code: this.code, settings: this.settings, savedAt: this.now() };
    const self = this;
    SAVE_KEYS.forEach(function (k) { d[k] = self[k]; });
    if (this.event) d.event = this.event; // resumed games skip a half-played team game
    return JSON.stringify(d);
  };
  HostGame.restore = function (json, opts) {
    const d = typeof json === 'string' ? JSON.parse(json) : json;
    const g = new HostGame(d.settings, Object.assign({}, opts, { code: d.code }));
    SAVE_KEYS.forEach(function (k) { if (d[k] !== undefined) g[k] = d[k]; });
    ['players', 'banned', 'lockedTyped'].forEach(function (k) { g[k] = Object.assign(Object.create(null), g[k] || {}); }); // same safe tables after a restore
    g.order = (g.order || []).filter(function (id) { return typeof id === 'string' && Object.prototype.hasOwnProperty.call(g.players, id); });
    if (g.phase === 'play' && !g.paused) { g.paused = true; g.pausedAt = (d.savedAt || g.now()); }
    if (g.phase === 'countdown') { g.phase = 'lobby'; }
    g.list().forEach(function (p) { p.online = false; p.lastSeen = g.now(); });
    g.event = null;
    if (g.phase === 'play' && g.isParty() && g.stage === 'minigame') { g.stage = 'earn'; g.stageEnds = g.pausedAt + 15000; } // the interrupted team game is skipped
    g.touchAll();
    return g;
  };

  const Engine = { MODES: MODES, COOP_GAMES: COOP_GAMES, CARDS: CARDS, BOARDS: BOARDS, ITEMS: ITEMS, MINDS_Q: MINDS_Q, HostGame: HostGame, TEAM_DEFS: TEAM_DEFS, OUTCOMES: OUTCOMES, EVENT_INFO: EVENT_INFO, TEAM_GAMES: TEAM_GAMES, BOARD: BOARD, SPACE_INFO: SPACE_INFO, GOLDEN_MS: GOLDEN_MS, freezeGreen: freezeGreen, STEP_MS: STEP_MS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Engine; else root.Engine = Engine;
})(typeof window !== 'undefined' ? window : this);

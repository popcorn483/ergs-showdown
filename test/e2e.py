"""End-to-end: 1 teacher screen + N pupils (phones and PCs) playing a full game over the local transport."""
import sys, time, random, subprocess, os, json
from playwright.sync_api import sync_playwright

PORT = 8123
BASE = f'http://localhost:{PORT}/index.html'
SHOTS = '/home/claude/xmas/shots'
os.makedirs(SHOTS, exist_ok=True)
N = int(sys.argv[1]) if len(sys.argv) > 1 else 8
errors = []
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', '/home/claude/xmas/dist'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
random.seed(4)

def watch(page, label):
    page.on('pageerror', lambda e: errors.append(f'[{label}] pageerror: {e}'))
    page.on('console', lambda m: errors.append(f'[{label}] console.{m.type}: {m.text}') if m.type in ('error', 'warning') and 'GL Driver Message' not in m.text else None)
    page.on('dialog', lambda d: d.accept())

def shot(page, name):
    page.screenshot(path=f'{SHOTS}/{name}.png')

def mode(p):
    return p.evaluate('window.__ERGS.PL ? window.__ERGS.PL.mode : ""')

seen_modes = set()
def act(p, label):
    """One action as a pupil would do it, by clicking the real UI."""
    m = mode(p)
    base = m.split(':')[0]
    seen_modes.add(base if base != 'event' else ':'.join(m.split(':')[:3]))
    if base == 'lpresent': seen_modes.add('present')
    try:
        if base == 'challenge' and m.endswith(':q'):
            c = p.evaluate('(() => { const c = window.__ERGS.PL.challenge; return {kind: c.kind, answer: c.answer, zs: c.zoneStart, ze: c.zoneEnd}; })()')
            seen_modes.add('kind:' + c['kind'])
            if c['kind'] == 'reflex':
                p.click('#stopbtn', timeout=2000)
            else:
                right = random.random() < 0.8
                idx = c['answer'] if right else (c['answer'] + 1) % len(p.query_selector_all('.ans'))
                if random.random() < 0.3:
                    p.keyboard.press(str(idx + 1))
                else:
                    p.click(f'.ans[data-i="{idx}"]', timeout=2000)
        elif base in ('present', 'lpresent') and m.endswith(':pick'):
            p.click(f'.present[data-i="{random.randint(0, 2)}"]', timeout=2000)
        elif base == 'reveal':
            if random.random() < 0.5:
                p.click('#contbtn', timeout=2000)
        elif base == 'roll':
            if random.random() < 0.7: p.click('#rollbtn', timeout=1000)
        elif base == 'raid' and m.endswith(':pick'):
            ts = p.query_selector_all('.target')
            if ts:
                ts[random.randint(0, len(ts) - 1)].click()
        elif base == 'event':
            parts = m.split(':')
            if parts[2] == 'live' and parts[1] in ('snowball', 'grinch', 'build', 'freeze', 'bauble'):
                if p.query_selector('#tapbtn'):
                    for _ in range(random.randint(3, 9)):
                        p.click('#tapbtn', timeout=1000)
            elif parts[2] == 'live' and parts[1] == 'drop':
                if p.query_selector('#grabbtn.go'):
                    p.click('#grabbtn', timeout=1000)
                elif random.random() < 0.05:
                    p.click('#grabbtn', timeout=1000)  # deliberate false start
    except Exception as e:
        # a click can race with a re-render; that's fine, but record anything else
        if 'Timeout' not in str(e) and 'detached' not in str(e) and 'not attached' not in str(e):
            errors.append(f'[{label}] act error in {m}: {e}')

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
    ctx = browser.new_context(viewport={'width': 1600, 'height': 900})
    host = ctx.new_page(); watch(host, 'host')
    host.goto(BASE + '?host&net=local')
    host.wait_for_selector('#openRoom')
    shot(host, '01_host_setup')
    # choose: 5 min, 4 teams, mixed, battle mode
    host.click('#s-mode button[data-v="race"]'); host.click('#s-dur button[data-v="5"]'); host.click('#s-teams button[data-v="4"]')
    host.click('details:has(#s-custom) summary'); host.fill('#s-custom', 'Who teaches Digital Technology? | Mr B | Mrs C | Dr D\nbad line')
    assert '1 question' in host.inner_text('#customMsg')
    host.click('#openRoom')
    host.wait_for_selector('.bigcode')
    code = host.inner_text('.bigcode').strip()
    assert len(code) == 6 and code.isdigit(), code
    assert host.query_selector('.qr svg'), 'QR code rendered'
    print('room code', code)

    players = []
    names = ['Aoife', 'Ciarán', 'Fionn', 'Grace', 'shitface', 'Jamie', 'Niamh', 'Oisín', 'Ruby', 'Tom', 'Erin', 'Callum', 'Zara', 'Ben', 'Lucy', 'Max', 'Orla', 'Sam', 'Holly', 'Adam']
    for i in range(N):
        phone = i % 3 != 2
        pctx = ctx  # same context so BroadcastChannel reaches the host
        pg = pctx.new_page(); pg.set_viewport_size({'width': 390, 'height': 844} if phone else {'width': 1280, 'height': 800})
        watch(pg, f'p{i}')
        pg.goto(BASE + f'?code={code}&net=local&as=t{i}')
        pg.wait_for_selector('#name')
        pg.fill('#name', names[i % len(names)])
        pg.click('button[type=submit]')
        players.append(pg)
    for i, pg in enumerate(players):
        pg.wait_for_selector('#lobby-name', timeout=10000)
    time.sleep(0.6)
    shot(players[0], '10_phone_lobby')
    lobby_names = host.evaluate('window.__ERGS.H.game.activeList().map(p => p.name)')
    print('lobby', lobby_names)
    assert len(lobby_names) == N
    assert not any('shit' in n.lower() for n in lobby_names), 'rude name filtered'
    host.wait_for_function(f'document.querySelectorAll(".pchip").length === {N}')
    shot(host, '02_host_lobby')
    # move one player, rename one
    host.click('.pchip button[data-act="move"]')
    host.click('.pchip button[data-act="rename"]')
    time.sleep(0.5)

    # bad code join from a fresh page → not found message
    bad = ctx.new_page(); bad.set_viewport_size({'width': 390, 'height': 844}); watch(bad, 'bad')
    bad.goto(BASE + '?code=999999&net=local&as=bad')
    bad.fill('#name', 'Lost'); bad.click('button[type=submit]')

    host.click('#startBtn')
    host.wait_for_selector('#hcount')
    shot(host, '03_host_countdown')
    host.wait_for_selector('#track .lane', timeout=10000)
    print('playing')

    def play_for(seconds, shots_prefix=None):
        end = time.time() + seconds
        k = 0
        while time.time() < end:
            for i, pg in enumerate(players):
                act(pg, f'p{i}')
            k += 1
            if shots_prefix and k % 6 == 0:
                for i in (0, 2):
                    m = mode(players[i]).split(':')
                    tag = m[0] if m[0] != 'challenge' else 'challenge_' + players[i].evaluate('window.__ERGS.PL.challenge.kind') + '_' + m[-1]
                    fn = f'{shots_prefix}_{"phone" if i == 0 else "pc"}_{tag}'
                    if not os.path.exists(f'{SHOTS}/{fn}.png'):
                        shot(players[i], fn)

    play_for(25, '20')
    shot(host, '04_host_play')
    # events triggered by the teacher
    for ev in ['snowball', 'build', 'freeze', 'bauble', 'drop', 'grinch', 'blizzard']:
        host.click('#evMenuBtn'); host.click(f'[data-ev="{ev}"]')
        if ev != 'blizzard':
            time.sleep(1.0); shot(host, f'05_host_event_{ev}_intro'); shot(players[0], f'30_phone_event_{ev}_intro')
            host.wait_for_function('window.__ERGS.H.game.event && window.__ERGS.H.game.event.phase === "live"', timeout=8000)
            t0 = time.time()
            while host.evaluate('window.__ERGS.H.game.event && window.__ERGS.H.game.event.phase === "live"'):
                play_for(0.3)
                if time.time() - t0 > 1.5 and not os.path.exists(f'{SHOTS}/06_host_event_{ev}_live.png'):
                    shot(host, f'06_host_event_{ev}_live'); shot(players[0], f'31_phone_event_{ev}_live')
                if time.time() - t0 > 40: raise AssertionError('event stuck live')
            time.sleep(0.6); shot(host, f'07_host_event_{ev}_result'); shot(players[0], f'32_phone_event_{ev}_result')
            host.wait_for_function('!window.__ERGS.H.game.event', timeout=10000)
        else:
            time.sleep(0.5); shot(host, '08_host_blizzard')
        play_for(6)
    # pause / resume
    host.click('#pauseBtn'); time.sleep(0.6)
    assert all(mode(p) == 'paused' for p in players), [mode(p) for p in players]
    shot(host, '09_host_paused'); shot(players[0], '33_phone_paused')
    rem1 = host.evaluate('window.__ERGS.H.game.remaining()'); time.sleep(1.2)
    assert host.evaluate('window.__ERGS.H.game.remaining()') == rem1, 'timer frozen while paused'
    host.click('#resume2'); time.sleep(0.4)
    host.click('#plusBtn')
    # team manager mid-game: drag a pupil to another team
    host.click('#teamsBtn'); host.wait_for_selector('#teamMgr .pchip'); time.sleep(0.4)
    mv = host.evaluate('(() => { const g = window.__ERGS.H.game; const p = g.activeList()[0]; return {pid: p.pid, team: p.team, to: (p.team + 1) % g.teams.length}; })()')
    host.drag_and_drop(f'#teamMgr .pchip[data-drag="{mv["pid"]}"]', f'#teamMgr .tcol[data-team="{mv["to"]}"]')
    time.sleep(0.5)
    assert host.evaluate(f'window.__ERGS.H.game.players["{mv["pid"]}"].team') == mv['to'], 'drag-and-drop moved pupil mid-game'
    shot(host, '09b_host_team_manager')
    kicked = players[-1]
    kpid = kicked.evaluate('window.__ERGS.PL.pid')
    host.evaluate(f'window.__ERGS.H.game.kick("{kpid}")')
    kicked.wait_for_function('window.__ERGS.PL.mode === "kicked"', timeout=5000)
    shot(kicked, '34_kicked')
    host.click('#teamsBtn')
    players = players[:-1]
    # reload a player mid-game: must rejoin as the same person
    rp = players[1]; before = rp.evaluate('window.__ERGS.PL.pid'); stash_before = host.evaluate(f'window.__ERGS.H.game.players["{before}"].stash')
    rp.reload(); rp.wait_for_function('window.__ERGS.PL && window.__ERGS.PL.view', timeout=8000)
    assert rp.evaluate('window.__ERGS.PL.pid') == before, 'same identity after reload'
    assert host.evaluate('window.__ERGS.H.game.activeList().length') == N - 1
    # golden minute: jump the clock
    host.evaluate('window.__ERGS.H.game.endsAt = Date.now() + 50000')
    play_for(5); shot(host, '11_host_golden'); shot(players[0], '35_phone_golden')
    # bad-code page should have bounced back home with a message
    bad.wait_for_selector('.toast.bad', timeout=20000)
    shot(bad, '36_bad_code')
    # end game
    host.click('#endBtn')
    host.wait_for_selector('.podium', timeout=5000)
    time.sleep(1.5)
    shot(host, '12_host_results')
    for i, pg in enumerate(players):
        pg.wait_for_function('window.__ERGS.PL.mode === "results"', timeout=5000)
    shot(players[0], '40_phone_results'); shot(players[2], '41_pc_results')
    res = host.evaluate('window.__ERGS.H.game.results')
    print('teams', [(t['name'], t['score']) for t in res['teams']])
    print('awards', [(a['title'], a['name'], a['value']) for a in res['awards']])
    # play again with same players
    host.click('#againBtn')
    for pg in players:
        pg.wait_for_function('window.__ERGS.PL.mode === "lobby"', timeout=5000)
    assert host.evaluate('window.__ERGS.H.game.activeList().every(p => p.stash === 0)')
    shot(host, '13_host_replay_lobby')
    # accessibility smoke: every button has an accessible name; images of text have labels
    for label, pg in [('host', host), ('phone', players[0])]:
        unnamed = pg.evaluate('''Array.from(document.querySelectorAll("button")).filter(b => !(b.getAttribute("aria-label") || b.textContent.trim())).length''')
        assert unnamed == 0, f'{label}: {unnamed} unnamed buttons'
    # resume after host refresh
    host.click('#startBtn'); host.wait_for_selector('#track .lane', timeout=10000)
    play_for(4)
    host.reload(); host.wait_for_selector('#resumeBtn', timeout=5000); shot(host, '14_host_resume_offer')
    host.click('#resumeBtn'); host.wait_for_selector('#track .lane', timeout=10000)
    assert host.evaluate('window.__ERGS.H.game.paused'), 'resumed games start paused'
    host.click('#resume2')
    time.sleep(6)
    online = host.evaluate('window.__ERGS.H.game.activeList().filter(p => p.online).length')
    play_for(4)
    print('online after host resume', online)
    assert online == N - 1, 'pupils reconnected to resumed host'

    # small-screen check: no horizontal overflow on phones
    for i, pg in enumerate(players[:3]):
        ow = pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
        assert ow <= 1, f'p{i} horizontal overflow {ow}px'
    browser.close()
srv.terminate()

print('modes seen:', sorted(seen_modes))
need = {'challenge', 'present', 'reveal', 'raid', 'kind:quiz', 'kind:maths', 'kind:reflex', 'event:snowball:live', 'event:drop:live', 'event:grinch:live'}
missing = need - seen_modes
if missing: errors.append('never reached: ' + ', '.join(sorted(missing)))
if errors:
    print('\n'.join(errors[:60])); print(len(errors), 'PROBLEMS'); sys.exit(1)
print('E2E PASSED with', N, 'players, no console errors')

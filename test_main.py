# みちしるべ 主要操作のまとめテスト（Googleドライブは偽物で再現）
# 実行：python3 test_main.py   → 最後に「ALL OK」と出ればよし
# 必要なもの：Python 3、Playwright（pip install playwright pillow → playwright install chromium）
import asyncio, json, re, pathlib, tempfile, threading, http.server, socketserver, functools, os, sys
from PIL import Image
from playwright.async_api import async_playwright

ROOT = str(pathlib.Path(__file__).resolve().parents[0])
PH = tempfile.mktemp(suffix='.png'); Image.new('RGB', (900, 600), (183, 172, 206)).save(PH)
CHROME = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)

# ---- ローカルサーバー ----
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{PORT}/index.html'

# ---- 偽のGoogleドライブ ----
files = {}; FILES_G = files; PERMS = {}; n = [0]; ACCT = ['a@example.com']
def nid(): n[0] += 1; return 'f%d' % n[0]
def parse_multipart(body, ct):
    b = ct.split('boundary=')[1]; meta = None; data = b''
    for part in body.split(('--' + b).encode()):
        if b'\r\n\r\n' not in part: continue
        h, c = part.split(b'\r\n\r\n', 1); c = c[:-2] if c.endswith(b'\r\n') else c
        if b'application/json; charset' in h and meta is None: meta = json.loads(c)
        elif b'Content-Type' in h: data = c
    return meta, data
def make_drive(files):
  async def drive(route, req):
      try:
          u = req.url; m = req.method
          from urllib.parse import urlparse, parse_qs
          pu = urlparse(u); q = parse_qs(pu.query); path = pu.path
          if 'gsi/client' in u:
              await route.fulfill(body="window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>setTimeout(()=>o.callback({access_token:'T',expires_in:3600}),10)}),revoke:()=>{}}}}", content_type='text/javascript'); return
          if path == '/drive/v3/about':
              await route.fulfill(json={'user': {'emailAddress': ACCT[0]}}); return
          if m == 'GET' and path == '/drive/v3/files':
              qq = q['q'][0]; res = []
              pm = re.search(r"'([^']*)' in parents", qq); nm = re.search(r"name='([^']*)'", qq)
              for i, f in files.items():
                  if nm and f['name'] != nm.group(1): continue
                  if pm and pm.group(1) not in f['parents']: continue
                  if 'folder' in qq and f['mime'] != 'folder': continue
                  res.append({'id': i, 'name': f['name'], 'createdTime': '2026-11-30T00:00:00Z'})
              await route.fulfill(json={'files': res[::-1]}); return
          if m == 'POST' and path == '/drive/v3/files':
              meta = json.loads(req.post_data); i = nid(); files[i] = {'name': meta['name'], 'parents': meta.get('parents', []), 'mime': 'folder', 'data': b''}
              await route.fulfill(json={'id': i}); return
          mm = re.match(r'/upload/drive/v3/files(?:/(\w+))?', path)
          if mm:
              meta, data = parse_multipart(req.post_data_buffer, req.headers['content-type']); i = mm.group(1)
              if i: files[i]['data'] = data
              else: i = nid(); files[i] = {'name': meta['name'], 'parents': meta.get('parents', []), 'mime': 'file', 'data': data}
              await route.fulfill(json={'id': i}); return
          mm = re.match(r'/drive/v3/files/(\w+)/permissions(?:/(\w+))?', path)
          if mm:
              i, pid = mm.group(1), mm.group(2)
              if m == 'POST': p_ = json.loads(req.post_data); p_['id'] = nid(); PERMS.setdefault(i, []).append(p_); await route.fulfill(json={'id': p_['id']}); return
              if m == 'DELETE': PERMS[i] = [x for x in PERMS.get(i, []) if x['id'] != pid]; await route.fulfill(status=204, body=''); return
              await route.fulfill(json={'permissions': [{'id': 'own', 'role': 'owner', 'emailAddress': ACCT[0]}] + PERMS.get(i, [])}); return
          mm = re.match(r'/drive/v3/files/(\w+)', path)
          if mm:
              i = mm.group(1)
              if m == 'DELETE': files.pop(i, None); await route.fulfill(status=204, body=''); return
              if i not in files and i in FILES_G: await route.fulfill(body=bytes(FILES_G[i]['data']), headers={'access-control-allow-origin': '*', 'content-type': 'application/octet-stream'}); return
              if i not in files: await route.fulfill(status=404, body=''); return
              await route.fulfill(body=bytes(files[i]['data']), headers={'access-control-allow-origin': '*', 'content-type': 'application/octet-stream'}); return
          await route.fulfill(status=500, body='?')
      except Exception as e:
          print('DRIVE ERR', repr(e)); await route.fulfill(status=500, body='x')
  return drive
FILES_H = {}
drive = make_drive(files)

ok = []; ng = []
def check(name, cond, detail=''):
    (ok if cond else ng).append(name); print(('OK  ' if cond else 'NG  ') + name + ('' if cond else '  ' + str(detail)))

async def newpage(b, w=1440, h=900, dr=None):
    dr = dr or drive
    ctx = await b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True)
    await ctx.add_init_script('window.__openMore = true')
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('dialog', lambda d: (errs.append('DIALOG ' + d.message), asyncio.ensure_future(d.dismiss())))
    await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    await pg.route('**/accounts.google.com/**', dr)
    await pg.route('**/www.googleapis.com/**', dr)
    await pg.route('**/config.js', lambda r: r.fulfill(body="window.MICHI_CONFIG={googleClientId:'test.apps.googleusercontent.com',loginRedirect:false,appUrl:''}", content_type='text/javascript'))
    await pg.goto(URL); await pg.wait_for_timeout(500)
    return ctx, pg, errs
S = lambda pg: pg.evaluate('JSON.parse(JSON.stringify(window.__michi.S()))')
async def submit(pg): await pg.click('#sheet button[type=submit]'); await pg.wait_for_timeout(250)
async def toast(pg): return (await pg.text_content('#toastMsg')) if await pg.is_visible('#toast') else ''

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME) if CHROME else await p.chromium.launch()
        ctx, pg, errs = await newpage(b)
        # 1 はじめて → はじめる
        check('はじめての画面が出る', await pg.is_visible('.welcome'))
        await pg.select_option('#wBirth', '1995'); await pg.click('[data-act=start]'); await pg.wait_for_timeout(300)
        check('はじめたあとホーム', await pg.is_visible('.home') and (await S(pg))['profile']['birthYear'] == 1995)
        check('PCは左メニュー7項目', await pg.locator('.side-nav a').count() == 7)
        # 2 年齢別の理想像（写真つき）
        await pg.goto(URL + '#ideal/visions'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=new][data-col=visions]')
        await pg.fill('input[name=age]', '40'); await pg.fill('input[name=title]', '好きな仕事で働く40歳'); await pg.fill('textarea[name=summary]', '穏やかに働いている')
        await pg.click('.asp:nth-of-type(1) summary'); await pg.fill('textarea[name=asp_look]', 'シンプルで上質な服')
        await pg.set_input_files('#sheet [data-photo-input]', PH); await pg.wait_for_timeout(600)
        check('写真を選ぶとサムネイルが出る', await pg.locator('#sheet .ph-th img[src^="data:image/jpeg"]').count() == 1)
        await submit(pg)
        d = await S(pg); v = d['visions'][0] if d['visions'] else {}
        check('理想像が保存される', v.get('age') == 40 and v.get('items') == [{'aspect': 'look', 'text': 'シンプルで上質な服'}] and len(v.get('photos', [])) == 1, v)
        # いつかの理想像（年齢なし）
        await pg.click('[data-act=new][data-col=visions]'); await pg.fill('input[name=title]', '<img src=x onerror=alert(1)>'); await submit(pg)
        check('文字はそのまま表示（HTMLとして動かない）', '<img src=x' in (await pg.text_content('.vgrid')) and not any('DIALOG' in e for e in errs))
        # 何も入れずに保存 → 止まる
        await pg.click('[data-act=new][data-col=visions]'); await submit(pg)
        check('空の理想像は保存しない', '入れてください' in await toast(pg) and len((await S(pg))['visions']) == 2)
        await pg.click('#sheet [data-act=closeSheet]')
        # 3 直す → 変更の記録
        await pg.click(f'[data-act=edit][data-id="{v["id"]}"]'); await pg.fill('input[name=age]', '42'); await submit(pg)
        v2 = [x for x in (await S(pg))['visions'] if x['id'] == v['id']][0]
        check('直すと前の値が記録に残る', v2['age'] == 42 and v2['hist'][0]['f'].get('age') == 40, v2.get('hist'))
        # 4 暮らし・価値観
        await pg.goto(URL + '#ideal/life'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=new][data-col=lifestyle]'); await pg.click('.segi:has(input[value=value])'); await pg.fill('input[name=title]', '静かな時間'); await pg.click('.chk:has(input[value=mind])'); await submit(pg)
        L = (await S(pg))['lifestyle']; check('価値観が保存される', len(L) == 1 and L[0]['kind'] == 'value' and L[0]['cats'] == ['mind'], L)
        # 5 住まい（家と部屋）
        await pg.goto(URL + '#ideal/spaces'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=new][data-col=spaces]'); await pg.click('.segi:has(input[value=home])'); await pg.fill('input[name=name]', '理想の家'); await submit(pg)
        home_id = (await S(pg))['spaces'][0]['id']
        await pg.click('[data-act=new][data-col=spaces]'); await pg.fill('input[name=name]', 'リビング'); await pg.select_option('select[name=parent]', home_id); await pg.fill('input[name=style]', '白と木'); await submit(pg)
        sp = (await S(pg))['spaces']; room = [x for x in sp if x['name'] == 'リビング'][0]
        check('部屋が家にひもづく', room['parent'] == home_id and room['kind'] == 'room')
        # 6 欲しいもの（URLのチェック）
        await pg.goto(URL + '#ideal/wishes'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=new][data-col=wishes]'); await pg.fill('input[name=name]', 'ダイニングテーブル'); await pg.fill('input[name=price]', '120,000'); await pg.fill('input[name=url]', 'javascript:alert(1)'); await submit(pg)
        check('危ないURLは保存しない', 'https://' in await toast(pg) and len((await S(pg))['wishes']) == 0)
        await pg.fill('input[name=url]', 'https://example.com/table'); await pg.select_option('select[name=spaceId]', room['id']); await submit(pg)
        W = (await S(pg))['wishes']; check('欲しいものが保存される', len(W) == 1 and W[0]['price'] == 120000 and W[0]['spaceId'] == room['id'], W)
        # 7 消す → 元に戻す
        await pg.click(f'[data-act=edit][data-id="{W[0]["id"]}"]'); await pg.click('#sheet [data-act=del]'); await pg.click('#askOk'); await pg.wait_for_timeout(200)
        check('消せる', len((await S(pg))['wishes']) == 0)
        await pg.click('#toastBtn'); await pg.wait_for_timeout(200)
        check('元に戻せる', len((await S(pg))['wishes']) == 1)
        # 8 保存したもの：写真・URL・SNS・文章
        await pg.goto(URL + '#ideal/clips'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=new][data-col=clips][data-type=photo]'); await submit(pg)
        check('写真なしの写真は保存しない', '写真' in await toast(pg))
        await pg.set_input_files('#sheet [data-photo-input]', PH); await pg.wait_for_timeout(500); await pg.fill('input[name=title]', '理想のキッチン'); await submit(pg)
        await pg.click('[data-act=new][data-col=clips][data-type=sns]'); await pg.fill('input[name=url]', 'https://www.instagram.com/p/abc/'); await pg.fill('textarea[name=text]', '朝の光が入るキッチン'); await submit(pg)
        await pg.click('[data-act=new][data-col=clips][data-type=url]'); await pg.click('.segi:has(input[value=text])'); await pg.wait_for_timeout(150)
        check('種類を切りかえると入力欄が変わる', await pg.locator('#sheet textarea[name=text]').count() == 1 and await pg.locator('#sheet input[name=url]').count() == 0)
        await pg.fill('textarea[name=text]', '急がなくていい。'); await submit(pg)
        C = (await S(pg))['clips']; sns = [c for c in C if c['type'] == 'sns']
        check('保存したもの3件・SNSの名前を判定', len(C) == 3 and sns and sns[0]['site'] == 'Instagram', C)
        check('イメージボードに入る', len((await S(pg))['boards'][0]['items']) == 3)
        # 9 ホーム
        await pg.goto(URL + '#home'); await pg.wait_for_timeout(300)
        await pg.click('[data-act=editStatement]'); await pg.fill('textarea[name=statement]', '好きな仕事を続けながら、旅と静かな暮らしを両立する。'); await submit(pg)
        txt = await pg.text_content('.home')
        check('ホームに年表・ひとこと', '42' in await pg.text_content('.tlm') and '旅と静かな暮らし' in txt)
        check('年齢と西暦（42歳＝2037年）', '2037' in await pg.text_content('.tlm'))
        # 10 再読み込みしても残る
        await pg.reload(); await pg.wait_for_timeout(500)
        d = await S(pg); check('再読み込みしても残る（端末保存）', len(d['visions']) == 2 and len(d['clips']) == 3)
        # 11 ドライブにつなぐ → 同期
        await pg.goto(URL + '#settings'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=connect]'); await pg.wait_for_timeout(1500)
        names = [f['name'] for f in files.values()]
        data_f = [f for f in files.values() if f['name'] == 'michishirube-data.json']
        check('ドライブにフォルダとデータができる', 'みちしるべ' in names and '写真' in names and data_f, names)
        remote = json.loads(data_f[0]['data']) if data_f else {}
        check('ドライブのデータに中身がある', len(remote.get('visions', [])) == 2 and len(remote.get('clips', [])) == 3)
        check('写真がドライブに上がる', len([f for f in files.values() if f['name'].endswith('.jpg')]) == 2)
        check('週1のバックアップができる', any(f['name'].startswith('backup-') for f in files.values()))
        # 12 別の端末で開く → ドライブから戻る（写真も）
        ctx2, pg2, errs2 = await newpage(b, 390, 844)
        await pg2.click('[data-act=connect]'); await pg2.wait_for_timeout(1500)
        d2 = await S(pg2); check('別の端末にデータが来る', len(d2['visions']) == 2 and d2['profile']['statement'].startswith('好きな仕事'))
        await pg2.click('[data-act=start]') if await pg2.is_visible('[data-act=start]') else None
        await pg2.goto(URL + '#ideal/visions'); await pg2.wait_for_timeout(800)
        check('別の端末で写真も見える', await pg2.locator('.vcard img[src^="data:image"]').count() >= 1)
        check('スマホは下メニュー5つ', await pg2.locator('.bottom a').count() == 5 and await pg2.is_visible('.bottom'))
        # 13 2台で別々に変えても、両方残る
        await pg2.click('[data-act=new][data-col=visions]'); await pg2.fill('input[name=age]', '60'); await pg2.fill('input[name=title]', '海の近くで暮らす'); await submit(pg2); await pg2.wait_for_timeout(2200)
        await pg.goto(URL + '#ideal/life'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=new][data-col=lifestyle]'); await pg.fill('input[name=title]', '朝に散歩する'); await submit(pg); await pg.wait_for_timeout(2200)
        await pg2.evaluate('1'); await pg2.goto(URL + '#settings'); await pg2.wait_for_timeout(200); await pg2.click('[data-act=syncNow]'); await pg2.wait_for_timeout(1200)
        a1 = await S(pg); a2 = await S(pg2)
        check('2台の変更が両方残る（合体）', len(a1['visions']) == 3 and len(a2['lifestyle']) == 2, (len(a1['visions']), len(a2['lifestyle'])))
        # 14 書き出し → 新しい端末で読み込み
        await pg.goto(URL + '#settings'); await pg.wait_for_timeout(200)
        async with pg.expect_download() as dl: await pg.click('[data-act=exportJson]')
        path = await (await dl.value).path(); exp = json.load(open(path))
        check('書き出しに写真が入る', exp['app'] == 'michishirube' and len(exp['photos']) >= 2)
        ctx3, pg3, _ = await newpage(b); await pg3.click('[data-act=start]'); await pg3.goto(URL + '#settings'); await pg3.wait_for_timeout(200)
        await pg3.set_input_files('[data-import]', path); await pg3.wait_for_timeout(200); await pg3.click('#askOk'); await pg3.wait_for_timeout(500)
        d3 = await S(pg3); check('読み込める（合わせる）', len(d3['visions']) == 3 and len(d3['clips']) == 3)
        # My100のファイルは断る
        my = tempfile.mktemp(suffix='.json'); json.dump({'app': 'my100', 'v': 4, 'data': {}}, open(my, 'w'))
        await pg3.set_input_files('[data-import]', my); await pg3.wait_for_timeout(200); await pg3.click('#askOk'); await pg3.wait_for_timeout(300)
        check('My100のファイルは読み込まない', 'My100' in await toast(pg3))
        # 15 戻す前にもどす
        await pg3.click('[data-act=undoRestore]'); await pg3.wait_for_timeout(200); await pg3.click('#askOk'); await pg3.wait_for_timeout(400)
        check('戻す前にもどす', len((await S(pg3))['visions']) == 0)
        # 16 ドライブのバックアップから戻す
        await pg.click('[data-act=listGens]'); await pg.wait_for_timeout(600)
        check('ドライブのバックアップ一覧', await pg.locator('.genlist li').count() >= 1)
        # 17 カテゴリー
        await pg.fill('.catadd input', 'ペット'); await pg.click('.catadd button'); await pg.wait_for_timeout(200)
        check('カテゴリーを足せる', any(c['name'] == 'ペット' for c in (await S(pg))['cats']))
        # 18 目標（時期の切りかえ・未定もOK）
        await pg.goto(URL + '#plan/goals'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=new][data-col=goals]'); await submit(pg)
        check('目標は名前がないと保存しない', '目標を入れて' in await toast(pg))
        await pg.fill('#sheet input[name=title]', '英語で日常会話ができる'); await pg.click('#sheet .segi:has(input[name=whenType][value=age])'); await pg.wait_for_timeout(200)
        check('時期を切りかえても入力が残る', await pg.input_value('#sheet input[name=title]') == '英語で日常会話ができる' and await pg.locator('#sheet input[name=age]').count() == 1)
        await pg.fill('#sheet input[name=age]', '35'); await pg.click('#sheet .segi:has(input[name=status][value=doing])'); await submit(pg)
        await pg.click('[data-act=new][data-col=goals]'); await pg.fill('#sheet input[name=title]', '家族のかたちを話し合う'); await pg.click('#sheet .segi:has(input[name=status][value=idea])'); await submit(pg)
        await pg.click('[data-act=new][data-col=goals]'); await pg.fill('#sheet input[name=title]', '住み替え'); await pg.click('#sheet .segi:has(input[name=whenType][value=range])'); await pg.wait_for_timeout(200)
        await pg.fill('#sheet input[name=year]', '2032'); await pg.fill('#sheet input[name=yearEnd]', '2030'); await submit(pg)
        check('期間のまちがいを止める', 'おわりの年' in await toast(pg))
        await pg.fill('#sheet input[name=yearEnd]', '2034'); await submit(pg)
        G = (await S(pg))['goals']; g35 = [g for g in G if g['title'].startswith('英語')]
        check('目標が3件保存される（年齢・未定・期間）', len(G) == 3 and g35 and g35[0]['whenType'] == 'age' and g35[0]['age'] == 35 and g35[0]['status'] == 'doing', G)
        await pg.goto(URL + '#plan/goals/idea'); await pg.wait_for_timeout(200)
        check('状態でしぼりこめる', await pg.locator('.gcard').count() == 1 and '家族のかたち' in await pg.text_content('.glist'))
        await pg.goto(URL + '#plan/timeline'); await pg.wait_for_timeout(200)
        tl = await pg.text_content('.tlv')
        check('年表に年齢・西暦・目標・いつかが並ぶ', '2030年' in tl and '英語で日常会話' in tl and 'いつか' in tl and '2032〜2034年' in tl and '2026年今' in tl.replace(' ', ''), tl[:200])
        # 19 いまの自分 → 理想とくらべる → 目標にする
        await pg.goto(URL + '#analysis/now'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=new][data-col=current]'); await pg.select_option('#sheet select[name=aspect]', 'look'); await pg.fill('#sheet textarea[name=text]', '服は量が多くてバラバラ'); await submit(pg)
        check('いまの自分を保存', len((await S(pg))['current']) == 1 and '服は量が多く' in await pg.text_content('.nowgrid'))
        await pg.goto(URL + '#analysis/compare'); await pg.wait_for_timeout(200)
        cmp = await pg.text_content('.cmp')
        check('理想と並べて見られる', 'シンプルで上質な服' in cmp and '服は量が多く' in cmp, cmp[:200])
        await pg.click('[data-act=goalFromGap]'); await pg.wait_for_timeout(200)
        check('ちがいから目標をつくれる', await pg.input_value('#sheet input[name=title]') == 'シンプルで上質な服' and await pg.input_value('#sheet input[name=age]') == '42')
        await submit(pg)
        G = (await S(pg))['goals']; check('理想像にひもづいた目標', any(g['visionId'] == v['id'] for g in G) and len(G) == 4)
        await pg.goto(URL + '#home'); await pg.wait_for_timeout(300)
        check('ホームに次の一歩（目標）', await pg.locator('.c-goals .d-list li').count() >= 3)
        # 20 つながり・関連図・影響の確認（第2段階）
        G = (await S(pg))['goals']; eng = [g for g in G if g['title'].startswith('英語')][0]; mov = [g for g in G if g['title'] == '住み替え'][0]
        await pg.goto(URL + '#plan/goals'); await pg.wait_for_timeout(200)
        await pg.click(f'[data-act=edit][data-id="{eng["id"]}"]'); await pg.wait_for_timeout(200)
        await pg.select_option('#sheet [data-rel-target]', mov['id']); await pg.select_option('#sheet [data-rel-type]', 'before'); await pg.click('#sheet [data-act=relAdd]'); await pg.wait_for_timeout(200)
        R = (await S(pg))['relations']
        check('目標どうしをつなげる', len(R) == 1 and R[0]['from'] == eng['id'] and R[0]['to'] == mov['id'] and R[0]['type'] == 'before' and 'より先に終わらせる' in await pg.text_content('#sheet [data-rels]'))
        await pg.select_option('#sheet [data-rel-target]', mov['id']); await pg.select_option('#sheet [data-rel-type]', 'before'); await pg.click('#sheet [data-act=relAdd]'); await pg.wait_for_timeout(150)
        check('同じつながりは2回つくらない', 'もうつながって' in await toast(pg) and len((await S(pg))['relations']) == 1)
        await pg.fill('#sheet input[name=age]', '40'); await submit(pg); await pg.wait_for_timeout(200)
        check('時期を変えると影響の確認が出る', await pg.is_visible('#sheet form[data-form=impacts]') and '住み替え' in await pg.text_content('#sheet'))
        await pg.click('#sheet .impchk'); await pg.click('#sheet button[type=submit]'); await pg.wait_for_timeout(200)
        mv = [g for g in (await S(pg))['goals'] if g['id'] == mov['id']][0]
        check('選んだ提案だけ反映（住み替えも5年うしろへ）', mv['year'] == 2037 and mv['yearEnd'] == 2039, mv)
        await pg.click('[data-act=edit][data-id="%s"]' % eng['id']); await pg.wait_for_timeout(150); await pg.fill('#sheet input[name=age]', '45'); await submit(pg); await pg.wait_for_timeout(200)
        await pg.click('#sheet [data-act=closeSheet]'); await pg.wait_for_timeout(150)
        mv2 = [g for g in (await S(pg))['goals'] if g['id'] == mov['id']][0]
        check('「どれも変えない」なら変えない', mv2['year'] == 2037)
        await pg.goto(URL + '#plan/map'); await pg.wait_for_timeout(300)
        check('関連図に目標と理想像が出る', await pg.locator('.mapsvg .mnode').count() >= 3 and await pg.locator('.mapsvg path[marker-end]').count() >= 2)
        check('順番の逆転を知らせる', '後になっています' in await pg.text_content('.issues'))
        await pg.click('.mapsvg .mnode[data-col=goals]'); await pg.wait_for_timeout(200)
        check('図から目標を開ける', await pg.is_visible('#sheet form[data-form=goals]')); await pg.click('#sheet [data-act=closeSheet]')
        await pg.goto(URL + '#home'); await pg.wait_for_timeout(300)
        check('ホームに他の目標への影響', '他の目標への影響' in await pg.text_content('.c-next'))
        # 21 第3段階：お金の計画・資格とスキル・抜け漏れ・ギャップ判定
        calc = await pg.evaluate("import('./money.js').then(m => [m.monthlyNeed(800000, 200000, 24), m.monthsLeft(2029, new Date(2026, 11, 1)), m.monthsLeft(2026, new Date(2026, 3, 1))])")
        check('積立の計算（60万÷24か月＝2.5万、残り月数）', calc == [25000, 25, 9], calc)
        await pg.goto(URL + '#plan/goals'); await pg.wait_for_timeout(200)
        await pg.click(f'[data-act=edit][data-id="{mov["id"]}"]'); await pg.wait_for_timeout(200)
        if not await pg.is_visible('#sheet input[name=cost]'): await pg.click('#sheet .more-f summary')
        await pg.fill('#sheet input[name=cost]', '1500000'); await pg.fill('#sheet input[name=saved]', '300000'); await pg.fill('#sheet input[name=myShare]', '50'); await submit(pg)
        if await pg.is_visible('#sheet form[data-form=impacts]'): await pg.click('#sheet [data-act=closeSheet]')
        mv = [g for g in (await S(pg))['goals'] if g['id'] == mov['id']][0]
        check('目標にお金の項目が入る', mv['cost'] == 1500000 and mv['saved'] == 300000 and mv['myShare'] == 50, mv)
        exp = await pg.evaluate("import('./money.js').then(m => m.monthlyNeed(750000, 300000, m.monthsLeft(2039)))")
        await pg.goto(URL + '#money'); await pg.wait_for_timeout(300)
        mt = await pg.text_content('.page')
        check('お金の計画に自分の負担分と毎月の積立', '¥750,000' in mt and f'¥{exp:,}' in mt, (exp, mt[:300]))
        await pg.click('[data-act=new][data-col=costs]'); await pg.fill('#sheet input[name=title]', 'ジムの会費'); await pg.fill('#sheet input[name=amount]', '8000'); await submit(pg)
        check('継続費用を足すと毎月の継続費用に出る', '¥8,000' in await pg.text_content('.mtop'))
        await pg.fill('[data-calc=t]', '800000'); await pg.fill('[data-calc=s]', '200000'); await pg.fill('[data-calc=m]', '24')
        check('積立の計算機', '¥25,000' in await pg.text_content('[data-calc-out]'))
        check('年ごとの必要額のグラフ', await pg.locator('.ychart .yc').count() == 11)
        await pg.goto(URL + '#plan/skills'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=new][data-col=skills]'); await pg.fill('#sheet input[name=name]', 'TOEIC 800点'); await pg.click(f'#sheet .chk:has(input[value="{eng["id"]}"])'); await submit(pg)
        K = (await S(pg))['skills']; check('資格・スキルを目標と共有', len(K) == 1 and K[0]['goalIds'] == [eng['id']])
        await pg.goto(URL + '#plan/goals'); await pg.wait_for_timeout(200); await pg.click(f'[data-act=edit][data-id="{eng["id"]}"]'); await pg.wait_for_timeout(200)
        check('目標の画面に関係するスキルが出る', 'TOEIC 800点' in await pg.text_content('#sheet')); await pg.click('#sheet [data-act=closeSheet]')
        await pg.goto(URL + '#analysis/check'); await pg.wait_for_timeout(300)
        n0 = await pg.locator('.chk-i').count()
        check('抜け漏れチェックが出る', n0 >= 2 and '健康' in await pg.text_content('.chklist'), (n0, await pg.text_content('.page')))
        await pg.click('.chk-i [data-act=checkDismiss]'); await pg.wait_for_timeout(200)
        check('「気にしない」で隠せる', await pg.locator('.chk-i').count() == n0 - 1 and len((await S(pg))['profile']['dismissed']) == 1)
        await pg.click('details.hist summary'); await pg.click('[data-act=checkUndo]'); await pg.wait_for_timeout(200)
        check('もとに戻せる', await pg.locator('.chk-i').count() == n0)
        await pg.goto(URL + '#analysis/compare/' + v['id']); await pg.wait_for_timeout(300)
        await pg.click('[data-act=gapSet][data-lv=some]'); await pg.wait_for_timeout(200)
        await pg.fill('[data-gapnext]', '服を減らす日を決める'); await pg.press('[data-gapnext]', 'Tab'); await pg.wait_for_timeout(200)
        GP = (await S(pg))['gaps']; check('ギャップの判定と次の一歩を保存', len(GP) == 1 and GP[0]['level'] == 'some' and GP[0]['next'] == '服を減らす日を決める', GP)
        check('判定の数が出る', '少し足りない' in await pg.text_content('.gapsum'))
        # 23 憧れ
        await pg.goto(URL + '#ideal/muses'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=new][data-col=muses]'); await pg.fill('#sheet input[name=name]', '映画の主人公')
        await pg.fill('#sheet textarea[name=attraction]', '落ち着いた話し方'); await pg.fill('#sheet textarea[name=adopt]', '朝の散歩'); await submit(pg)
        MU = (await S(pg))['muses']; check('憧れを登録', len(MU) == 1 and MU[0]['attraction'] == '落ち着いた話し方' and MU[0]['share'] == 'private', MU)
        check('憧れのカードに惹かれたところが出る', '落ち着いた話し方' in await pg.text_content('.mugrid'))
        # 24 シナリオ比較
        await pg.goto(URL + '#plan/scenario'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=new][data-col=scenarios]'); await pg.fill('#sheet input[name=title]', '30代の働き方')
        await pg.fill('#sheet input[name=o0_name]', '会社員を続ける'); await pg.fill('#sheet textarea[name=o0_pros]', '収入が安定')
        await pg.fill('#sheet input[name=o1_name]', '独立する'); await pg.fill('#sheet input[name=o1_cost]', '2000000')
        await pg.click('#sheet [data-act=scOpt][data-op=add]'); await pg.wait_for_timeout(200)
        check('選択肢を足しても入力が残る', await pg.input_value('#sheet input[name=o0_name]') == '会社員を続ける' and await pg.locator('#sheet .optf').count() == 3)
        await pg.fill('#sheet input[name=o2_name]', '転職する')
        await pg.click(f'#sheet .optf:nth-child(2) .chk:has(input[name=leaning])'); await pg.wait_for_timeout(50)
        await pg.click(f'#sheet .optf:nth-child(1) .chk:has(input[name=o0_goalIds][value="{eng["id"]}"])')
        await submit(pg)
        SC = (await S(pg))['scenarios']
        check('シナリオを保存', len(SC) == 1 and [o['name'] for o in SC[0]['options']] == ['会社員を続ける', '独立する', '転職する'] and SC[0]['options'][1]['cost'] == 2000000, SC)
        check('気になっている選択肢と影響する目標', SC[0]['leaning'] == SC[0]['options'][1]['id'] and SC[0]['options'][0]['goalIds'] == [eng['id']])
        tt = await pg.text_content('.scn-t')
        check('比較表に項目と選択肢が並ぶ', '必要なお金' in tt and '¥2,000,000' in tt and '収入が安定' in tt and 'いま気になっている' in tt and await pg.locator('.scn-t thead th').count() == 4)
        await pg.click('.scn [data-act=edit]'); await pg.wait_for_timeout(200)
        await pg.click('#sheet .optf:nth-child(3) [data-act=scOpt][data-op=del]'); await pg.wait_for_timeout(200); await submit(pg)
        check('選択肢を外せる', len((await S(pg))['scenarios'][0]['options']) == 2)
        await pg.click('.scn [data-act=edit]'); await pg.wait_for_timeout(200)
        await pg.fill('#sheet input[name=o1_name]', ''); await pg.fill('#sheet input[name=o1_cost]', ''); await submit(pg)
        check('選択肢が1つだと保存しない', '2つ以上' in await toast(pg)); await pg.click('#sheet [data-act=closeSheet]')
        # 25 記録・振り返り
        await pg.goto(URL + '#log'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=new][data-col=lifelog]'); await pg.fill('#sheet input[name=date]', '2026-11-03')
        await pg.click('#sheet .segi:has(input[value=place])'); await pg.fill('#sheet input[name=title]', '京都の美術館'); await submit(pg)
        await pg.click('[data-act=new][data-col=lifelog]'); await pg.click('#sheet .segi:has(input[value=changed])'); await pg.fill('#sheet input[name=title]', '持ち物を減らしたくなった'); await submit(pg)
        LG = (await S(pg))['lifelog']; check('記録を登録', len(LG) == 2 and LG[0]['date'] == '2026-11-03' and LG[0]['kind'] == 'place', LG)
        check('月ごとに並ぶ', '2026年11月' in await pg.text_content('.page') and await pg.locator('.lgcard').count() == 2)
        await pg.goto(URL + '#log/entries/place'); await pg.wait_for_timeout(200)
        check('種類でしぼりこめる', await pg.locator('.lgcard').count() == 1)
        await pg.goto(URL + '#plan/goals'); await pg.wait_for_timeout(200); await pg.click(f'[data-act=edit][data-id="{eng["id"]}"]'); await pg.wait_for_timeout(200)
        await pg.click('#sheet .segi:has(input[name=status][value=done])'); await submit(pg)
        if await pg.is_visible('#sheet form[data-form=impacts]'): await pg.click('#sheet [data-act=closeSheet]')
        check('達成にすると記録をすすめる', '記録' in await toast(pg) and await pg.text_content('#toastBtn') == '記録する')
        await pg.click('#toastBtn'); await pg.wait_for_timeout(200)
        check('記録の入力に目標が入っている', await pg.input_value('#sheet input[name=title]') == eng['title'] and await pg.input_value('#sheet select[name=goalId]') == eng['id'])
        await submit(pg)
        check('達成の記録が残る', len((await S(pg))['lifelog']) == 3)
        await pg.goto(URL + '#log/changes'); await pg.wait_for_timeout(200)
        ct = await pg.text_content('.page')
        check('変更の記録に前の値が出る', '状態を変更' in ct and '前：' in ct and await pg.locator('.chrow').count() >= 1, ct[:400])
        # 26 同期の食いちがい
        await pg2.goto(URL + '#settings'); await pg2.wait_for_timeout(200); await pg2.click('[data-act=syncNow]'); await pg2.wait_for_timeout(1500)
        await pg.goto(URL + '#settings'); await pg.wait_for_timeout(200); await pg.click('[data-act=syncNow]'); await pg.wait_for_timeout(1500)
        await pg2.click('[data-act=syncNow]'); await pg2.wait_for_timeout(1500)
        vid = v['id']
        await pg.evaluate(f"import('./store.js').then(m => m.update('visions', '{vid}', {{ title: 'A案の40歳' }}))"); await pg.wait_for_timeout(300)
        await pg2.evaluate(f"import('./store.js').then(m => m.update('visions', '{vid}', {{ title: 'B案の40歳' }}))"); await pg2.wait_for_timeout(3500)
        n2 = await pg2.evaluate("import('./conflicts.js').then(m => m.CONFLICTS.length)")
        check('両方の端末で同じものを変えると食いちがいとして残る', n2 == 1, n2)
        vv = [x for x in (await S(pg2))['visions'] if x['id'] == vid][0]
        check('新しいほうが残り、もう一方は変更の記録に入る', vv['title'] == 'B案の40歳' and any(h['f'].get('title') == 'A案の40歳' for h in vv['hist']), vv['hist'][:2])
        await pg2.goto(URL + '#home'); await pg2.wait_for_timeout(200)
        check('ホームで食いちがいを知らせる', '食いちがった' in await pg2.text_content('.page'))
        await pg2.goto(URL + '#settings'); await pg2.wait_for_timeout(200)
        ct = await pg2.text_content('.cfset')
        check('設定で見比べられる', 'A案の40歳' in ct and 'B案の40歳' in ct and 'いま残っている' in ct)
        await pg2.click('[data-act=cfOther]'); await pg2.wait_for_timeout(300)
        vv = [x for x in (await S(pg2))['visions'] if x['id'] == vid][0]
        check('「もう一方にする」で入れかわる', vv['title'] == 'A案の40歳' and vv['hist'][0]['f'].get('title') == 'B案の40歳' and not await pg2.is_visible('.cfset'))
        dc = await pg.evaluate("""import('./conflicts.js').then(m => {
          const L = { visions: [{ id: 'x', u: 20, title: 'こちらで直した' }], deleted: {} }, R = { visions: [], deleted: { x: 30 } };
          const a = m.detect(L, R, { x: 10 }), b = m.detect(L, R, null), c = m.detect({ visions: [{ id: 'x', u: 10 }], deleted: {} }, R, { x: 10 });
          return [a.length, b.length, c.length]; })""")
        check('消した側と書き直した側の食いちがいも見つける（はじめての同期では出さない）', dc == [1, 0, 0], dc)
        # 27 書き出し（ZIP・CSV）と読み込み
        await pg.goto(URL + '#settings'); await pg.wait_for_timeout(300)
        async with pg.expect_download() as dl: await pg.click('[data-act=exportZip]')
        zp = await (await dl.value).path()
        import zipfile
        zf = zipfile.ZipFile(zp); names = zf.namelist()
        check('ZIPにデータ・写真・CSVが入る', 'michishirube-data.json' in names and any(x.startswith('写真/') and x.endswith('.jpg') for x in names) and 'CSV/目標.csv' in names and zf.testzip() is None, names[:8])
        gcsv = zf.read('CSV/目標.csv').decode('utf-8')
        check('CSVはExcelで文字化けしない形', gcsv.startswith('﻿目標,状態') and '\r\n' in gcsv)
        await pg.select_option('#csvKey', 'lifelog')
        async with pg.expect_download() as dl2: await pg.click('[data-act=exportCsv]')
        lcsv = open(await (await dl2.value).path(), encoding='utf-8-sig').read()
        check('CSVを1つずつ書き出せる', lcsv.startswith('日付,種類,タイトル') and '京都の美術館' in lcsv)
        ctx3, pg3, errs3 = await newpage(b)
        await pg3.click('[data-act=start]'); await pg3.goto(URL + '#settings'); await pg3.wait_for_timeout(200)
        await pg3.set_input_files('[data-import]', zp); await pg3.wait_for_timeout(300); await pg3.click('#askOk'); await pg3.wait_for_timeout(800)
        d1 = await S(pg); d3 = await S(pg3)
        check('ZIPを読み込むとデータが入る', all(len(d3[k]) == len(d1[k]) for k in ['visions', 'goals', 'scenarios', 'lifelog', 'muses']), {k: (len(d1[k]), len(d3[k])) for k in ['visions', 'goals']})
        await pg3.goto(URL + '#ideal/visions'); await pg3.wait_for_timeout(500)
        check('ZIPの写真も入る', await pg3.locator('.vcard img[src^="data:image"]').count() >= 1)
        # 28 印刷・PDF
        await pg.goto(URL + '#print'); await pg.wait_for_timeout(300)
        pt = await pg.text_content('.prdoc')
        check('印刷用のページに理想像と目標が並ぶ', '年齢別の理想像' in pt and '目標（時期の順）' in pt and 'シナリオ比較' in pt)
        await pg.click('.prctl .chk:has([data-prpart=lifelog])')
        check('入れないものを選べる', await pg.locator('.pr-sec[data-part=lifelog].pr-off').count() == 1)
        # 29 アカウントの引っ越し
        jpg0 = sum(1 for f in files.values() if f['name'].endswith('.jpg'))
        check('つないでいるアカウントを表示', (await pg.evaluate('window.__michi.M().acct')) == 'a@example.com')
        ACCT[0] = 'b@example.com'
        await pg.goto(URL + '#settings'); await pg.wait_for_timeout(200)
        await pg.click('.set [data-act=switchAcc]'); await pg.wait_for_timeout(100); await pg.click('#askOk'); await pg.wait_for_timeout(2500)
        if await pg.is_visible('#ask'): await pg.click('#askOk'); await pg.wait_for_timeout(2500)
        mm = await pg.evaluate('window.__michi.M()')
        jpg1 = sum(1 for f in files.values() if f['name'].endswith('.jpg'))
        np_ = len(await pg.evaluate("import('./model.js').then(m => m.photoIds(window.__michi.S()))"))
        check('別のアカウントに切りかえると写真も入れ直す', mm['acct'] == 'b@example.com' and not mm.get('reupLeft') and jpg1 - jpg0 == np_, (mm.get('acct'), mm.get('reupLeft'), jpg0, jpg1, np_))
        # 30 AI相談
        await pg.goto(URL + '#ai'); await pg.wait_for_timeout(200)
        await pg.click('.aimake .chk:has(input[value=goals][name=theme])'); await pg.wait_for_timeout(50)
        check('テーマで見せる内容が切りかわる', await pg.is_checked('input[name=scope][value=goals]') and not await pg.is_checked('input[name=scope][value=muses]'))
        await pg.fill('.aimake textarea[name=question]', '35歳までに何をすればいい？'); await pg.click('.aimake button[type=submit]'); await pg.wait_for_timeout(200)
        pr = await pg.input_value('#aiPrompt')
        g0 = [g for g in (await S(pg))['goals'] if g['status'] != 'dropped'][0]
        check('相談文にテーマ・データ・答え方が入る', '35歳までに何をすればいい？' in pr and g0['id'] in pr and 'michishirube_ai' in pr and 'いまの年齢' in pr)
        check('名前・生まれた年・写真は入れない', 'birthYear' not in pr and 'photos' not in pr and 'data:image' not in pr)
        await pg.click('.aimake .chk:has(input[name=noAge])'); await pg.click('.aimake button[type=submit]'); await pg.wait_for_timeout(200)
        check('年齢も外せる', 'いまの年齢' not in await pg.input_value('#aiPrompt'))
        ans = ('いい計画だと思います。英語を先に進めましょう。\n\n```json\n{ "michishirube_ai": 1, "changes": [\n'
          ' { "op": "add", "col": "goals", "data": { "title": "オンライン英会話を週2回", "whenType": "age", "age": 33, "priority": "high", "color": "red" }, "reason": "毎週の習慣にするため" },\n'
          ' { "op": "update", "col": "goals", "id": "GID", "data": { "priority": "low", "notes": "AIのメモ" }, "reason": "ほかを先に" },\n'
          ' { "op": "delete", "col": "goals", "id": "nai", "reason": "?" },\n'
          ' { "op": "add", "col": "partner", "data": { "x": 1 } },\n'
          ' { "op": "update", "col": "goals", "id": "GID", "data": { "status": "ないよ" } }\n] }\n```').replace('GID', g0['id'])
        await pg.goto(URL + '#ai/import'); await pg.wait_for_timeout(200)
        await pg.fill('.aiimp textarea[name=answer]', ans); await pg.click('.aiimp button[type=submit]'); await pg.wait_for_timeout(300)
        check('AIの答えの文章が出る', '英語を先に進めましょう' in await pg.text_content('.aiadvice') and 'michishirube_ai' not in await pg.text_content('.aiadvice'))
        check('案を1件ずつ出し、使えないものは理由つきで外す', await pg.locator('.aich').count() == 5 and await pg.locator('.aich.ng').count() == 3 and await pg.locator('[data-aich]').count() == 2)
        check('アプリにない項目は入れないと知らせる', 'color' in await pg.text_content('.aichlist'))
        ng0 = len((await S(pg))['goals'])
        await pg.click('.aich:has([data-aich="0"]) .aich-h'); await pg.click('[data-act=aiApply]'); await pg.wait_for_timeout(100); await pg.click('#askOk'); await pg.wait_for_timeout(400)
        G2 = (await S(pg))['goals']; gg = [g for g in G2 if g['id'] == g0['id']][0]
        check('選んだものだけ反映する', len(G2) == ng0 + 1 and any(g['title'] == 'オンライン英会話を週2回' and g['age'] == 33 and 'color' not in g for g in G2) and gg['priority'] == g0['priority'])
        C = (await S(pg))['consults']; check('相談の記録に残る', len(C) == 1 and C[0]['applied'] == 1 and C[0]['proposed'] == 5 and '英語' in C[0]['advice'])
        await pg.goto(URL + '#ai/history'); await pg.wait_for_timeout(200)
        check('相談の記録を見返せる', '35歳までに' in await pg.text_content('.aihist'))
        await pg.goto(URL + '#settings'); await pg.wait_for_timeout(200); await pg.click('[data-act=undoRestore]'); await pg.wait_for_timeout(100); await pg.click('#askOk'); await pg.wait_for_timeout(500)
        check('反映を「戻す前にもどす」で取り消せる', len((await S(pg))['goals']) == ng0)
        # 31 パートナー共有（ファイルで渡す）
        async def share_export(p):
            await p.goto(URL + '#partner/share'); await p.wait_for_timeout(200)
            async with p.expect_download() as d: await p.click('[data-act=shareExport]')
            return await (await d.value).path()
        async def share_import(p, path):
            await p.goto(URL + '#partner/share'); await p.wait_for_timeout(200)
            await p.set_input_files('[data-shareimport]', path); await p.wait_for_timeout(400)
        await pg.goto(URL + '#partner'); await pg.wait_for_timeout(200)
        check('はじめは共有の設定が開く', await pg.is_visible('[data-act=shareExport]'))
        await pg.fill('form[data-form=shareName] input[name=name]', 'つきの'); await pg.click('form[data-form=shareName] button'); await pg.wait_for_timeout(100)
        await pg.click('.shgrp:has([data-sharetoggle=visions]) summary'); await pg.click('.shgrp:has([data-sharetoggle=visions]) [data-act=shareAll][data-on="1"]'); await pg.wait_for_timeout(200)
        sv = [x for x in (await S(pg))['visions'] if x['share'] == 'partner']
        check('まとめて共有にできる', len(sv) >= 2)
        f1 = await share_export(pg); sh = json.load(open(f1))
        check('共有ファイルには共有したものだけ・写真やメモは入れない', sh['app'] == 'michishirube-share' and sh['from']['name'] == 'つきの' and len(sh['items']['visions']) == len(sv) and not sh['items']['goals'] and 'photos' not in json.dumps(sh['items']) and 'hist' not in json.dumps(sh['items']))
        await pg3.goto(URL + '#partner/share'); await pg3.wait_for_timeout(200)
        await pg3.fill('form[data-form=shareName] input[name=name]', 'はる'); await pg3.click('form[data-form=shareName] button'); await pg3.wait_for_timeout(100)
        await pg3.evaluate("import('./store.js').then(m => m.add('visions', { age: 40, title: 'はるの40歳', items: [{ aspect: 'look', text: '動きやすい服' }], share: 'partner' }))"); await pg3.wait_for_timeout(100)
        await share_import(pg3, f1)
        check('相手のファイルを読み込むと比較が出る', 'シンプルで上質な服' in await pg3.text_content('.page') and '動きやすい服' in await pg3.text_content('.page'))
        f2 = await share_export(pg3); await share_import(pg, f2)
        await pg.goto(URL + '#partner/compare'); await pg.wait_for_timeout(200)
        ct = await pg.text_content('.page')
        check('自分と相手の理想を見出しごとに並べる', 'つきの' in ct and 'はる' in ct and '動きやすい服' in ct and 'シンプルで上質な服' in ct)
        await pg.click('.cmprow:has-text("外見") [data-act=talkNew]'); await pg.wait_for_timeout(200)
        await pg.fill('#sheet textarea[name=mine]', 'きれいめが好き'); await submit(pg)
        T = (await S(pg))['talks']; check('比較から話し合うことを追加', len(T) == 1 and T[0]['key'] == 'asp:look' and list(T[0]['views'].values())[0]['text'] == 'きれいめが好き', T)
        f3 = await share_export(pg); await share_import(pg3, f3)
        await pg3.goto(URL + '#partner/talks'); await pg3.wait_for_timeout(200)
        check('相手が追加した話し合いが届く', 'きれいめが好き' in await pg3.text_content('.talklist'))
        await pg3.click('.talk'); await pg3.wait_for_timeout(200)
        await pg3.fill('#sheet textarea[name=mine]', '動きやすさも大事'); await pg3.click('#sheet .segi:has(input[value=agreed])'); await pg3.fill('#sheet textarea[name=agreement]', '普段は動きやすく、出かける日はきれいめ'); await submit(pg3)
        await pg3.evaluate("import('./store.js').then(m => { const v = m.list('visions').find(x => x.title === 'はるの40歳'); m.update('visions', v.id, { summary: '新しいひとこと' }); })"); await pg3.wait_for_timeout(100)
        f4 = await share_export(pg3); await share_import(pg, f4)
        t1 = (await S(pg))['talks'][0]
        check('お互いの考えと合意が合わさる', t1['status'] == 'agreed' and len(t1['views']) == 2 and 'きれいめが好き' in json.dumps(t1['views'], ensure_ascii=False) and '動きやすさも大事' in json.dumps(t1['views'], ensure_ascii=False), t1)
        await pg.goto(URL + '#partner/compare'); await pg.wait_for_timeout(200)
        check('相手の共有が変わったら知らせる', await pg.is_visible('.pnew') and '1件' in await pg.text_content('.pnew'))
        await pg.click('[data-act=pSeen]'); await pg.wait_for_timeout(100)
        check('確認したら消える', not await pg.is_visible('.pnew'))
        await pg.goto(URL + '#partner/talks'); await pg.wait_for_timeout(200); await pg.click('.talk'); await pg.wait_for_timeout(200)
        await pg.click('#sheet [data-act=talkGoal]'); await pg.wait_for_timeout(300)
        gg = [g for g in (await S(pg))['goals'] if g['title'] == '普段は動きやすく、出かける日はきれいめ']
        check('合意をふたりの計画（共有の目標）にできる', len(gg) == 1 and gg[0]['share'] == 'partner' and (await S(pg))['talks'][0]['goalId'] == gg[0]['id'])
        await pg.goto(URL + '#partner/plan'); await pg.wait_for_timeout(200)
        check('ふたりの計画に合意と目標が並ぶ', '普段は動きやすく' in await pg.text_content('.agreed') and await pg.locator('.ptl-i.me').count() >= 1)
        # 32 パートナー共有（Googleドライブ）
        await pg.goto(URL + '#partner/share'); await pg.wait_for_timeout(200)
        await pg.fill('form[data-form=shareInvite] input[name=email]', 'haru@example.com'); await pg.click('form[data-form=shareInvite] button'); await pg.wait_for_timeout(100); await pg.click('#askOk'); await pg.wait_for_timeout(800)
        link = await pg.input_value('#myShareLink'); sid = link.split('/d/')[1].split('/')[0]
        check('招待すると共有ファイルを作って相手に見られるようにする', sid in files and files[sid]['name'] == 'michishirube-share.json' and any(p_['emailAddress'] == 'haru@example.com' for p_ in PERMS.get(sid, [])))
        ctx4, pg4, errs4 = await newpage(b, 390, 844, make_drive(FILES_H))   # パートナーは別のGoogleアカウント（別のドライブ）
        await pg4.click('[data-act=start]'); await pg4.goto(URL + '#settings'); await pg4.wait_for_timeout(200); await pg4.click('[data-act=connect]'); await pg4.wait_for_timeout(2000)
        await pg4.goto(URL + '#partner/share'); await pg4.wait_for_timeout(200)
        await pg4.fill('form[data-form=shareLink] input[name=link]', link); await pg4.click('form[data-form=shareLink] button'); await pg4.wait_for_timeout(1200)
        p2 = (await S(pg4))['partner']
        check('届いたリンクを貼ると相手の最新を読む', p2 and p2['name'] == 'つきの' and len(p2['items']['visions']) >= 2, p2 and p2['name'])
        await pg.goto(URL + '#partner/share'); await pg.wait_for_timeout(200); await pg.click('[data-act=shareStop]'); await pg.wait_for_timeout(100); await pg.click('#askOk'); await pg.wait_for_timeout(800)
        d1 = await S(pg)
        check('共有をやめると相手の内容を消し、ドライブの共有も解除', d1['partner'] is None and d1['shareCfg']['email'] == '' and sid not in files and len(d1['talks']) == 1)
        # 33 My100連携
        files['m100f'] = {'name': '今年やりたい100のこと', 'parents': [], 'mime': 'folder', 'data': b''}
        m100 = {'v': 4, 'name': '', 'zzz': 'のこす', 'goals': [{'id': 'mg1', 'title': '||英会話|ひみつ||を続ける', 'cat': '', 'type': 'once', 'status': 'done', 'years': [{'y': 2026, 'st': 'in'}], 'c': 1, 'u': 1}], 'wins': [], 'logs': [], 'mems': [], 'cats': [{'id': 'c9', 'name': 'お金・資産'}], 'who': [], 'years': [2026], 'yon': {}, 'yoff': {}, 'deleted': {}, 'photoMap': {}}
        files['m100d'] = {'name': 'data-v4.json', 'parents': ['m100f'], 'mime': 'file', 'data': json.dumps(m100, ensure_ascii=False).encode()}
        await pg.goto(URL + '#plan/my100'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=m1Read]'); await pg.wait_for_timeout(800)
        check('ドライブのMy100を読む', 'ドライブから読んだMy100' in await pg.text_content('.page'))
        goals_free = [g for g in (await S(pg))['goals'] if g['status'] not in ('done', 'dropped') and g.get('state') != 'past']
        ga, gb = goals_free[0], goals_free[1]
        await pg.select_option('#m1g', ga['id']); await pg.select_option('#m1m', 'mg1'); await pg.click('[data-act=m1Link]'); await pg.wait_for_timeout(300)
        check('My100にある目標とつなぐ・本当の文字で出す', '英会話を続ける' in await pg.text_content('.page') and await pg.is_visible('.m1done'))
        await pg.click('[data-act=m1Done]'); await pg.wait_for_timeout(300)
        check('My100の「できた」をこちらに反映', [g for g in (await S(pg))['goals'] if g['id'] == ga['id']][0]['status'] == 'done')
        await pg.click(f'.m1send .chk:has([value="{gb["id"]}"])'); await pg.select_option(f'[data-m1year="{gb["id"]}"]', '2027')
        await pg.click('[data-act=m1Send]'); await pg.wait_for_timeout(100); await pg.click('#askOk'); await pg.wait_for_timeout(1200)
        md = json.loads(files['m100d']['data'])
        sent = [x for x in md['goals'] if x.get('michiId') == gb['id']]
        check('目標をMy100に送る（今年の100の形で・年のリストも）', len(sent) == 1 and sent[0]['years'] == [{'y': 2027, 'st': 'in'}] and sent[0]['status'] == 'todo' and 2027 in md['years'] and sent[0]['u'] > 1)
        check('My100の知らない項目・ほかの目標は消さない', md.get('zzz') == 'のこす' and any(x['id'] == 'mg1' for x in md['goals']))
        check('書く前にMy100の控えを取る', any(f['name'].startswith('my100-') for f in files.values()))
        gb2 = [g for g in (await S(pg))['goals'] if g['id'] == gb['id']][0]
        check('送った目標はつながる', gb2.get('my100', {}).get('id') == sent[0]['id'])
        files['m100d']['data'] = json.dumps({**md, 'v': 5}).encode()
        await pg.click('[data-act=m1Read]'); await pg.wait_for_timeout(800)
        check('My100の版がちがうときは読み書きしない', 'データの版' in await pg.text_content('.page'))
        # 34 0.10.1 メニューのまとめ・入力のしかた
        await pg.goto(URL + '#money'); await pg.wait_for_timeout(300)
        check('お金は「計画」のタブの中', await pg.locator('.tabs a[href="#money"].on').count() == 1 and await pg.locator('.side-nav a.on').text_content() == '計画')
        await pg.goto(URL + '#analysis/now'); await pg.wait_for_timeout(300)
        check('現状分析は「ふりかえり」のタブの中', await pg.locator('.tabs a[href="#log/entries"]').count() == 1 and 'ふりかえり' in await pg.text_content('.phead h1'))
        await pg.evaluate('window.__openMore = false')
        await pg.goto(URL + '#plan/goals'); await pg.wait_for_timeout(200); await pg.click('[data-act=new][data-col=goals]'); await pg.wait_for_timeout(200)
        check('はじめは名前といつごろだけ見える', await pg.is_visible('#sheet input[name=title]') and not await pg.is_visible('#sheet [name=why]'))
        await pg.fill('#sheet input[name=title]', '名前だけの目標'); await submit(pg)
        check('名前だけで目標を追加できる', any(g['title'] == '名前だけの目標' and g['status'] == 'todo' for g in (await S(pg))['goals']))
        await pg.evaluate('window.__openMore = true')
        # 35 色は「ゆめ」だけ
        await pg.goto(URL + '#settings'); await pg.wait_for_timeout(200)
        check('色は「ゆめ」で、選ぶ画面はない', await pg.evaluate('document.documentElement.dataset.theme') == 'dream' and await pg.locator('.themes').count() == 0)
        # 36 ホームのチェックで達成
        await pg.goto(URL + '#home'); await pg.wait_for_timeout(300)
        t0 = await pg.text_content('.d-list li:first-child .tx')
        await pg.click('.d-list li:first-child .d-chk'); await pg.wait_for_timeout(300)
        gd = [g for g in (await S(pg))['goals'] if g['title'] == t0][0]
        check('ホームのチェックで目標を達成にできる', gd['status'] == 'done' and await pg.text_content('#toastBtn') == '元に戻す')
        await pg.click('#toastBtn'); await pg.wait_for_timeout(300)
        check('元に戻せる', [g for g in (await S(pg))['goals'] if g['title'] == t0][0]['status'] != 'done')
        # 22 準備中の画面
        for k in ['more']:
            await pg.goto(URL + '#' + k); await pg.wait_for_timeout(120)
        check('ほかの画面も開ける', await pg.is_visible('.page'))
        check('エラーなし', not errs and not errs2 and not errs3 and not errs4, errs + errs2 + errs3 + errs4)
        await b.close()
    print(f'\n{len(ok)} OK / {len(ng)} NG')
    print('ALL OK' if not ng else 'NG: ' + ', '.join(ng))
    sys.exit(0 if not ng else 1)

asyncio.run(main())

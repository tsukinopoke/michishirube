# みちしるべ 主要操作のまとめテスト（Googleドライブは偽物で再現）
# 実行：python3 tests/test_main.py   → 最後に「ALL OK」と出ればよし
# 必要なもの：Python 3、Playwright（pip install playwright pillow → playwright install chromium）
import asyncio, json, re, pathlib, tempfile, threading, http.server, socketserver, functools, os, sys
from PIL import Image
from playwright.async_api import async_playwright

ROOT = str(pathlib.Path(__file__).resolve().parents[1])
PH = tempfile.mktemp(suffix='.png'); Image.new('RGB', (900, 600), (183, 172, 206)).save(PH)
CHROME = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)

# ---- ローカルサーバー ----
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{PORT}/index.html'

# ---- 偽のGoogleドライブ ----
files = {}; n = [0]
def nid(): n[0] += 1; return 'f%d' % n[0]
def parse_multipart(body, ct):
    b = ct.split('boundary=')[1]; meta = None; data = b''
    for part in body.split(('--' + b).encode()):
        if b'\r\n\r\n' not in part: continue
        h, c = part.split(b'\r\n\r\n', 1); c = c[:-2] if c.endswith(b'\r\n') else c
        if b'application/json; charset' in h and meta is None: meta = json.loads(c)
        elif b'Content-Type' in h: data = c
    return meta, data
async def drive(route, req):
    try:
        u = req.url; m = req.method
        from urllib.parse import urlparse, parse_qs
        pu = urlparse(u); q = parse_qs(pu.query); path = pu.path
        if 'gsi/client' in u:
            await route.fulfill(body="window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>setTimeout(()=>o.callback({access_token:'T',expires_in:3600}),10)}),revoke:()=>{}}}}", content_type='text/javascript'); return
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
        mm = re.match(r'/drive/v3/files/(\w+)', path)
        if mm:
            i = mm.group(1)
            if m == 'DELETE': files.pop(i, None); await route.fulfill(status=204, body=''); return
            if i not in files: await route.fulfill(status=404, body=''); return
            await route.fulfill(body=bytes(files[i]['data']), headers={'access-control-allow-origin': '*', 'content-type': 'application/octet-stream'}); return
        await route.fulfill(status=500, body='?')
    except Exception as e:
        print('DRIVE ERR', repr(e)); await route.fulfill(status=500, body='x')

ok = []; ng = []
def check(name, cond, detail=''):
    (ok if cond else ng).append(name); print(('OK  ' if cond else 'NG  ') + name + ('' if cond else '  ' + str(detail)))

async def newpage(b, w=1440, h=900):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('dialog', lambda d: (errs.append('DIALOG ' + d.message), asyncio.ensure_future(d.dismiss())))
    await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    await pg.route('**/accounts.google.com/**', drive)
    await pg.route('**/www.googleapis.com/**', drive)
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
        check('PCは左メニュー9項目', await pg.locator('.side-nav a').count() == 9)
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
        check('ホームに年表・ひとこと・ボード', '42' in await pg.text_content('.tl') and '旅と静かな暮らし' in txt and await pg.locator('.mgrid .mg').count() >= 3)
        check('年齢と西暦（42歳＝2037年）', '2037' in await pg.text_content('.tl'))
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
        # 18 準備中の画面
        for k in ['plan', 'analysis', 'money', 'log', 'partner', 'ai', 'more']:
            await pg.goto(URL + '#' + k); await pg.wait_for_timeout(120)
        check('ほかの画面も開ける', await pg.is_visible('.page'))
        check('エラーなし', not errs and not errs2, errs + errs2)
        await b.close()
    print(f'\n{len(ok)} OK / {len(ng)} NG')
    print('ALL OK' if not ng else 'NG: ' + ', '.join(ng))
    sys.exit(0 if not ng else 1)

asyncio.run(main())

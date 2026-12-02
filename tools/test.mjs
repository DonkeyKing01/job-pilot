// 用无头浏览器把原型逐页打开检查，或者跑一段流程脚本。
// 需要 Node 22 以上，本机装有 Chrome 或 Edge。不用安装任何依赖。
//
//   node tools/test.mjs --routes=/s/home,/s/jobs,/s/apps/a9               逐页检查求职者端
//   node tools/test.mjs --routes=/e/home,/e/cands --role=hr               企业端，按角色进入
//   node tools/test.mjs --script=tools/flows/main.js                      跨端主线：从投递到接受 Offer
//   node tools/test.mjs --script=tools/flows/seeker.js                    求职者端的各个分支
//   node tools/test.mjs --script=tools/flows/ent.js --role=hr --routes=/e/home    企业端的各个分支
//
// 逐页检查会报出：页面报错、内容超出右边界、按钮和标签折行、出现破折号、出现 undefined 或 NaN 这类字样，
// 以及控制台里的 error 和 warning。最后一行是 OK 或 FAILED，有问题时退出码是 1。
// 每次运行都从初始数据开始，用的是单独的浏览器配置，不影响你自己浏览器里的数据。
//
// 参数：
//   --routes=a,b,c     要打开的页面，默认 /s/home
//   --role=hr          用哪个账号进入：seeker（默认）、hr、mgr、itv
//   --w=1440 --h=900   窗口大小
//   --shot=目录        每页截一张图存到这个目录；再加 --full 截整页
//   --script=文件      在页面里执行这个文件并打印返回值，可以用下面 window.T 里的辅助函数
//   --pdf=文件         把最后打开的页面存成 PDF；--pre=表达式 在这之前先执行一句
//   --url=地址         检查线上的站点，默认是本地的 prototype/index.html
//   --wait=毫秒        每页打开后多等一会儿再检查，默认 150
//   --keep             不清空数据，接着上一次的状态
//   --v                逐页检查时，没问题的页面也打印一行
//   --noend            跑流程脚本并截图时，结束后不再多截一张
// 找不到浏览器时，用环境变量 CHROME_PATH 指定它的路径。
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
const W = Number(opt.w || 1440), H = Number(opt.h || 900);
const HERE = dirname(fileURLToPath(import.meta.url)), REPO = resolve(HERE, '..');
const findBrowser = () => {
  const env = process.env, win = [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter(Boolean);
  return [env.CHROME_PATH]
    .concat(win.map(p => join(p, 'Google', 'Chrome', 'Application', 'chrome.exe')), win.map(p => join(p, 'Microsoft', 'Edge', 'Application', 'msedge.exe')))
    .concat(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'])
    .filter(Boolean).find(p => existsSync(p));
};
const CHROME = findBrowser();
if (!CHROME) { console.error('没找到 Chrome 或 Edge。请用环境变量 CHROME_PATH 指定浏览器程序的路径。'); process.exit(1); }
if (typeof WebSocket === 'undefined') { console.error('需要 Node 22 或更高版本，当前是 ' + process.version + '。'); process.exit(1); }
const PORT = 9400 + Math.floor(Math.random() * 400);
/* 每次运行用一份临时的浏览器配置，结束后删掉 */
const profile = join(HERE, '.tmp', 'chrome-profile-' + PORT);
mkdirSync(profile, { recursive: true });
const base = opt.url || pathToFileURL(join(REPO, 'prototype', 'index.html')).href;
const routes = opt.routes ? String(opt.routes).split(',') : ['/s/home'];
const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--disable-extensions', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, nextId = 1; const pending = new Map(); const errors = []; let doShot = () => {};
const send = (method, params = {}, sessionId) => { const id = nextId++; const m = { id, method, params }; if (sessionId) m.sessionId = sessionId; ws.send(JSON.stringify(m)); return new Promise((res, rej) => pending.set(id, { res, rej, method })); };
let failed = 0;
try {
  let ver; for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) { ver = await r.json(); break; } } catch {} await sleep(150); }
  if (!ver) throw new Error('浏览器没有启动：' + CHROME);
  ws = new WebSocket(ver.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let cur = '';
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.rej(new Error(p.method + ': ' + m.error.message)); else p.res(m.result); return; }
    if (m.method === 'Runtime.bindingCalled' && m.params.name === 'jpShot') { doShot(m.params.payload); return; }
    if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; errors.push({ at: cur, t: 'exception', m: (d.exception && d.exception.description || d.text || '').split('\n').slice(0, 3).join(' | ') }); }
    if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) errors.push({ at: cur, t: m.params.type, m: m.params.args.map(a => a.value || a.description || '').join(' ').split('\n').slice(0, 3).join(' | ') });
  };
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: S } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, S); await send('Runtime.enable', {}, S); await send('Runtime.addBinding', { name: 'jpShot' }, S);
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: Number(opt.dpr || 1), mobile: false }, S);
  const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, S); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text); return r.result.value; };
  const first = base + '#' + routes[0];
  cur = routes[0];
  await send('Page.navigate', { url: first }, S);
  await sleep(900);
  if (!opt.keep) await ev(`(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} if (window.JP) { JP.reset(); } return 1; })()`);
  if (opt.role) await ev(`JP.setMe(${JSON.stringify(opt.role)}, ${JSON.stringify(routes[0])}); 1`);
  await ev('document.fonts.ready.then(() => true)');
  // 流程脚本里能用的辅助函数：
  //   T.go(路径)  T.as(账号, 路径)  T.click(按钮文字, 范围)  T.btn(按钮文字, 范围)  T.type(选择器, 文字)
  //   T.has(文字)  T.q(选择器)  T.qa(选择器)  T.err()  T.idle() 等助手处理完  T.sleep(毫秒)  T.shot(名字)
  // 按钮按去掉空白后的文字匹配。
  await ev(`window.T = {
    sleep: ms => new Promise(r => setTimeout(r, ms)),
    go: async p => { JP.go(p); await T.sleep(260); },
    as: async (id, p) => { JP.setMe(id, p); await T.sleep(300); },
    q: sel => document.querySelector(sel), qa: sel => [...document.querySelectorAll(sel)],
    btn: (text, root) => [...(root || document).querySelectorAll('button, a.nav, a.lane, a')].find(b => b.textContent.replace(/\\s+/g, '').includes(text.replace(/\\s+/g, '')) && !b.disabled),
    click: async (text, root) => { const b = T.btn(text, root); if (!b) throw new Error('找不到按钮：' + text + ' @ ' + location.hash); b.click(); await T.sleep(220); return true; },
    has: text => document.body.innerText.includes(text),
    err: () => { const e = document.querySelector('.err'); return e ? e.textContent : ''; },
    type: async (sel, text) => { const el = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!el) throw new Error('找不到输入框：' + sel); const set = Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set; set.call(el, text); el.dispatchEvent(new Event('input', { bubbles: true })); await T.sleep(60); },
    shot: name => new Promise(r => { (window.__shotDone = window.__shotDone || {})[name] = r; window.jpShot(name); }),
    idle: async () => { for (let i = 0; i < 80 && JP.U.busy; i++) await T.sleep(150); await T.sleep(200); }
  }; 1`);
  const diagExpr = `(() => { const vw = innerWidth, o = { hash: location.hash, err: T.err(), over: [], wrap: [], dash: (document.body.innerText.match(/[\\u2014\\u2013]/g) || []).length, bad: (document.body.innerText.match(/undefined|NaN|\\[object|null(?![a-z])/g) || []).slice(0, 5) };
    for (const el of document.querySelectorAll('#app *')) { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue; const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const tag = el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\\s+/).join('.') : '');
      let p = el.parentElement, clip = false; while (p && p.id !== 'app') { const ps = getComputedStyle(p); if (/(auto|scroll|hidden)/.test(ps.overflowX)) { clip = true; break; } p = p.parentElement; }
      if (!clip && r.right > vw + 1) o.over.push(tag + ' right=' + Math.round(r.right));
      if (el.matches('button.btn, .tag, .ev, .due, .stamp, .tabs button, .stepper a')) { const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n, tops = []; while ((n = tw.nextNode())) { if (!n.nodeValue.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n); tops.push(...[...rg.getClientRects()].map(q => q.top)); } if (tops.length && Math.max(...tops) - Math.min(...tops) > 8) o.wrap.push(tag + ' "' + el.textContent.trim().slice(0, 14) + '"'); }
    } o.over = o.over.slice(0, 6); o.wrap = o.wrap.slice(0, 6); return o; })()`;
  if (opt.shot) mkdirSync(resolve(String(opt.shot)), { recursive: true });
  const shot = async name => { const full = opt.full ? await ev(`(() => { const p = document.querySelector('.page, .ws-scroll, .desk, .flow-wrap'); return p ? Math.max(innerHeight, p.scrollHeight + 80) : innerHeight; })()`) : H;
    if (opt.full && full > H) { await send('Emulation.setDeviceMetricsOverride', { width: W, height: Math.min(full, 6000), deviceScaleFactor: 1, mobile: false }, S); await sleep(200); }
    const { data } = await send('Page.captureScreenshot', { format: 'png' }, S); const f = resolve(String(opt.shot), name.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') + '.png'); writeFileSync(f, Buffer.from(data, 'base64'));
    if (opt.full && full > H) await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false }, S); };
  doShot = async name => { try { if (opt.shot) await shot(name); } catch (e) { console.log('shot failed ' + name + ' ' + e.message); } await ev(`window.__shotDone[${JSON.stringify(name)}](), 1`); };
  if (opt.script) {
    cur = 'script';
    const code = readFileSync(String(opt.script), 'utf8');
    const out = await ev(`(async () => { ${code} })()`);
    console.log('SCRIPT ' + JSON.stringify(out, null, 1));
    /* 流程脚本返回 {ok: false} 表示有步骤没通过；数据自查脚本返回的 bad 里是查出来的矛盾 */
    if (out && typeof out === 'object' && out.ok === false) { const bad = (out.steps || []).filter(x => typeof x === 'string' && x[0] === '✗'); failed += bad.length || 1; }
    if (out && Array.isArray(out.bad)) failed += out.bad.length;
    if (opt.shot && !opt.noend) await shot('script_end');
  } else {
    for (const r of routes) {
      cur = r;
      await ev(`T.go(${JSON.stringify(r)})`);
      await sleep(Number(opt.wait || 150));
      const d = await ev(diagExpr);
      const bad = d.err || d.over.length || d.wrap.length || d.dash || d.bad.length;
      if (bad) { failed++; console.log('!! ' + r + ' ' + JSON.stringify(d)); } else if (opt.v) console.log('ok ' + r);
      if (opt.shot) await shot(r);
      if (opt.pre) { await ev(String(opt.pre) + ', 1'); await sleep(300); }
      if (opt.pdf) { const { data } = await send('Page.printToPDF', { printBackground: true, preferCSSPageSize: false, paperWidth: 8.27, paperHeight: 11.69, marginTop: 0.5, marginBottom: 0.5, marginLeft: 0.5, marginRight: 0.5 }, S); writeFileSync(resolve(String(opt.pdf)), Buffer.from(data, 'base64')); console.log('PDF 已保存：' + opt.pdf); }
    }
  }
  const errs = errors.filter(e => !/favicon/.test(e.m));
  if (errs.length) { failed += errs.length; console.log('CONSOLE ' + JSON.stringify(errs.slice(0, 25), null, 1)); }
  console.log(failed ? `FAILED: ${failed} 处问题` : `OK: ${opt.script ? '流程脚本' : routes.length + ' 个页面'}没有发现问题`);
  await send('Browser.close').catch(() => {});
} catch (e) { console.error('ERROR', e.message); if (errors.length) console.log('CONSOLE ' + JSON.stringify(errors.slice(0, 10), null, 1)); process.exitCode = 1; }
finally { try { ws && ws.close(); } catch {} await sleep(300); try { proc.kill(); } catch {} await sleep(300); try { if (existsSync(profile)) rmSync(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 }); } catch {} }
if (failed) process.exitCode = 1;

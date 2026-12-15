import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { availableParallelism, platform, release, tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import process from 'node:process';

// Optional test runner. It serves the built app and frozen fixtures locally only.
const root = fileURLToPath(new URL('../', import.meta.url));
const dist = resolve(root, 'dist');
const fixtureDir = join(root, 'src/lib/benchmark/fixtures');
const ticks = ['AAPL', 'MSFT', 'NVDA'];
const cache = new Map(await Promise.all(ticks.map(async (ticker) => [ticker, `{"facts":${await readFile(join(fixtureDir, `${ticker}.json`), 'utf8')}}`])));
await readFile(join(dist, 'index.html'));
const runCount = Number(process.env.PERF_RUNS ?? 5);
if (!Number.isInteger(runCount) || runCount < 1 || runCount > 10) throw new Error('PERF_RUNS must be an integer from 1 to 10');
const contentTypes = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const seen = [];
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'GET') { res.writeHead(405).end(); return; }
    const u = new URL(req.url, 'http://127.0.0.1');
    if (u.pathname === '/api/sec-facts' && cache.has(u.searchParams.get('ticker'))) {
      const ticker = u.searchParams.get('ticker');
      seen.push(ticker);
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(cache.get(ticker));
      return;
    }
    const path = resolve(dist, `.${decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname)}`);
    if (!path.startsWith(dist + sep)) { res.writeHead(404).end(); return; }
    const body = await readFile(path);
    res.writeHead(200, { 'Content-Type': contentTypes[extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = `http://127.0.0.1:${server.address().port}`;
const profile = await mkdtemp(join(tmpdir(), 'invested-browser-fixtures-'));
const args = ['--headless=new', '--disable-dev-shm-usage', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--no-first-run', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'];
if (process.env.CHROME_NO_SANDBOX === '1') args.unshift('--no-sandbox');
const chrome = spawn(process.env.CHROME_BIN ?? 'google-chrome', args, { stdio: 'ignore' });
let launchError;
chrome.on('error', (error) => { launchError = error; });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, label) {
  const deadline = Date.now() + 12_000;
  while (Date.now() < deadline) {
    if (launchError) throw launchError;
    try { const result = await fn(); if (result) return result; } catch (e) { if (e?.fatal) throw e; }
    await pause(30);
  }
  throw Error(`Timeout waiting for ${label}`);
}
let ws;
try {
  const port = await until(async () => (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0], 'Chrome DevTools');
  const target = await until(async () => (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((p) => p.type === 'page'), 'browser page');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const pending = new Map();
  let id = 0;
  let blocked = 0;
  const cdp = (method, params = {}) => new Promise((res, rej) => {
    const seq = ++id;
    const timeout = setTimeout(() => { pending.delete(seq); rej(Error(`Chrome operation timed out: ${method}`)); }, 8_000);
    pending.set(seq, [res, rej, timeout]);
    ws.send(JSON.stringify({ id: seq, method, params }));
  });
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.method === 'Fetch.requestPaused') {
      const { requestId, request } = msg.params;
      const u = new URL(request.url);
      const local = u.origin === origin || u.protocol === 'data:' || u.protocol === 'blob:';
      if (!local) blocked++;
      void cdp(local ? 'Fetch.continueRequest' : 'Fetch.failRequest', local ? { requestId } : { requestId, errorReason: 'BlockedByClient' }).catch(() => {});
      return;
    }
    if (!pending.has(msg.id)) return;
    const [res, rej, timeout] = pending.get(msg.id);
    pending.delete(msg.id);
    clearTimeout(timeout);
    if (msg.error) rej(Error(msg.error.message)); else res(msg.result);
  };
  const evaluate = async (expression) => {
    const out = await cdp('Runtime.evaluate', { expression, returnByValue: true });
    if (out.exceptionDetails) throw Object.assign(new Error(out.exceptionDetails.exception?.description ?? out.exceptionDetails.text), { fatal: true });
    return out.result.value;
  };
  await cdp('Page.enable');
  await cdp('Network.enable');
  await cdp('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  const browser = await cdp('Browser.getVersion');
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `if(location.origin===${JSON.stringify(origin)}) {localStorage.setItem('invested.guest.v1','1');localStorage.setItem('invested_language_preference','en');const o=new MutationObserver(()=>{if(document.querySelector('form.welcome-composer textarea')){window.__composerMs=performance.now();o.disconnect()}});o.observe(document,{subtree:true,childList:true});}` });
  const scenarios = [
    ['calculator', 'Calculate sqrt(25)', '', '= 5'],
    ['earnings-first', "Show me Apple's revenue", 'earnings-card', '478,834,000,000'],
    ['earnings-repeat', "Show me Apple's revenue", 'earnings-card', '478,834,000,000'],
    ['comparison-first', 'Compare Apple, Microsoft and Nvidia', 'sec-comparison-card', 'Filings comparison · AAPL · MSFT · NVDA'],
    ['comparison-repeat', 'Compare Apple, Microsoft and Nvidia', 'sec-comparison-card', 'Filings comparison · AAPL · MSFT · NVDA'],
  ];
  console.log(JSON.stringify({ protocol: 'invested-browser-fixtures-v1', browser: browser.product, node: process.version, platform: platform(), release: release(), processors: availableParallelism(), viewport: [1280, 900], runs: runCount, httpCache: 'disabled', backend: 'loopback frozen fixtures', clock: 'browser performance.now' }));
  const results = [];
  for (let trial = 1; trial <= runCount; trial++) {
    seen.length = 0;
    const denied0 = blocked;
    await cdp('Page.navigate', { url: 'about:blank' });
    await until(() => evaluate("location.href==='about:blank'"), 'blank page');
    await cdp('Page.navigate', { url: origin + '/' });
    const nav = await until(() => evaluate(`(()=>{const n=performance.getEntriesByType('navigation')[0];if(!window.__composerMs||!n?.domContentLoadedEventEnd||!document.querySelector('[data-testid=guest-banner]'))return null;return {ttfbMs:n.responseStart,dclMs:n.domContentLoadedEventEnd,composerMs:window.__composerMs};})()`), 'guest composer');
    const replies = [];
    for (const [i, [id, question, card, marker]] of scenarios.entries()) {
      await evaluate(`(()=>{const b=document.querySelector('form.welcome-composer textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(b,${JSON.stringify(question)});b.dispatchEvent(new InputEvent('input',{bubbles:true}));})()`);
      await until(() => evaluate("!!document.querySelector('form.welcome-composer button[type=submit]:enabled')"), 'enabled submit');
      await evaluate(`(()=>{window.__reply=null;const started=performance.now();const o=new MutationObserver(()=>{const t=document.querySelector('[data-orbit-thread]');const r=t?.querySelector('[data-orbit-message=copilot]:nth-child(${2*(i+1)})');if(r?.querySelector('.orbit-turn-actions')&&t.getAttribute('aria-busy')==='false'){window.__reply={ms:performance.now()-started,pass:(${JSON.stringify(card)}===''||!!r.querySelector('[data-testid='+${JSON.stringify(card)}+']'))&&r.innerText.includes(${JSON.stringify(marker)})};o.disconnect()}});o.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-busy']});document.querySelector('form.welcome-composer button[type=submit]').click()})()`);
      const result = await until(() => evaluate('window.__reply'), id);
      replies.push({ id, ...result });
    }
    const hitCount = seen.reduce((m, k) => ({...m, [k]: (m[k] ?? 0) + 1}), {});
    const result = { trial, nav, replies, fixtureRequests: hitCount, blockedExternalAttempts: blocked - denied0 };
    results.push(result);
    console.log(JSON.stringify(result));
    if (!replies.every((r) => r.pass) || seen.length !== 8 || hitCount.AAPL !== 4 || hitCount.MSFT !== 2 || hitCount.NVDA !== 2) throw Error('Fixture result or request-budget regression');
  }
  const stats = (numbers) => {
    const sorted = [...numbers].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    return { n: sorted.length, medianMs: Math.round(median), minMs: Math.round(sorted[0]), maxMs: Math.round(sorted.at(-1)) };
  };
  console.log(JSON.stringify({ summary: {
    navigation: Object.fromEntries(['ttfbMs', 'dclMs', 'composerMs'].map(k => [k, stats(results.map(r => r.nav[k]))])),
    reply: Object.fromEntries(scenarios.map(([id], i) => [id, stats(results.map(r => r.replies[i].ms))])),
  } }));
} finally {
  ws?.close();
  if (chrome.exitCode === null && chrome.pid) {
    chrome.kill();
    await Promise.race([once(chrome, 'exit'), pause(2_000)]);
  }
  server.closeAllConnections();
  server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 2 });
}

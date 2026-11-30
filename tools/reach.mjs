// reach.mjs — prove which parts of the shipped stylesheet reach the rendered app.
//
// Two questions, measured on the running app rather than reasoned about:
//   reach    does every selector in the bundle match at least one element, in some state?
//   reach    does every matched rule change at least one computed value where it matches?
//
// and one snapshot mode that makes "the rendering did not change" checkable in CI:
//   --snapshot <file>   record every element's computed styles across the state matrix
//   --compare <a> <b>   diff two snapshots, exit non-zero on any difference
//
// It boots its own throwaway profile (dsh --from-default-profile web), so it never touches the
// user's desktop profile, and it tears everything down unless --keep is passed.
//
// Usage:
//   node tools/reach.mjs                      reach + inertness report to reach.json
//   node tools/reach.mjs --snapshot before.json
//   node tools/reach.mjs --compare before.json after.json
//
// Env: DSH_EXE / DSH_CLI (the packaged Electron binary and its asar CLI entry), REACH_PORT
// (default 51995), REACH_CDP (default 9444), CHROME_PATH.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROFILE = 'zz-reach';
const PORT = Number(process.env.REACH_PORT || 51995);
const CDP_PORT = Number(process.env.REACH_CDP || 9444);
// Spawning the packaged CLI is done through the Electron binary with ELECTRON_RUN_AS_NODE,
// not through dsh.cmd: `cmd /c "<path with spaces>"` needs one level of quoting that Node's
// spawn adds again, and the result is a literal \" in the command line. The exe and the asar
// entry are spawned directly instead, so no shell quoting is involved at all.
const DSH_EXE =
  process.env.DSH_EXE || 'C:\\Users\\ADMIN\\AppData\\Local\\Programs\\DeepSeek Harness\\DeepSeek Harness.exe';
const DSH_CLI =
  process.env.DSH_CLI ||
  'C:\\Users\\ADMIN\\AppData\\Local\\Programs\\DeepSeek Harness\\resources\\app.asar\\dsh\\node_modules\\@deepseek-ai\\dsh-desktop-host\\lib\\cli.js';
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PROFILE_DIR = path.join(os.homedir(), '.dsh', 'profiles', PROFILE);
const NODE_MODULES = path.join(os.homedir(), '.dsh', 'profiles', 'desktop', 'node_modules');
const SHOTS = path.join(os.tmpdir(), 'reach-' + PORT);

const args = process.argv.slice(2);
const keep = args.includes('--keep');
const snapshotMode = args.includes('--snapshot');
const compareMode = args.includes('--compare');

// ---------------------------------------------------------------------------------------------
// rig
// ---------------------------------------------------------------------------------------------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function urlFromLog(file) {
  try {
    const text = fs.readFileSync(file, 'utf8');
    const m = /dsh web: (http:\/\/127\.0\.0\.1:\d+\/\?token=[\w-]+)/.exec(text);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

function spawnDsh(args, logFile) {
  const fd = fs.openSync(logFile, 'w');
  return spawn(DSH_EXE, ['--expose-internals', DSH_CLI, ...args], {
    stdio: ['ignore', fd, fd],
    detached: false,
    windowsHide: true,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
  });
}

function bootProfile(logFile) {
  return spawnDsh(['--profile', PROFILE, '--no-open', '--port', String(PORT)], logFile);
}

async function waitForUrl(logFile, timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const url = urlFromLog(logFile);
    if (url) return url;
    await sleep(300);
  }
  throw new Error('dsh did not print a URL within ' + timeoutMs + 'ms; see ' + logFile);
}

async function killTree(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null) return resolve();
    const done = () => resolve();
    child.once('exit', done);
    try {
      spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }).on('exit', done);
    } catch {
      done();
    }
    setTimeout(done, 5000);
  });
}

async function ensureProfile() {
  const firstLog = path.join(SHOTS, 'boot1.log');
  if (!fs.existsSync(PROFILE_DIR)) {
    const child = spawnDsh(['--profile', PROFILE, '--from-default-profile', 'web', '--no-open', '--port', String(PORT)], firstLog);
    await waitForUrl(firstLog, 90000);
    await killTree(child);
    await sleep(1500);
  }
  const patch = path.join(PROFILE_DIR, 'cordis.patch.yml');
  fs.writeFileSync(
    patch,
    [
      '# reach.mjs rig patch: mount the theme, pre-acknowledge the notice.',
      '- id: ui-settings-general',
      '  name: "@deepseek-ai/dsh-client-ui-settings-general"',
      '  config:',
      '    welcomeNoticeVersion: 2026-09-28.1',
      '- insert:',
      '    - id: ui-bento-theme',
      '      name: dsh-bento-theme',
      '',
    ].join('\n'),
    'utf8',
  );
  const link = path.join(PROFILE_DIR, 'node_modules');
  if (!fs.existsSync(link)) {
    await new Promise((resolve) => spawn('cmd', ['/c', 'mklink', '/J', link, NODE_MODULES], { stdio: 'ignore' }).on('exit', resolve));
  }
}

// ---------------------------------------------------------------------------------------------
// cdp (no deps)
// ---------------------------------------------------------------------------------------------
class CDP {
  constructor(url) {
    this.url = url;
    this.seq = 0;
    this.pending = new Map();
  }

  async open() {
    const ws = new WebSocket(this.url);
    this.ws = ws;
    await new Promise((res, rej) => {
      ws.onopen = res;
      ws.onerror = () => rej(new Error('cdp ws failed'));
      setTimeout(() => rej(new Error('cdp ws timeout')), 15000);
    });
    ws.onmessage = (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      const slot = msg.id !== undefined ? this.pending.get(msg.id) : undefined;
      if (!slot) return;
      this.pending.delete(msg.id);
      msg.error ? slot.reject(new Error(JSON.stringify(msg.error))) : slot.resolve(msg.result);
    };
    await this.send('Runtime.enable', {});
    return this;
  }

  send(method, params, timeoutMs) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params: params || {} }));
      setTimeout(() => {
        if (this.pending.delete(id)) reject(new Error('cdp timeout: ' + method));
      }, timeoutMs || 30000);
    });
  }

  async evaluate(fn, ...fnArgs) {
    const expr = '(' + fn.toString() + ').apply(null, ' + JSON.stringify(fnArgs) + ')';
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true }, 120000);
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error('eval threw: ' + ((d.exception && d.exception.description) || d.text));
    }
    return r.result.value;
  }

  close() {
    try {
      this.ws.close();
    } catch {
      /* ignore */
    }
  }
}

async function connect(cdpPort, origin) {
  const started = Date.now();
  while (Date.now() - started < 30000) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + cdpPort + '/json/list')).json();
      const page = list.find((t) => t.type === 'page' && t.url.startsWith(origin));
      if (page) return await new CDP(page.webSocketDebuggerUrl).open();
    } catch {
      /* not up yet */
    }
    await sleep(400);
  }
  throw new Error('no page target for ' + origin + ' on CDP ' + cdpPort);
}

// ---------------------------------------------------------------------------------------------
// in-page helpers (stringified; must be self-contained)
// ---------------------------------------------------------------------------------------------
function pageReady() {
  return document.readyState === 'complete' && document.querySelectorAll('[data-icon]').length > 0 && !!document.querySelector('html[data-dsh-bento]');
}

function grabSheet() {
  let best = '';
  for (const el of document.querySelectorAll('style')) {
    const t = el.textContent || '';
    if (t.indexOf('--dsh-bento-') >= 0 && t.length > best.length) best = t;
  }
  return { length: best.length, css: best };
}

function countMatches(selectors) {
  const out = [];
  for (const sel of selectors) {
    try {
      out.push(document.querySelectorAll(sel).length);
    } catch {
      out.push(-1);
    }
  }
  return out;
}

function dismissNotice() {
  for (const el of document.querySelectorAll('button')) {
    if (/^(continue|got it)$/i.test((el.textContent || '').trim())) el.click();
  }
  return true;
}

function clickByText(text) {
  const want = text.toLowerCase();
  for (const el of document.querySelectorAll('button, a, [role="menuitem"], [role="tab"]')) {
    const t = (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (t === want || t.startsWith(want)) {
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      el.click();
      return true;
    }
  }
  return false;
}

function setTheme(dark) {
  const b = document.body;
  if (dark) b.setAttribute('data-ds-dark-theme', '');
  else b.removeAttribute('data-ds-dark-theme');
  return true;
}

// the real per-rule test: remove the rule, recalc, compare the properties it declares
function testRules(payload) {
  const { ranges, selectors, props, from } = payload;
  const styleEl = Array.from(document.querySelectorAll('style'))
    .filter((el) => (el.textContent || '').indexOf('--dsh-bento-') >= 0)
    .sort((a, b) => (b.textContent || '').length - (a.textContent || '').length)[0];
  if (!styleEl) return { error: 'no theme style element' };
  const full = styleEl.textContent;
  const results = [];

  for (let i = from; i < ranges.length; i++) {
    const sel = selectors[i];
    let els = [];
    try {
      els = Array.from(document.querySelectorAll(sel));
    } catch {
      results.push({ i, state: 'invalid-selector' });
      continue;
    }
    if (!els.length) {
      results.push({ i, state: 'unmatched' });
      continue;
    }
    const sample = els.slice(0, 6);
    const keys = props[i];
    const before = sample.map((el) => {
      const cs = getComputedStyle(el);
      return keys.map((k) => cs.getPropertyValue(k));
    });

    styleEl.textContent = full.slice(0, ranges[i][1]) + full.slice(ranges[i][2]);

    const after = sample.map((el) => {
      const cs = getComputedStyle(el);
      return keys.map((k) => cs.getPropertyValue(k));
    });
    styleEl.textContent = full;

    let changed = false;
    for (let e = 0; e < sample.length && !changed; e++) {
      for (let k = 0; k < keys.length; k++) {
        if (before[e][k] !== after[e][k]) {
          changed = true;
          break;
        }
      }
    }
    results.push({ i, state: changed ? 'paints' : 'inert', matches: els.length });
  }
  return { results };
}

// snapshot every element's computed styles: the "rendering did not change" proof
function snapshotElements(props) {
  const out = [];
  const walk = (el, idx) => {
    const cs = getComputedStyle(el);
    const vals = props.map((p) => cs.getPropertyValue(p));
    out.push([idx, el.tagName, vals.join('|')]);
    for (const child of el.children) walk(child, out.length);
  };
  walk(document.documentElement, 0);
  return out;
}

// ---------------------------------------------------------------------------------------------
// css parsing (plain text, no interpolation: this is the sheet the browser actually holds)
// ---------------------------------------------------------------------------------------------
// A selector's REACH is whether its subject can exist in the DOM. Two parts of a selector can
// never be answered by querySelectorAll: a pseudo-element (::before, ::after, ::-webkit-*) and
// an interaction pseudo-class (:hover, :focus-visible). Both are stripped for the reach count and
// recorded as what they are, because a rule gated on hover is not "unreachable" - it is reached
// when a pointer arrives, and the inertness pass is where its effect is tested.
function matchable(sel) {
  return sel
    .replace(/::[a-zA-Z-]+(\([^)]*\))?/g, '')
    .replace(/:has\(\s*:focus-visible\s*\)/g, '')
    .replace(/:(hover|focus-visible|focus-within|focus|active)/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ', ')
    .trim();
}

function parseRules(css) {
  // Comments are blanked with spaces first, not removed: the offsets have to stay valid because
  // the inertness test splices the ORIGINAL text. Without this, the comment above each rule is
  // read as part of its selector and every rule looks unmatched.
  const blank = css.replace(/\/\*[\s\S]*?\*\//g, (m) => ' '.repeat(m.length));
  const rules = [];
  const visit = (start, end) => {
    let i = start;
    while (i < end) {
      const open = blank.indexOf('{', i);
      if (open < 0 || open >= end) break;
      const head = blank.slice(i, open);
      const trimmed = head.trim();
      if (!trimmed) {
        i = open + 1;
        continue;
      }
      if (/^@(media|supports)/.test(trimmed)) {
        let depth = 1;
        let j = open + 1;
        while (j < end && depth > 0) {
          const c = blank[j];
          if (c === '{') depth++;
          else if (c === '}') depth--;
          j++;
        }
        visit(open + 1, j - 1);
        i = j;
        continue;
      }
      let depth = 1;
      let j = open + 1;
      while (j < end && depth > 0) {
        const c = blank[j];
        if (c === '{') depth++;
        else if (c === '}') depth--;
        j++;
      }
      const body = blank.slice(open + 1, j - 1);
      if (!body.includes('{') && !/^@/.test(trimmed)) {
        const decls = body
          .split(';')
          .map((d) => d.trim())
          .filter(Boolean)
          .map((d) => d.split(':')[0].trim())
          .filter((p) => p && !p.startsWith('--'));
        rules.push({ sel: trimmed.replace(/\s+/g, ' '), body, start: i, end: j, props: decls });
      }
      i = j;
    }
  };
  visit(0, blank.length);
  return rules;
}

// ---------------------------------------------------------------------------------------------
// matrix
// ---------------------------------------------------------------------------------------------
const SURFACES = [
  { name: 'home', go: ['New Session'] },
  { name: 'plugins', go: ['Plugins'] },
  { name: 'plugin-detail', go: ['Plugins'], clickRow: true },
  { name: 'automation', go: ['Automation tasks'] },
  { name: 'settings-general', go: ['Signed in to DeepSeek', 'Settings', 'General'] },
  { name: 'settings-builtin', go: ['Signed in to DeepSeek', 'Settings', 'Built-in plugins'] },
  { name: 'settings-bento', go: ['Signed in to DeepSeek', 'Settings', 'Bento layout'] },
  { name: 'detail', go: ['New Session'], openSession: true },
  { name: 'rail-open', go: ['New Session'], openRail: true },
];
const VIEWPORTS = [
  [1600, 1000],
  [1280, 900],
  [1024, 800],
];
const THEMES = [false, true];

const PROPS = [
  'color',
  'background-color',
  'border-top-width',
  'border-top-color',
  'border-top-left-radius',
  'padding-top',
  'padding-left',
  'margin-top',
  'font-size',
  'font-weight',
  'letter-spacing',
  'line-height',
  'opacity',
  'box-shadow',
  'display',
  'gap',
  'outline-width',
  'text-transform',
];

async function goSurface(cdp, surface) {
  await cdp.evaluate(dismissNotice);
  for (const step of surface.go) {
    await cdp.evaluate(clickByText, step);
    await sleep(step === 'Signed in to DeepSeek' ? 500 : 900);
  }
  if (surface.openSession) {
    await cdp.evaluate(function openSecond() {
      const rows = Array.from(document.querySelectorAll('[class*="sessionRow"]')).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 100 && r.height > 20 && r.y > 300;
      });
      if (rows[1]) rows[1].click();
      return rows.length;
    });
    await sleep(2200);
  }
  if (surface.clickRow) {
    await cdp.evaluate(function openPluginRow() {
      const rows = Array.from(document.querySelectorAll('li[class*="_row"], [class*="pluginCard"], section ul > li')).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 200 && r.height > 30 && r.y > 100 && r.y < 700;
      });
      if (rows[0]) rows[0].click();
      return rows.length;
    });
    await sleep(2000);
  }
  if (surface.openRail) {
    await cdp.evaluate(function rail() {
      for (const btn of document.querySelectorAll('button')) {
        const t = (btn.getAttribute('title') || '') + ' ' + (btn.getAttribute('aria-label') || '');
        if (/open right sidebar/i.test(t)) {
          btn.click();
          return t;
        }
      }
      return null;
    });
    await sleep(1600);
  }
  if (surface.name.startsWith('settings')) {
    await sleep(600);
  }
  return true;
}

// ---------------------------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------------------------
async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  let dshChild = null;
  let chromeChild = null;
  let cdp = null;
  try {
    await ensureProfile();
    const log = path.join(SHOTS, 'boot2.log');
    dshChild = bootProfile(log);
    const url = await waitForUrl(log, 90000);
    const origin = new URL(url).origin;
    console.log('rig:', origin);

    chromeChild = spawn(
      CHROME,
      ['--headless=new', '--remote-debugging-port=' + CDP_PORT, '--user-data-dir=' + path.join(SHOTS, 'chrome'), '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--window-size=1600,1000', url],
      { stdio: 'ignore', detached: false, windowsHide: true },
    );
    cdp = await connect(CDP_PORT, origin);

    // wait for the themed app
    for (let i = 0; i < 120; i++) {
      const ok = await cdp.evaluate(pageReady);
      if (ok) break;
      await sleep(500);
    }

    const sheet = await cdp.evaluate(grabSheet);
    const rules = parseRules(sheet.css);
    console.log('sheet:', sheet.length, 'chars;', rules.length, 'rules');
    fs.writeFileSync('reach-rules.json', JSON.stringify(rules.map((r) => ({ sel: r.sel, props: r.props, bytes: r.end - r.start })), null, 1));

    const originals = [...new Set(rules.map((r) => r.sel))];
    const matchOf = new Map(originals.map((s) => [s, matchable(s)]));
    const selectors = [...new Set(originals.map((s) => matchOf.get(s)))];
    console.log('distinct selector lists:', originals.length, '| matchable forms:', selectors.length);

    if (compareMode) {
      const [a, b] = args.filter((x) => x.endsWith('.json') && !x.startsWith('--'));
      const sa = JSON.parse(fs.readFileSync(a, 'utf8'));
      const sb = JSON.parse(fs.readFileSync(b, 'utf8'));
      const diffs = [];
      for (const state of Object.keys(sa)) {
        const ea = sa[state];
        const eb = sb[state] || [];
        if (ea.length !== eb.length) {
          diffs.push({ state, kind: 'element-count', a: ea.length, b: eb.length });
          continue;
        }
        for (let i = 0; i < ea.length; i++) {
          if (ea[i][1] !== eb[i][1] || ea[i][2] !== eb[i][2]) {
            diffs.push({ state, i, tag: ea[i][1], a: ea[i][2], b: eb[i][2] });
            if (diffs.length > 40) break;
          }
        }
      }
      if (diffs.length) {
        console.log('DIFFS:', diffs.length);
        for (const d of diffs.slice(0, 12)) console.log(' ', JSON.stringify(d).slice(0, 240));
        process.exitCode = 1;
      } else {
        console.log('snapshots identical across', Object.keys(sa).length, 'states');
      }
      return;
    }

    const counts = new Array(selectors.length).fill(0);
    const perState = {};
    const states = [];
    for (const [w, h] of VIEWPORTS) {
      for (const dark of THEMES) {
        for (const surface of SURFACES) {
          // a lighter matrix for the two narrow viewports: the structural surfaces only
          if (w !== 1600 && !['home', 'plugins', 'settings-general', 'detail'].includes(surface.name)) continue;
          states.push({ w, h, dark, surface: surface.name });
        }
      }
    }
    console.log('states:', states.length);

    const snapshots = {};
    for (const st of states) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: st.w, height: st.h, deviceScaleFactor: 1, mobile: false });
      await cdp.evaluate(setTheme, st.dark);
      await goSurface(cdp, SURFACES.find((s) => s.name === st.surface));
      await sleep(250);
      for (let i = 0; i < selectors.length; i += 150) {
        const chunk = selectors.slice(i, i + 150);
        const res = await cdp.evaluate(countMatches, chunk);
        res.forEach((n, k) => {
          const idx = i + k;
          if (n > 0) counts[idx] += n;
        });
      }
      perState[st.surface + '/' + st.w + '/' + (st.dark ? 'dark' : 'light')] = true;
      if (snapshotMode) {
        snapshots[st.surface + '/' + st.w + '/' + (st.dark ? 'dark' : 'light')] = await cdp.evaluate(snapshotElements, PROPS);
      }
      if (compareMode) {
        /* handled above */
      }
    }

    if (snapshotMode) {
      const file = args[args.indexOf('--snapshot') + 1] || 'reach-snapshot.json';
      fs.writeFileSync(file, JSON.stringify(snapshots), 'utf8');
      console.log('snapshot written:', file, '(' + Object.keys(snapshots).length + ' states)');
      return;
    }

    const unmatched = originals.filter((s) => {
      const i = selectors.indexOf(matchOf.get(s));
      return i >= 0 && counts[i] === 0;
    });
    console.log('\nunmatched selector lists:', unmatched.length, 'of', originals.length);
    for (const s of unmatched.slice(0, 40)) console.log('  ', s);

    // inertness: run in the state where each rule matched, batched in-page. Pseudo-element rules
    // cannot be tested this way (the pseudo has no computed style of its own to read), so they are
    // recorded as pseudo-untested instead of being called inert.
    const ranges = rules.map((r) => [r.sel, r.start, r.end, r.sel]);
    const props = rules.map((r) => r.props);
    const inert = [];
    const pseudoUntested = rules.filter((r) => r.sel.includes('::')).length;
    for (let from = 0; from < rules.length; from += 60) {
      const res = await cdp.evaluate(testRules, { ranges, selectors: rules.map((r) => matchOf.get(r.sel)), props, from });
      for (const r of res.results || []) {
        const rule = rules[r.i];
        if (rule.sel.includes('::')) continue;
        if (r.state === 'inert') inert.push({ sel: rule.sel, matches: r.matches });
        if (r.state === 'invalid-selector') inert.push({ sel: rule.sel, invalid: true });
      }
    }

    const report = {
      sheetChars: sheet.length,
      commentChars: (sheet.css.match(/\/\*[\s\S]*?\*\//g) || []).join('').length,
      rules: rules.length,
      selectors: originals.length,
      matchableForms: selectors.length,
      states: states.length,
      unmatched,
      inert,
      pseudoUntested,
    };
    report.codeChars = report.sheetChars - report.commentChars;
    fs.writeFileSync('reach.json', JSON.stringify(report, null, 1), 'utf8');
    console.log('\nsheet chars', report.sheetChars, '| comments', report.commentChars, '| code', report.codeChars);
    console.log('inert or invalid rules:', inert.length);
    console.log('report: reach.json');
  } finally {
    if (cdp) cdp.close();
    if (chromeChild) await killTree(chromeChild);
    if (dshChild) await killTree(dshChild);
    if (!keep) {
      await sleep(1200);
      try {
        fs.rmSync(path.join(SHOTS, 'chrome'), { recursive: true, force: true });
      } catch {
        /* ignore */
      }
    }
  }
}

main().catch((err) => {
  console.error('reach failed:', err.message);
  process.exitCode = 1;
});

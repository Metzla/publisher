#!/usr/bin/env node
/*
 * Clip art checker and contact sheet maker.
 *
 * Usage:  node tools/clipart-sheet.js js/clipart/<file>.js [out.png]
 *
 * 1. Loads the clip art data file in a sandbox.
 * 2. Checks each item against the format rules (prints problems).
 * 3. Renders a contact sheet PNG so a person (or agent) can look at the art.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const file = process.argv[2];
if (!file) { console.error('usage: node tools/clipart-sheet.js <clipart.js> [out.png]'); process.exit(2); }
const out = process.argv[3] || path.join(process.cwd(), 'dev', path.basename(file, '.js') + '-sheet.png');

const sandbox = { window: {} };
sandbox.window.window = sandbox.window;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file });
const items = sandbox.window.PJ_CLIPART || [];

let problems = 0;
const seen = new Set();
const allIds = new Set();
function bad(item, msg) { problems++; console.log('PROBLEM [' + (item.id || '?') + '] ' + msg); }

for (const it of items) {
  for (const k of ['id', 'name', 'category', 'svg']) if (typeof it[k] !== 'string' || !it[k]) bad(it, 'missing field ' + k);
  if (!Array.isArray(it.keywords) || it.keywords.length < 2) bad(it, 'keywords must be an array with 2 or more words');
  if (seen.has(it.id)) bad(it, 'duplicate id');
  seen.add(it.id);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(it.id || '')) bad(it, 'id must be lower case kebab-case');
  const s = it.svg || '';
  if (!/^<svg[^>]*\sviewBox="[^"]+"/.test(s)) bad(it, 'svg must start with <svg ... viewBox="...">');
  if (!/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(s)) bad(it, 'svg must have the xmlns attribute');
  if (/<svg[^>]*\s(width|height)=/.test(s.slice(0, s.indexOf('>') + 1))) bad(it, 'root <svg> must not have width or height');
  if (/<script|<foreignObject|<image|<style|<text|\son[a-z]+=|href=["'](?!#)/i.test(s)) bad(it, 'forbidden content (script, style, text, image, foreignObject, event handler, or external href)');
  if (/\sclass=/.test(s)) bad(it, 'class attributes are not permitted (use inline attributes)');
  const ids = [...s.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  for (const id of ids) {
    if (!id.startsWith(it.id + '-')) bad(it, 'element id "' + id + '" must start with "' + it.id + '-"');
    if (allIds.has(id)) bad(it, 'element id "' + id + '" is used two times');
    allIds.add(id);
  }
  for (const m of s.matchAll(/url\(#([^)]+)\)/g)) if (!ids.includes(m[1])) bad(it, 'url(#' + m[1] + ') points to an id that does not exist in this svg');
  if (s.length > 7000) bad(it, 'svg is ' + s.length + ' characters (limit 7000)');
}
console.log(items.length + ' items, ' + problems + ' problems');

(async () => {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1240, height: 800 }, deviceScaleFactor: 1 });
  const cells = items.map((it, i) =>
    '<div class="c' + (i % 5 === 4 ? ' dark' : '') + '"><div class="a">' + it.svg + '</div><div class="n">' + it.id + '</div></div>').join('');
  await page.setContent('<!doctype html><style>body{margin:10px;font:11px Arial;background:#fff}' +
    '.g{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}.c{border:1px solid #bbb;padding:6px;text-align:center}' +
    '.c.dark{background:#345}.c.dark .n{color:#fff}.a{height:170px;display:flex;align-items:center;justify-content:center}' +
    '.a svg{max-width:170px;max-height:170px;width:100%;height:100%}</style><div class="g">' + cells + '</div>');
  const errors = await page.evaluate(() => [...document.querySelectorAll('.a')].filter(a => !a.querySelector('svg')).length);
  if (errors) console.log('PROBLEM ' + errors + ' items did not parse as SVG in the browser');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await page.screenshot({ path: out, fullPage: true });
  await browser.close();
  console.log('sheet: ' + out);
  process.exit(problems ? 1 : 0);
})();

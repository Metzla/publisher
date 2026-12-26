#!/usr/bin/env node
/*
 * Makes ONE self-contained HTML file from index.html: all CSS and JavaScript inline.
 *
 * Usage:  node tools/bundle.js [out.html]        default: dist/paperjam.html
 *
 * The app has no build step. This tool is only for easy sharing (one file to send or host).
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(root, 'dist', 'paperjam.html'));
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let missing = 0;

function read(rel) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) { console.warn('missing (skipped): ' + rel); missing++; return null; }
  return fs.readFileSync(p, 'utf8');
}

html = html.replace(/<link\s+rel="stylesheet"\s+href="([^"]+)"\s*\/?>/g, (m, href) => {
  const css = read(href);
  return css === null ? '' : '<style>/* ' + href + ' */\n' + css.replace(/<\/style/gi, '<\\/style') + '\n</style>';
});

html = html.replace(/<script\s+src="([^"]+)"\s*><\/script>/g, (m, src) => {
  const js = read(src);
  // "</script" inside a script would end the inline block, and "<!--" can start a comment state
  return js === null ? '' : '<script>/* ' + src + ' */\n' + js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--') + '\n</script>';
});

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('wrote ' + out + ' (' + (fs.statSync(out).size / 1048576).toFixed(2) + ' MB)' + (missing ? ', ' + missing + ' files missing' : ''));

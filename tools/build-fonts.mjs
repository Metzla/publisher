#!/usr/bin/env node
// Builds the bundled font pack. Run from anywhere: node tools/build-fonts.mjs
//
// Downloads the pinned npm packages into a temporary folder outside the repo and writes:
//   js/fonts/fonts-data.js      window.PJ_FONTS with base64 WOFF files
//   js/fonts/LICENSES.md        license and copyright line per family
//   vendor/opentype.min.js      opentype.js UMD build
//   vendor/opentype.LICENSE
//
// Set PJ_FONTWORK=/some/dir to choose where the temporary folder is made.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// @fontsource 5.x still ships .woff files; 6.x ships only .woff2, which opentype.js cannot read.
const FONTSOURCE_VERSION = '5.3.1';
const OPENTYPE_VERSION = '1.3.4';

const FAMILIES = {
  'Basic': ['Arimo', 'Tinos', 'Cousine', 'Archivo Black', 'Anton'],
  'Casual': ['Comic Neue', 'Gochi Hand', 'Schoolbell', 'Indie Flower', 'Permanent Marker', 'Rock Salt',
    'Chewy', 'Freckle Face', 'Kranky'],
  'Comic and Loud': ['Bangers', 'Luckiest Guy', 'Titan One', 'Spicy Rice', 'Frijole', 'Fontdiner Swanky',
    'Shojumaru', 'Ravi Prakash', 'Barrio'],
  'Spooky': ['Creepster', 'Nosifer', 'Butcherman', 'Eater', 'Metal Mania', 'New Rocker'],
  'Space and Tech': ['Orbitron', 'Audiowide', 'Press Start 2P', 'VT323', 'Wallpoet', 'Iceland', 'Black Ops One'],
  'Retro and Showtime': ['Monoton', 'Faster One', 'Bungee Shade', 'Bungee Inline', 'Limelight', 'Righteous',
    'Gravitas One', 'Fascinate Inline', 'Codystar', 'Londrina Shadow'],
  'Western': ['Rye', 'Ewert', 'Sancreek'],
  'Fancy and Old': ['UnifrakturMaguntia', 'Pirata One', 'Cinzel Decorative', 'Macondo Swash Caps',
    'Caesar Dressing', 'Henny Penny', 'Mountains of Christmas', 'Emilys Candy', 'Fredericka the Great',
    'Special Elite'],
  'Script': ['Great Vibes', 'Pinyon Script', 'Pacifico', 'Lobster', 'Kaushan Script'],
};

const fonts = Object.entries(FAMILIES).flatMap(([category, names]) =>
  names.map((name) => ({ name, category, id: name.toLowerCase().replace(/ /g, '-') })));

const base = path.resolve(process.env.PJ_FONTWORK || os.tmpdir());
if (base === root || base.startsWith(root + path.sep)) {
  throw new Error('The work folder must be outside the repository: ' + base);
}
fs.mkdirSync(base, { recursive: true });
const work = fs.mkdtempSync(path.join(base, 'pj-fonts-'));

// Downloads all specs with one `npm pack` and unpacks each into its own empty folder.
function fetchPackages(specs) {
  const tarballs = path.join(work, 'tarballs');
  fs.mkdirSync(tarballs);
  const out = execFileSync('npm', ['pack', ...specs, '--json', '--ignore-scripts', '--pack-destination', tarballs],
    { cwd: work, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const dirs = new Map();
  JSON.parse(out).forEach((pkg, i) => {
    const dir = path.join(work, 'unpacked', String(i));
    fs.mkdirSync(dir, { recursive: true });
    // npm reports scoped file names differently across versions.
    const file = pkg.filename.replace(/^@/, '').replace(/\//g, '-');
    execFileSync('tar', ['-xzf', path.join(tarballs, file), '-C', dir]);
    dirs.set(pkg.name, path.join(dir, 'package'));
  });
  return dirs;
}

function readText(file) {
  const buf = fs.readFileSync(file);
  const text = buf.toString('utf8');
  // A few upstream license files are Latin-1.
  return (text.includes('\uFFFD') ? buf.toString('latin1') : text).replace(/\r\n?/g, '\n');
}

function copyrightLines(license) {
  const lines = license.split('\n')
    .map((l) => l.trim())
    .filter((l) => /^copyright\s*(\(c\)|©|\d)/i.test(l))
    .map((l) => {
      // Some headers run several per-file notices, or the license preamble, onto one line.
      const parts = l.split(/\s+(?=\S+\.ttf:)/);
      const regular = parts.find((p) => /^\S*-Regular\S*\.ttf:/.test(p));
      return (regular || parts[0])
        .replace(/^\S+\.ttf:\s*/, '')
        .replace(/\s+This Font Software.*$/, '')
        .replace(/[,\s]+$/, '');
    });
  return [...new Set(lines)];
}

// The license text without the per-family copyright header.
function licenseBody(license, kind) {
  if (kind === 'OFL-1.1') {
    const at = license.indexOf('SIL OPEN FONT LICENSE Version 1.1');
    return license.slice(at).trim();
  }
  const end = license.indexOf('END OF TERMS AND CONDITIONS');
  return license.slice(0, end + 'END OF TERMS AND CONDITIONS'.length).replace(/^\n+/, '');
}

try {
  const dirs = fetchPackages([
    ...fonts.map((f) => `@fontsource/${f.id}@${FONTSOURCE_VERSION}`),
    `opentype.js@${OPENTYPE_VERSION}`,
  ]);

  const entries = [];
  const rows = [];
  const bodies = {};
  for (const font of fonts) {
    const dir = dirs.get(`@fontsource/${font.id}`);
    if (!dir) throw new Error('Package not downloaded: ' + font.id);
    const woff = fs.readFileSync(path.join(dir, 'files', `${font.id}-latin-400-normal.woff`));
    if (woff.toString('latin1', 0, 4) !== 'wOFF') throw new Error('Not a WOFF file: ' + font.name);
    const kind = JSON.parse(readText(path.join(dir, 'package.json'))).license;
    const license = readText(path.join(dir, 'LICENSE'));
    const copyright = copyrightLines(license);
    if (!copyright.length) throw new Error('No copyright line found: ' + font.name);
    if (kind !== 'OFL-1.1' && kind !== 'Apache-2.0') throw new Error(`Unexpected license ${kind}: ${font.name}`);
    bodies[kind] ??= licenseBody(license, kind);
    entries.push({ ...font, data: woff.toString('base64'), bytes: woff.length });
    const cell = copyright.join('<br>').replace(/\|/g, '\\|');
    rows.push(`| ${font.name} | ${kind} | ${cell} |`);
  }

  const data = '// GENERATED by tools/build-fonts.mjs. Do not edit. Licenses: js/fonts/LICENSES.md\n' +
    'window.PJ_FONTS = [\n' +
    entries.map((e) => `{name:'${e.name}', category:'${e.category}', weight:400, format:'woff', data:'${e.data}'},`)
      .join('\n') +
    '\n];\n';
  fs.writeFileSync(path.join(root, 'js/fonts/fonts-data.js'), data);

  const md = '<!-- GENERATED by tools/build-fonts.mjs. Do not edit. -->\n' +
    '# Bundled font licenses\n\n' +
    `Latin subset, weight 400, WOFF files from the \`@fontsource/*\` ${FONTSOURCE_VERSION} npm packages.\n\n` +
    '| Family | License | Copyright |\n| --- | --- | --- |\n' + rows.join('\n') + '\n\n' +
    Object.entries(bodies).sort(([a], [b]) => b.localeCompare(a))
      .map(([kind, text]) => `## ${kind}\n\n\`\`\`text\n${text}\n\`\`\`\n`).join('\n');
  fs.writeFileSync(path.join(root, 'js/fonts/LICENSES.md'), md);

  const ot = dirs.get('opentype.js');
  fs.copyFileSync(path.join(ot, 'dist/opentype.min.js'), path.join(root, 'vendor/opentype.min.js'));
  fs.copyFileSync(path.join(ot, 'LICENSE'), path.join(root, 'vendor/opentype.LICENSE'));

  console.log(`${entries.length} families, fonts-data.js ${data.length} bytes (${(data.length / 1048576).toFixed(2)} MiB)`);
  console.log('Heaviest: ' + [...entries].sort((a, b) => b.bytes - a.bytes).slice(0, 6)
    .map((e) => `${e.name} ${(e.bytes / 1024).toFixed(0)} KiB`).join(', '));
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}

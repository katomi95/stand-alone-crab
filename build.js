#!/usr/bin/env node
/**
 * 甲殻機動隊 STAND ALONE CRAB — build script
 *
 * Concatenates src/*.js into a single IIFE, inlines the three.js bundle and
 * the HTML template, and writes a completely self-contained index.html.
 * No network access is required at runtime.
 */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const VENDOR = path.join(ROOT, 'vendor', 'three.iife.js');
const OUT = path.join(ROOT, 'index.html');

const FILES = [
  '10_core.js',    // utils, input, procedural audio
  '20_world.js',   // materials, neon signs, city props, collision
  '30_crab.js',    // procedural crab rig + walk animation
  '40_player.js',  // Major Kusanagi: movement, camo, hack, molt, weapons
  '50_enemy.js',   // hostiles, projectiles, crowd
  '60_levels.js',  // stages, objectives, story beats
  '70_ui.js',      // HUD, radar, comms, cinematic text
  '80_main.js',    // renderer, state machine, main loop
];

if (!fs.existsSync(VENDOR)) {
  console.error('vendor/three.iife.js が見つかりません。先に `npm install && npm run vendor` を実行してください。');
  console.error('vendor/three.iife.js is missing. Run `npm install && npm run vendor` first.');
  process.exit(1);
}

const banner = `/*!
 * 甲殻機動隊 STAND ALONE CRAB
 * https://github.com/YOUR_NAME/stand-alone-crab
 *
 * Bundled below: three.js (MIT) — Copyright © 2010-2026 three.js authors
 * See vendor/three-LICENSE.txt in the repository for the full notice.
 */`;

const three = fs.readFileSync(VENDOR, 'utf8');
const game = '(function(){\n' +
  FILES.map(f => `// ===== src/${f} =====\n` + fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n') +
  '\n})();';

let html = fs.readFileSync(path.join(SRC, 'template.html'), 'utf8');
html = html
  .replace('/*__THREE__*/', () => banner + '\n' + three)
  .replace('/*__GAME__*/', () => game);

fs.writeFileSync(OUT, html);
console.log(`built ${path.relative(ROOT, OUT)}  (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);

import fs from 'node:fs';

const src = fs.readFileSync('dev/main.src.js', 'utf8');
let ext = fs.readFileSync('dev/extract.src.js', 'utf8');

ext = ext
  .replace(/^'use strict';\s*/, '')
  .replace(/module\.exports\s*=\s*\{[\s\S]*?\};\s*$/, '')
  .trim();

const requireLine = "const { extractArticle, sanitizeFileName, looksBlocked } = require('./extract.js');";
if (!src.includes(requireLine)) throw new Error('extract require line not found');

const anchor = "const { Plugin, PluginSettingTab, Setting, Modal, Notice, requestUrl, normalizePath } = require('obsidian');";
if (!src.includes(anchor)) throw new Error('obsidian require anchor not found');

let out = src.replace(requireLine, '');
out = out.replace(
  anchor,
  () => anchor + '\n\n// ---- inlined extraction helpers (generated from extract.js) ----\n' + ext + '\n// ---- end inlined helpers ----\n',
);

fs.writeFileSync('main.js', out);
console.log('bundled main.js:', out.length, 'chars');

import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('..', 'obsidian-installer');
fs.mkdirSync(OUT_DIR, { recursive: true });

const res = await fetch('https://api.github.com/repos/obsidianmd/obsidian-releases/releases/latest', {
  headers: { 'User-Agent': 'node', Accept: 'application/vnd.github+json' },
});
if (!res.ok) throw new Error('release api HTTP ' + res.status);
const release = await res.json();
console.log('latest:', release.tag_name);

const exe = (release.assets || []).find((a) => /^Obsidian-.*\.exe$/i.test(a.name) && !/arm64/i.test(a.name));
if (!exe) throw new Error('no windows exe asset found');

const dest = path.join(OUT_DIR, exe.name);
console.log('downloading', exe.name, exe.size, 'bytes');
const fileRes = await fetch(exe.browser_download_url, { redirect: 'follow' });
if (!fileRes.ok) throw new Error('download HTTP ' + fileRes.status);
const file = fs.createWriteStream(dest);
for await (const chunk of fileRes.body) {
  if (!file.write(chunk)) await new Promise((r) => file.once('drain', r));
}
file.end();
await new Promise((resolve, reject) => file.on('finish', resolve).on('error', reject));
console.log('saved', dest, fs.statSync(dest).size, 'bytes');

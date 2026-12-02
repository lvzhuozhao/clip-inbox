import fs from 'node:fs';

const urls = {
  'obsidian.d.ts': 'https://raw.githubusercontent.com/obsidianmd/obsidian-api/master/obsidian.d.ts',
};

for (const [name, url] of Object.entries(urls)) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) { console.error(name, res.status); process.exit(1); }
  const text = await res.text();
  fs.writeFileSync(name, text);
  console.log(name, text.length, 'chars');
}

// List the developer docs guides directory to find the Bases guide source
try {
  const r = await fetch('https://api.github.com/repos/obsidianmd/obsidian-developer-docs/contents/en/Plugins/Guides', { headers: { 'User-Agent': 'node' } });
  if (r.ok) {
    const j = await r.json();
    console.log('guides:', j.map((x) => x.name).join(' | '));
  } else {
    console.log('guides listing HTTP', r.status);
  }
} catch (e) {
  console.log('listing failed:', e.message);
}

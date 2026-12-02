const res = await fetch('https://community.obsidian.md/plugins/clip-inbox');
const html = await res.text();
console.log('status', res.status, 'len', html.length);
for (const key of ['downloads', 'version', 'updatedAt', 'score']) {
  const match = html.match(new RegExp(`"${key}"\\s*:\\s*("?[^",}]+"?)`, 'i'));
  console.log(key, '=>', match ? match[1] : 'not found');
}

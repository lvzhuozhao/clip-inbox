const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const res = await fetch('https://sspai.com/post/119133', { headers: { 'User-Agent': UA } });
const html = await res.text();

const classes = [...new Set([...html.matchAll(/class="([^"]+)"/g)].map((m) => m[1]))];
console.log('classes with article/content/body/post/rich:');
console.log(classes.filter((c) => /article|content|body|post|rich|entry/i.test(c)).slice(0, 50).join('\n'));

const idx = html.indexOf('利益相关声明');
console.log('\n--- context before content ---');
console.log(html.slice(Math.max(0, idx - 1200), idx + 80).replace(/\s+/g, ' '));

// find div opening tags preceding the content to infer container
const before = html.slice(0, idx);
const lastDivs = [...before.matchAll(/<div[^>]*class="([^"]*)"[^>]*>/g)].slice(-8);
console.log('\n--- last divs before content ---');
for (const m of lastDivs) console.log(m[0].slice(0, 160));

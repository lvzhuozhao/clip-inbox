const url = 'https://zhuozhao.gumroad.com/l/ggpqq';
const res = await fetch(url, { redirect: 'follow' });
const html = await res.text();
const imgs = [...new Set([...html.matchAll(/https:\/\/[^"']+?\.(?:png|jpe?g|webp)/gi)].map((m) => m[0]))];
console.log('status', res.status, 'len', html.length);
console.log('image count', imgs.length);
imgs.slice(0, 12).forEach((x) => console.log(' ', x.slice(0, 140)));
console.log('mentions $29:', /\$29|29\.00/.test(html));

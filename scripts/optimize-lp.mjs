// Builds public/index.html (the top page) from src/legacy/vol4.html with speed fixes:
// - images point at the .webp made by scripts/make-webp.mjs
// - the poster at the top loads first instead of waiting for lazysizes
// - Google Fonts and theme scripts no longer block the first paint
// - booth images load lazily and prefer .webp
// Runs automatically in `npm run build` / `npm run deploy`.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { posix } from "node:path";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const pub = here("../public");
let html = readFileSync(here("../src/legacy/vol4.html"), "utf8");
const count = {};
const sub = (label, re, fn) => {
	html = html.replace(re, (...m) => { count[label] = (count[label] || 0) + 1; return fn(...m); });
};

// 1. .webp for uploads referenced from attributes and CSS (not meta / icons)
const toWebp = (url) => {
	const w = url.replace(/\.(jpe?g|png)$/i, ".webp");
	return w !== url && existsSync(pub + decodeURI(w)) ? w : url;
};
const upl = /\/wp-content\/uploads\/[^"'\s,)]+?\.(?:jpe?g|png)/gi;
sub("attr", /\s(src|srcset|data-src|data-srcset|data-bg)="([^"]*)"/g,
	(_, a, v) => ` ${a}="${v.replace(upl, toWebp)}"`);
sub("css", /url\(\s*(["']?)(\/wp-content\/uploads\/[^"')]+)\1\s*\)/g, (_, q, u) => `url(${q}${toWebp(u)}${q})`);

// 2. first two images (poster + title): load immediately
for (const id of ["wp-image-468", "wp-image-206"]) {
	sub("eager", new RegExp(`<img decoding="async" ([^>]*?)src="data:image/gif[^"]*" data-src="([^"]+)"([^>]*?)class="${id} lazyload" data-srcset="([^"]+)"`),
		(_, pre, src, mid, set) => `<img decoding="async" fetchpriority="${id === "wp-image-468" ? "high" : "auto"}" ${pre}src="${src}"${mid}class="${id}" srcset="${set}"`);
}
const hero = html.match(/class="wp-image-468" srcset="([^"]+)" sizes="([^"]+)"/);
if (hero) html = html.replace("</title>", `</title>\n<link rel="preload" as="image" fetchpriority="high" imagesrcset="${hero[1]}" imagesizes="${hero[2]}">`);

// 3. Google Fonts: non-blocking
sub("fonts", /<link href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)" rel="stylesheet">/,
	(_, u) => `<link href="${u}" rel="stylesheet" media="print" onload="this.media='all'"><noscript><link href="${u}" rel="stylesheet"></noscript>`);

// 3b. inline the theme stylesheets (saves the render-blocking round trips)
sub("inline-css", /<link rel='stylesheet' id='[^']+' href='(\/wp-content\/[^'?]+\.css)(?:\?[^']*)?' media='all' \/>/g, (_, href) => {
	const dir = posix.dirname(href);
	const css = readFileSync(pub + href, "utf8")
		.replace(/\/\*# sourceMappingURL=[^*]*\*\//g, "")
		.replace(/url\(\s*(["']?)(?!data:|https?:|\/)([^"')]+)\1\s*\)/g, (_, q, u) => `url(${q}${posix.normalize(posix.join(dir, u))}${q})`);
	return `<style id="inline-${posix.basename(href, ".css")}">${css}</style>`;
});

// 4. theme scripts: defer
sub("defer", /<script id="(swell_script-js|otter-animation-frontend-js|swell_lazysizes-js|swell_set_fix_header-js)" src=/g,
	(_, id) => `<script defer id="${id}" src=`);

// 5. booth list: all lazy, prefer .webp, fall back to the original, then the placeholder
sub("booth-lazy", "img.loading=i<4?'eager':'lazy';img.decoding='async';if(i<2)img.fetchPriority='high';img.width=600;img.height=750;setImage(img,b,i);",
	() => "img.decoding='async';img.width=600;img.height=750;img.src=pictures[i];img._ukf=[b,i];ukfSeen.observe(img);");
sub("booth-webp", "function setImage(img,b,i){img.onerror=null;img.src=safeURL(b.image)||pictures[i];img.onerror=()=>{img.onerror=null;img.src=pictures[i];};}",
	() => "function setImage(img,b,i,thumb){const o=safeURL(b.image);const w=o&&/\\/wp-content\\/uploads\\/.+\\.(jpe?g|png)$/i.test(o)?o.replace(/\\.(jpe?g|png)$/i,thumb?'.thumb.webp':'.webp'):'';img.onerror=null;img.src=w||o||pictures[i];img.onerror=()=>{if(w&&img.src.endsWith('.webp')){img.src=o;return;}img.onerror=null;img.src=pictures[i];};}"
		+ "const ukfSeen=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;ukfSeen.unobserve(e.target);const[b,i]=e.target._ukf;setImage(e.target,b,i,true);}),{rootMargin:'300px 0px'});");
sub("booth-defer", "else {const cached=readBoothCache();if(cached!==null)displayBooths(cached);else loadCurrentBooths();}",
	() => "else {const start=()=>{const cached=readBoothCache();if(cached!==null)displayBooths(cached);else loadCurrentBooths();};const near=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){near.disconnect();start();}},{rootMargin:'800px 0px'});near.observe(root);}");

writeFileSync(pub + "/index.html", html);
console.log("public/index.html", html.length, count);
for (const k of ["eager", "fonts", "inline-css", "defer", "booth-lazy", "booth-webp", "booth-defer"]) if (!count[k]) { console.error("pattern not found:", k); process.exit(1); }

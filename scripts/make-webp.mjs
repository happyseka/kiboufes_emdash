// Creates a .webp next to every .jpg/.png under public/wp-content/uploads.
// The LP and the booth list load the .webp and fall back to the original.
// Also a small .thumb.webp (480px wide) used by the booth list cards.
// Run again after adding new images: node scripts/make-webp.mjs
import { readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = fileURLToPath(new URL("../public/wp-content/uploads/", import.meta.url));
let made = 0, before = 0, after = 0;
async function walk(dir) {
	for (const name of readdirSync(dir)) {
		const p = join(dir, name);
		if (statSync(p).isDirectory()) { await walk(p); continue; }
		if (!/\.(jpe?g|png)$/i.test(name)) continue;
		const out = p.replace(/\.(jpe?g|png)$/i, ".webp");
		const thumb = p.replace(/\.(jpe?g|png)$/i, ".thumb.webp");
		const fresh = (f) => existsSync(f) && statSync(f).mtimeMs >= statSync(p).mtimeMs;
		if (!fresh(out)) {
			await sharp(p).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
				.webp({ quality: 78, effort: 5 }).toFile(out);
			before += statSync(p).size; after += statSync(out).size; made++;
		}
		if (!fresh(thumb)) {
			await sharp(p).rotate().resize({ width: 480, withoutEnlargement: true }).webp({ quality: 72, effort: 5 }).toFile(thumb);
		}
	}
}
await walk(root);
console.log(`webp: ${made} files, ${(before / 1e6).toFixed(1)}MB -> ${(after / 1e6).toFixed(1)}MB`);

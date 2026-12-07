import type { APIRoute } from "astro";
import html from "../legacy/vol4.html?raw";
import { legacyPage } from "../legacy/serve";

// The top page is public/index.html (built by scripts/optimize-lp.mjs) and is served
// as a static file before this Worker runs. The fallback below only covers `astro dev`.
// Every other URL (old WordPress pages, /lp/vol4/, typos) goes to the top page.
export const GET: APIRoute = ({ params, redirect }) =>
	params.path ? redirect("/", 301) : legacyPage(html);

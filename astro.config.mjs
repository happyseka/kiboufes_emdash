import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { d1 } from "@emdash-cms/cloudflare";
import { defineConfig } from "astro/config";
import emdash from "emdash/astro";

export default defineConfig({
	output: "server",
	adapter: cloudflare(),
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	integrations: [
		react(),
		emdash({
			database: d1({ binding: "DB", session: "auto", coalesce: true }),
			// No R2 on this account yet. To enable media uploads: turn on R2, restore
			// `storage: r2({ binding: "MEDIA" })` and the r2_buckets entry in wrangler.jsonc.
		}),
	],
	devToolbar: { enabled: false },
});

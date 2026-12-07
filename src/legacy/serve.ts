// Serves pages carried over 1:1 from the old WordPress (SWELL) site.
export function legacyPage(html: string): Response {
	return new Response(html, {
		headers: {
			"content-type": "text/html; charset=utf-8",
			"cache-control": "public, max-age=300",
		},
	});
}

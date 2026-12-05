// Sends email for the LilLink backend through the Cloudflare Email Service binding.
type Bindings = Env & { EMAIL_SERVICE_SECRET: string };

const FIELDS = ["to", "subject", "text", "html"] as const;
type Message = Record<(typeof FIELDS)[number], string>;

function reply({ status, error }: { status: number; error?: string }) {
	return Response.json(error ? { error } : { ok: true }, { status });
}

// Comparing digests keeps the check constant time whatever the input length.
async function isAuthorized({ header, secret }: { header: string | null; secret: string }) {
	if (!secret) return false;
	const digest = (value: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
	const [given, expected] = await Promise.all([digest(header ?? ""), digest(`Bearer ${secret}`)]);
	return crypto.subtle.timingSafeEqual(given, expected);
}

export default {
	async fetch(request, env): Promise<Response> {
		if (request.method !== "POST") return reply({ status: 405, error: "Method not allowed" });

		const header = request.headers.get("Authorization");
		if (!(await isAuthorized({ header, secret: env.EMAIL_SERVICE_SECRET }))) {
			return reply({ status: 401, error: "Unauthorized" });
		}

		const body = await request.json<Message | null>().catch(() => null);
		if (!body || !FIELDS.every((field) => typeof body[field] === "string" && body[field])) {
			return reply({ status: 400, error: "to, subject, text and html are required" });
		}

		const { to, subject, text, html } = body;
		try {
			// The sender is fixed here so a caller cannot choose it.
			const from = { email: env.EMAIL_FROM, name: env.EMAIL_FROM_NAME };
			await env.EMAIL.send({ from, to, subject, text, html });
		} catch (err) {
			const { code, message } = err as Error & { code?: string };
			console.error("Email send failed", { code, message });
			return reply({ status: 502, error: `${code ?? "E_UNKNOWN"}: ${message}` });
		}

		return reply({ status: 200 });
	},
} satisfies ExportedHandler<Bindings>;

import { describe, expect, it, vi } from "vitest";
import worker from "../src/index";

const message = { to: "a@b.co", subject: "Hi", text: "Hello", html: "<p>Hello</p>" };

async function call({
	body = message,
	token = "secret",
	method = "POST",
	secret = "secret",
	send = vi.fn(async () => ({ messageId: "m1" })),
}: { body?: unknown; token?: string; method?: string; secret?: string; send?: ReturnType<typeof vi.fn> } = {}) {
	const env = { EMAIL: { send }, EMAIL_FROM: "login@example.com", EMAIL_FROM_NAME: "LilLink", EMAIL_SERVICE_SECRET: secret };
	const request = new Request("http://worker/", {
		method,
		headers: { Authorization: `Bearer ${token}` },
		body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
	});
	const response = await worker.fetch(request as never, env as never);
	return { response, send };
}

describe("email-service", () => {
	it("sends from the configured address", async () => {
		const { response, send } = await call();
		expect(response.status).toBe(200);
		expect(send).toHaveBeenCalledWith({ ...message, from: { email: "login@example.com", name: "LilLink" } });
	});

	it("ignores a sender supplied by the caller", async () => {
		const { send } = await call({ body: { ...message, from: "evil@example.com" } });
		expect(send).toHaveBeenCalledWith({ ...message, from: { email: "login@example.com", name: "LilLink" } });
	});

	it.each([{ token: "wrong" }, { token: "", secret: "" }])("rejects bad credentials %o", async (options) => {
		const { response, send } = await call(options);
		expect(response.status).toBe(401);
		expect(send).not.toHaveBeenCalled();
	});

	it("only accepts POST", async () => {
		expect((await call({ method: "GET" })).response.status).toBe(405);
	});

	it.each(["not json", "null", { to: "a@b.co" }])("rejects an invalid body %o", async (body) => {
		const { response, send } = await call({ body });
		expect(response.status).toBe(400);
		expect(send).not.toHaveBeenCalled();
	});

	it("reports a send failure", async () => {
		const send = vi.fn(async () => {
			throw Object.assign(new Error("not verified"), { code: "E_SENDER_NOT_VERIFIED" });
		});
		const { response } = await call({ send });
		expect(response.status).toBe(502);
		expect(await response.json()).toEqual({ error: "E_SENDER_NOT_VERIFIED: not verified" });
	});
});

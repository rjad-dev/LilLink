import type { Request, Response } from "express";
import { createLink, deleteLink, getLinkAnalytics, listLinks, redirectLink } from "../services/link.service";
import { validated } from "../middleware/validate";
import { BackendError, ErrorCode } from "../utils/response";
import { createLinkSchema, linkIdSchema, redirectSchema } from "../validators/link.validator";

export async function create(_req: Request, res: Response) {
  const { body } = validated<typeof createLinkSchema>({ res });

  const link = await createLink({ userId: res.locals.userId, url: body.url });
  res.success({ message: "Link created", data: { link }, statusCode: 201 });
}

export async function list(_req: Request, res: Response) {
  const links = await listLinks({ userId: res.locals.userId });
  res.success({ message: "Links fetched", data: { links } });
}

export async function remove(_req: Request, res: Response) {
  const { params } = validated<typeof linkIdSchema>({ res });

  await deleteLink({ userId: res.locals.userId, id: params.id });
  res.success({ message: "Link deleted", data: null });
}

export async function analytics(_req: Request, res: Response) {
  const { params } = validated<typeof linkIdSchema>({ res });

  const data = await getLinkAnalytics({ userId: res.locals.userId, id: params.id });
  res.success({ message: "Analytics fetched", data });
}

export async function redirect(req: Request, res: Response) {
  const { params } = validated<typeof redirectSchema>({ res });

  const targetUrl = await redirectLink({ code: params.code, req });
  if (!targetUrl) throw new BackendError({ code: ErrorCode.NOT_FOUND, message: "Link not found" });

  // 302, not 301: browsers must not cache it, so deleted links stop working.
  res.redirect(302, targetUrl);
}

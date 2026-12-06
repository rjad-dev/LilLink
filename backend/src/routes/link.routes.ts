import { Router } from "express";
import { analytics, create, list, redirect, remove } from "../controllers/link.controller";
import { rateLimiter } from "../middleware/rateLimiter";
import { requireAuth } from "../middleware/requireAuth";
import { validate } from "../middleware/validate";
import { createLinkSchema, linkIdSchema, redirectSchema } from "../validators/link.validator";

export const linkRouter = Router();

const createLimiter = rateLimiter({ keyPrefix: "ratelimit:create-link", maxRequests: 30, windowSeconds: 60 * 60 });

linkRouter.use(requireAuth);
linkRouter.post("/", createLimiter, validate(createLinkSchema), create);
linkRouter.get("/", list);
linkRouter.delete("/:id", validate(linkIdSchema), remove);
linkRouter.get("/:id/analytics", validate(linkIdSchema), analytics);


export const redirectRouter = Router();

redirectRouter.get("/:code", validate(redirectSchema), redirect);

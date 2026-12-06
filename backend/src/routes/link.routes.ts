import { Router } from "express";
import { create, list, redirect, remove } from "../controllers/link.controller";
import { rateLimiter } from "../middleware/rateLimiter";
import { requireAuth } from "../middleware/requireAuth";
import { validate } from "../middleware/validate";
import { createLinkSchema, linkIdSchema, redirectSchema } from "../validators/link.validator";

// Mounted under /api/v1/links
export const linkRouter = Router();

const createLimiter = rateLimiter({ keyPrefix: "ratelimit:create-link", maxRequests: 30, windowSeconds: 60 * 60 });

linkRouter.use(requireAuth);
linkRouter.post("/", createLimiter, validate(createLinkSchema), create);
linkRouter.get("/", list);
linkRouter.delete("/:id", validate(linkIdSchema), remove);

// Mounted at the root, so short links look like https://host/aB3dE5f
export const redirectRouter = Router();

redirectRouter.get("/:code", validate(redirectSchema), redirect);

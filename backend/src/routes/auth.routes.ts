import { Router } from "express";
import { logout, me, refresh, requestMagicLink, verifyMagicLink } from "../controllers/auth.controller";
import { rateLimiter } from "../middleware/rateLimiter";
import { requireAuth } from "../middleware/requireAuth";
import { validate } from "../middleware/validate";
import { magicLinkSchema, verifySchema } from "../validators/auth.validator";

export const authRouter = Router();

const linkLimiter = rateLimiter({ keyPrefix: "ratelimit:magic-link", maxRequests: 5, windowSeconds: 15 * 60 });

authRouter.post("/magic-link", linkLimiter, validate(magicLinkSchema), requestMagicLink);
authRouter.post("/verify", validate(verifySchema), verifyMagicLink);
authRouter.post("/refresh", refresh);
authRouter.post("/logout", logout);
authRouter.get("/me", requireAuth, me);

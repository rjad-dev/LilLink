import { Router } from "express";
import { logout, me, refresh, requestMagicLink, verifyMagicLink } from "../controllers/auth.controller";
import { rateLimiter } from "../middleware/rateLimiter";
import { requireAuth } from "../middleware/requireAuth";

export const authRouter = Router();

const linkLimiter = rateLimiter({ keyPrefix: "ratelimit:magic-link", maxRequests: 5, windowSeconds: 15 * 60 });

authRouter.post("/magic-link", linkLimiter, requestMagicLink);
authRouter.post("/verify", verifyMagicLink);
authRouter.post("/refresh", refresh);
authRouter.post("/logout", logout);
authRouter.get("/me", requireAuth, me);

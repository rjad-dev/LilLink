import { Router } from "express";
import { authRouter } from "./auth.routes";
import { healthRouter } from "./health.routes";
import { linkRouter } from "./link.routes";
import { sampleRouter } from "./sample.routes";

export const router = Router();

router.use("/auth", authRouter);
router.use("/links", linkRouter);
router.use(healthRouter);
router.use(sampleRouter);

import { Router } from "express";
import { healthRouter } from "./health.routes";
import { sampleRouter } from "./sample.routes";

export const router = Router();

router.use(healthRouter);
router.use(sampleRouter);

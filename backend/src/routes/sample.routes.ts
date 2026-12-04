import { Router } from "express";
import { getSample } from "../controllers/sample.controller";

export const sampleRouter = Router();

sampleRouter.get("/sample", getSample);

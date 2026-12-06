import { z } from "zod";

export const magicLinkSchema = {
  body: z.object({ email: z.string().trim().toLowerCase().email("A valid email is required") }),
};

export const verifySchema = {
  body: z.object({ token: z.string({ required_error: "Token is required" }).min(1, "Token is required") }),
};

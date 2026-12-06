import { z } from "zod";
import { CODE_LENGTH } from "../config/constants";

export const createLinkSchema = {
  body: z.object({
    url: z.string({ required_error: "A URL is required" }).trim().min(1, "A URL is required").max(2048, "URL is too long"),
  }),
};

export const linkIdSchema = {
  params: z.object({ id: z.string().uuid("Invalid link id") }),
};

export const redirectSchema = {
  params: z.object({ code: z.string().regex(new RegExp(`^[0-9A-Za-z]{${CODE_LENGTH}}$`), "Invalid code") }),
};

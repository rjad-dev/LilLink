import type { NextFunction, Request, Response } from "express";
import type { z, ZodTypeAny } from "zod";
import { BackendError, ErrorCode } from "../utils/response";

// One zod schema per part of the request. Parts without a schema are not checked.
export type RequestSchemas = { body?: ZodTypeAny; query?: ZodTypeAny; params?: ZodTypeAny };

type Parsed<S extends RequestSchemas> = {
  [K in keyof S]: S[K] extends ZodTypeAny ? z.output<S[K]> : never;
};

const PARTS = ["params", "query", "body"] as const;

// Rejects the request with a 400 before the handler runs. The parsed values (trimmed,
// lowercased, unknown keys removed) are what the handler gets, through `validated`.
export function validate<S extends RequestSchemas>(schemas: S) {
  return function validateMiddleware(req: Request, res: Response, next: NextFunction) {
    const parsed: Record<string, unknown> = {};

    for (const part of PARTS) {
      const schema = schemas[part];
      if (!schema) continue;

      const result = schema.safeParse(req[part]);
      if (!result.success) {
        const { path, message } = result.error.issues[0];
        throw new BackendError({
          code: ErrorCode.BAD_REQUEST,
          message: path.length ? `${part}.${path.join(".")}: ${message}` : `${part}: ${message}`,
        });
      }
      parsed[part] = result.data;
    }

    res.locals.validated = parsed;
    next();
  };
}

// Typed access to what `validate` parsed, e.g. validated<typeof createLinkSchema>({ res }).body.url
export function validated<S extends RequestSchemas>({ res }: { res: Response }) {
  return res.locals.validated as Parsed<S>;
}

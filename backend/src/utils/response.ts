import express from "express";

export enum ErrorCode {
  BAD_REQUEST = "BAD_REQUEST",
  UNAUTHORIZED = "UNAUTHORIZED",
  FORBIDDEN = "FORBIDDEN",
  NOT_FOUND = "NOT_FOUND",
  TOO_MANY_REQUESTS = "TOO_MANY_REQUESTS",
  INTERNAL_SERVER_ERROR = "INTERNAL_SERVER_ERROR",
}

const ERROR_STATUS_MAP: Record<ErrorCode, number> = {
  [ErrorCode.BAD_REQUEST]: 400,
  [ErrorCode.UNAUTHORIZED]: 401,
  [ErrorCode.FORBIDDEN]: 403,
  [ErrorCode.NOT_FOUND]: 404,
  [ErrorCode.TOO_MANY_REQUESTS]: 429,
  [ErrorCode.INTERNAL_SERVER_ERROR]: 500,
};

// Throw this to answer with an error; errorHandler turns it into the response.
export class BackendError extends Error {
  readonly code: ErrorCode;
  readonly status: number;

  constructor({ code, message }: { code: ErrorCode; message: string }) {
    super(message);
    this.code = code;
    this.status = ERROR_STATUS_MAP[code];
  }
}

type SuccessParams<T> = { message: string; data: T; statusCode?: number };

declare global {
  namespace Express {
    interface Response {
      success<T>(params: SuccessParams<T>): void;
    }
  }
}

express.response.success = function <T>(
  this: express.Response,
  { message, data, statusCode = 200 }: SuccessParams<T>,
) {
  this.status(statusCode).json({ success: true, message, data, error: null });
};

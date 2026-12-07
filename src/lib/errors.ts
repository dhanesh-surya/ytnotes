export type ApiErrorCode =
  | "bad_request"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "too_many_requests"
  | "service_unavailable"
  | "internal_error";

export class AppError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(message: string, opts?: { status?: number; code?: ApiErrorCode }) {
    super(message);
    this.name = "AppError";
    this.status = opts?.status ?? 500;
    this.code = opts?.code ?? "internal_error";
  }

  static badRequest(message = "Bad request") {
    return new AppError(message, { status: 400, code: "bad_request" });
  }
  static unauthorized(message = "Authentication required") {
    return new AppError(message, { status: 401, code: "unauthorized" });
  }
  static forbidden(message = "Insufficient permissions") {
    return new AppError(message, { status: 403, code: "forbidden" });
  }
  static notFound(message = "Not found") {
    return new AppError(message, { status: 404, code: "not_found" });
  }
  static conflict(message = "Conflict") {
    return new AppError(message, { status: 409, code: "conflict" });
  }
  static tooMany(message = "Too many requests, slow down") {
    return new AppError(message, { status: 429, code: "too_many_requests" });
  }
  static unavailable(message = "Service not configured") {
    return new AppError(message, { status: 503, code: "service_unavailable" });
  }
}

export function errorBody(err: unknown): {
  status: number;
  body: { error: { code: ApiErrorCode; message: string } };
} {
  if (err instanceof AppError) {
    return { status: err.status, body: { error: { code: err.code, message: err.message } } };
  }
  const message =
    process.env.NODE_ENV === "production"
      ? "Internal server error"
      : err instanceof Error
        ? err.message
        : String(err);
  return { status: 500, body: { error: { code: "internal_error", message } } };
}

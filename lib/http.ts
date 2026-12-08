import { NextResponse } from "next/server";

export class HttpError extends Error {
  status: number;
  details?: Record<string, unknown>;

  constructor(status: number, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.details = details;
  }
}

function asHttpError(error: unknown): HttpError | null {
  if (error instanceof HttpError) return error;
  if (!error || typeof error !== "object") return null;
  const candidate = error as { name?: unknown; status?: unknown; message?: unknown; details?: Record<string, unknown> };
  if (candidate.name !== "HttpError" || typeof candidate.status !== "number" || typeof candidate.message !== "string") return null;
  return new HttpError(candidate.status, candidate.message, candidate.details);
}

export function errorResponse(error: unknown) {
  const httpError = asHttpError(error);
  if (httpError) {
    return NextResponse.json({ error: httpError.message, ...(httpError.details || {}) }, { status: httpError.status });
  }
  console.error(error);
  return NextResponse.json({ error: "The counter could not complete that action." }, { status: 500 });
}

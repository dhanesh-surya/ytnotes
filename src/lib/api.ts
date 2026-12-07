import { z } from "zod";
import { errorBody, AppError } from "@/lib/errors";

const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

export function objectId(value: string, label = "id"): string {
  if (!OBJECT_ID_RE.test(value)) throw AppError.badRequest(`Invalid ${label}`);
  return value;
}

export function jsonOk(data: unknown, status = 200) {
  return Response.json(data, { status });
}

export function jsonError(err: unknown) {
  const { status, body } = errorBody(err);
  return Response.json(body, { status });
}

export async function readJson<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw AppError.badRequest("Request body must be valid JSON");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw AppError.badRequest(
      parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; ")
    );
  }
  return parsed.data;
}

import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "@/server/auth/session";

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function handleApiError(err: unknown) {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      { error: "Validation failed", details: err.errors.map((e) => `${e.path.join(".")}: ${e.message}`) },
      { status: 400 }
    );
  }
  if (err instanceof Error) {
    const status = /not found/i.test(err.message)
      ? 404
      : /already|insufficient|required|invalid/i.test(err.message)
      ? 400
      : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() || "local";
  return req.headers.get("x-real-ip") || "local";
}

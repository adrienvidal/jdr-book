import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/better-auth";

// The handler is created per request (auth() reads the base and the secret), not at build time
export async function GET(request: Request): Promise<Response> {
  return toNextJsHandler(auth()).GET(request);
}

export async function POST(request: Request): Promise<Response> {
  return toNextJsHandler(auth()).POST(request);
}

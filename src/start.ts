import { createStart, createMiddleware } from "@tanstack/react-start";
import { renderErrorPage } from "./lib/error-page";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) throw error;
    console.error(error);
    return new Response(renderErrorPage(), { status: 500, headers: { "content-type": "text/html; charset=utf-8" } });
  }
});

// Bloqueia chamadas às funções do servidor vindas de outros sites.
const sameOrigin = createMiddleware().server(async ({ next, request }) => {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (request.method !== "GET" && origin && new URL(origin).host !== host)
    return new Response("Origem não permitida", { status: 403 });
  return next();
});

export const startInstance = createStart(() => ({ requestMiddleware: [errorMiddleware, sameOrigin] }));

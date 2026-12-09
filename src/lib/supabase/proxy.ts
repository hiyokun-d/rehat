// Helper for Next 16's `proxy.ts` (the renamed middleware). Refreshes the Supabase session
// cookie on each request and returns the response to hand back. It decides nothing about
// routes: redirects per role belong in the caller. Not wired yet; there is no src/proxy.ts.
import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { supabaseConfig } from "./config";

const STALE_AUTH_CODES = new Set([
  "refresh_token_not_found",
  "refresh_token_already_used",
  "session_expired",
]);

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, anonKey } = supabaseConfig();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers)) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // getUser() validates the token with Supabase; getSession() would trust the cookie as is.
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error?.code && STALE_AUTH_CODES.has(error.code)) {
    // Clear dead Supabase auth cookies on both the forwarded request and the browser response so
    // Route Handlers (guard.ts) and future polls stop repeating refresh_token_not_found.
    const staleNames = request.cookies
      .getAll()
      .map((c) => c.name)
      .filter((name) => name.startsWith("sb-"));
    if (staleNames.length > 0) {
      for (const name of staleNames) request.cookies.delete(name);
      response = NextResponse.next({ request });
      for (const name of staleNames) response.cookies.delete(name);
    }
  }

  return { response, user };
}

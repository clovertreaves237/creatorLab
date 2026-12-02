import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { requestBaseUrl } from "@/lib/site-url";

/**
 * Supabase Auth Callback Route
 * Exchanges auth code for session token (email confirmation & Google OAuth)
 */
export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  // Send the user back to the address they are actually on (the test link behind the tunnel, or the live site).
  // request.url is the server's own view (http://localhost:3100 behind the tunnel), which phones cannot open.
  const base = requestBaseUrl(request.headers, requestUrl.origin);
  const code = requestUrl.searchParams.get("code");
  // Accept ?next= or ?redirect=, but only paths inside CreatorLab (no open redirect to other sites)
  const next = safeRedirectPath(requestUrl.searchParams.get("next") || requestUrl.searchParams.get("redirect"));

  if (code) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-key";

    const response = NextResponse.redirect(new URL(next, base));

    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    });

    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return response;
    }
  }

  // Redirect to sign in on error
  return NextResponse.redirect(new URL("/signin?error=auth_callback_failed", base));
}

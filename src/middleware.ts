import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isProtectedRoute = createRouteMatcher([
  "/history(.*)",
  "/profile(.*)",
  "/traces(.*)",
  "/dashboard(.*)",
  "/api/opportunities/history(.*)",
  "/api/profile(.*)",
]);

export default clerkMiddleware(async (auth, req) => {
  // During automated E2E test runs, allow test user bypass if test identity is supplied
  if (process.env.ENABLE_TEST_AUTH === 'true') {
    const testHeader = req.headers.get("x-test-user-id");
    const testCookie = req.cookies.get("test_user_id")?.value;
    if (testHeader || testCookie) {
      return NextResponse.next();
    }
  }

  // Allow public demo trace inspection
  if (req.nextUrl.pathname === '/traces/demo') {
    return;
  }

  if (isProtectedRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
    "/__clerk/:path*",
  ],
};

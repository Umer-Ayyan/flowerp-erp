import { NextRequest, NextResponse } from "next/server";

const ADMIN_SECRET = process.env.NEXT_PUBLIC_ADMIN_SECRET || "flowerp-admin-2026";

export function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  if (pathname.startsWith("/admin")) {
    // Check cookie first (set after first valid access)
    const cookie = request.cookies.get("admin_access");
    if (cookie?.value === ADMIN_SECRET) {
      return NextResponse.next();
    }

    // Check ?key= query param — set cookie and redirect to clean URL
    const key = searchParams.get("key");
    if (key === ADMIN_SECRET) {
      const cleanUrl = new URL(pathname, request.url);
      const response = NextResponse.redirect(cleanUrl);
      response.cookies.set("admin_access", ADMIN_SECRET, {
        httpOnly: true,
        secure: true,
        sameSite: "strict",
        maxAge: 60 * 60 * 8,
        path: "/",
      });
      return response;
    }

    // Not authorized — return 404 (don't reveal admin exists)
    return new NextResponse(null, { status: 404 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};

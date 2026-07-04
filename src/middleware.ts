import { auth } from "@/lib/auth/middleware";
import { NextResponse } from "next/server";
import { Role } from "@prisma/client";

const adminPublicPaths = ["/admin/login"];

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const session = req.auth;
  const role = session?.user?.role;

  if (pathname.startsWith("/admin")) {
    if (adminPublicPaths.includes(pathname)) {
      if (session && (role === Role.ADMIN || role === Role.STAFF)) {
        return NextResponse.redirect(new URL("/admin/dashboard", req.url));
      }
      return NextResponse.next();
    }

    if (!session || (role !== Role.ADMIN && role !== Role.STAFF)) {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }

    const staffRestrictedPrefixes = [
      "/admin/products",
      "/admin/analytics",
      "/admin/inventory/adjust",
      "/admin/inventory/thresholds",
    ];

    if (
      role === Role.STAFF &&
      staffRestrictedPrefixes.some((prefix) => pathname.startsWith(prefix))
    ) {
      return NextResponse.redirect(new URL("/admin/dashboard", req.url));
    }
  }

  const customerProtectedPrefixes = ["/checkout", "/orders"];
  if (customerProtectedPrefixes.some((prefix) => pathname.startsWith(prefix))) {
    if (!session || role !== Role.CUSTOMER) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/admin/:path*", "/checkout/:path*", "/orders/:path*"],
};

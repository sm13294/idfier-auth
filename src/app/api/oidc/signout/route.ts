import { NextRequest, NextResponse } from "next/server";
import { RESULT_COOKIE } from "@/lib/oidc";

/** Demo F: forget the sign-in and go back to the demos. */
export async function POST(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/", request.nextUrl.origin), 303);
  response.cookies.delete({ name: RESULT_COOKIE, path: "/" });
  return response;
}

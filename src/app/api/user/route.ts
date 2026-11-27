import { NextRequest, NextResponse } from "next/server";
import { IdfierApiError, idfierFromEnv } from "@/lib/services/idfier";

/**
 * Ongoing access (Demo C): reads a user's current data from IDfier with the
 * id this site stored at login.
 *
 * A demo shortcut: a real integration takes the id from its own logged-in
 * session, never from the browser, and doesn't hand the data back like this.
 */
export async function POST(request: NextRequest) {
  const { id } = await request.json().catch(() => ({}));
  if (typeof id !== "string" || !/^u_[0-9a-f]{32}$/.test(id)) {
    return NextResponse.json({ error: "Missing or invalid id" }, { status: 400 });
  }

  try {
    const data = await idfierFromEnv().getUser(id);
    return NextResponse.json({ status: "SUCCESS", data });
  } catch (error) {
    const httpStatus = error instanceof IdfierApiError ? error.httpStatus : 500;
    const code = error instanceof IdfierApiError ? error.code : undefined;
    console.error("[IDfier] read user failed:", httpStatus, error instanceof Error ? error.message : error);
    // The two answers a business must handle: access removed, and user gone
    if (httpStatus === 403 && code === "consent_required") {
      return NextResponse.json({ status: "CONSENT_REQUIRED" });
    }
    if (httpStatus === 404) {
      return NextResponse.json({ status: "NOT_FOUND" });
    }
    return NextResponse.json(
      { error: error instanceof IdfierApiError ? error.message : "Could not read the data." },
      { status: 502 },
    );
  }
}

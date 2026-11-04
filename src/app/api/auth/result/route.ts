import { NextRequest, NextResponse } from "next/server";
import { IdfierApiError, idfierFromEnv } from "@/lib/services/idfier";

/**
 * The session's status, and the user's data once approved.
 *
 * A demo shortcut: a real integration keeps the referenceId in an httpOnly
 * cookie and logs the user in on the server (Integration Guide, step 4),
 * rather than handing the data to the browser.
 */
export async function POST(request: NextRequest) {
  const { referenceId } = await request.json().catch(() => ({}));
  if (typeof referenceId !== "string" || !referenceId) {
    return NextResponse.json({ error: "Missing referenceId" }, { status: 400 });
  }

  try {
    const result = await idfierFromEnv().getResult(referenceId);
    return NextResponse.json({ status: "SUCCESS", data: result });
  } catch (error) {
    const httpStatus = error instanceof IdfierApiError ? error.httpStatus : 500;
    console.error("[IDfier] result check failed:", httpStatus, error instanceof Error ? error.message : error);
    // 404: the session doesn't exist (or belongs to another client): final
    return NextResponse.json(
      {
        error:
          httpStatus === 404
            ? "This login session no longer exists. Start a new one."
            : error instanceof IdfierApiError
              ? error.message
              : "Could not check the login.",
        final: httpStatus === 404,
      },
      { status: httpStatus === 404 ? 404 : 502 },
    );
  }
}

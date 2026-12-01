import { NextResponse } from "next/server";
import { IdfierApiError, idfierFromEnv } from "@/lib/services/idfier";

/**
 * The link's status and, once answered, what this site received and how the
 * person verified. (A demo shortcut, as for logins: a real integration keeps
 * the data on its server.)
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid link id" }, { status: 400 });
  }
  try {
    const { status, method, result } = await idfierFromEnv().getLink(id);
    return NextResponse.json({ status: "SUCCESS", data: { status, method, result } });
  } catch (error) {
    const httpStatus = error instanceof IdfierApiError ? error.httpStatus : 500;
    console.error("[IDfier] link check failed:", httpStatus, error instanceof Error ? error.message : error);
    return NextResponse.json(
      { error: error instanceof IdfierApiError ? error.message : "Could not check the link.", final: httpStatus === 404 },
      { status: httpStatus === 404 ? 404 : 502 },
    );
  }
}

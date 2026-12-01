import { NextResponse } from "next/server";
import { IdfierApiError, idfierFromEnv } from "@/lib/services/idfier";

/**
 * Demo D: a verification link for someone without the IDfier app. The
 * browser shows its address as a QR code. Created only when asked for: each
 * link uses a verification credit.
 */
export async function POST() {
  try {
    const { id, url, expiresAt } = await idfierFromEnv().createLink();
    return NextResponse.json({ status: "SUCCESS", data: { id, url, expiresAt } });
  } catch (error) {
    console.error("[IDfier] create link failed:", error instanceof Error ? error.message : error);
    const message = error instanceof IdfierApiError ? error.message : "Could not create the link. Try again.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

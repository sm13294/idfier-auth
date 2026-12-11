import { NextResponse } from "next/server";
import { IdfierApiError, idfierFromEnv } from "@/lib/services/idfier";
import { validAgeCheck } from "@/lib/ageCheck";

/**
 * Demo D: a verification link for someone without the IDfier app. The
 * browser shows its address as a QR code. Created only when asked for: each
 * link uses a verification credit.
 * Body { ageCheck: "ageOver18" } (Demo E): the link asks only that.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    let ageCheck: string | null = null;
    if (body?.ageCheck !== undefined && body?.ageCheck !== null) {
      ageCheck = validAgeCheck(body.ageCheck);
      if (!ageCheck) {
        return NextResponse.json({ error: "That isn't an age check IDfier answers." }, { status: 400 });
      }
    }
    const { id, url, expiresAt } = await idfierFromEnv().createLink(ageCheck ? [ageCheck] : undefined);
    return NextResponse.json({ status: "SUCCESS", data: { id, url, expiresAt } });
  } catch (error) {
    console.error("[IDfier] create link failed:", error instanceof Error ? error.message : error);
    const message = error instanceof IdfierApiError ? error.message : "Could not create the link. Try again.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { IdfierApiError, idfierFromEnv } from "@/lib/services/idfier";
import { validAgeCheck } from "@/lib/ageCheck";

// The API accepts a photo of at most 3 MB (decoded)
const MAX_PHOTO_BYTES = 3 * 1024 * 1024;

/**
 * Starts a Login with IDfier session.
 * Body: {} for a normal login (Demo A), or { photo: "data:image/jpeg;base64,..." }
 * for a photo check (Demo B). A photo check is its own request: it asks only
 * for photoMatch, so the user shares nothing but the yes/no and the score.
 * { access: "ongoing" } (Demo C) asks the user to let this site read their
 * data again later, so it only has to store their id.
 * { ageCheck: "ageOver18" } (Demo E) asks only that: the user shares a yes or
 * no, not their name or date of birth.
 * Returns what the browser needs to draw the QR code.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    let photo: string | undefined;
    if (body?.photo !== undefined && body?.photo !== null) {
      const match = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.photo));
      if (!match) {
        return NextResponse.json({ error: "The photo must be a JPEG or PNG." }, { status: 400 });
      }
      if (Buffer.byteLength(match[2], "base64") > MAX_PHOTO_BYTES) {
        return NextResponse.json({ error: "The photo is larger than 3 MB." }, { status: 400 });
      }
      photo = body.photo;
    }

    let ageCheck: string | null = null;
    if (body?.ageCheck !== undefined && body?.ageCheck !== null) {
      ageCheck = validAgeCheck(body.ageCheck);
      if (!ageCheck) {
        return NextResponse.json({ error: "That isn't an age check IDfier answers." }, { status: 400 });
      }
    }

    const session = await idfierFromEnv().createLoginRequest(
      photo
        ? { photo, scopes: ["photoMatch"] }
        : ageCheck
          ? { scopes: [ageCheck] }
          : body?.access === "ongoing"
            ? { access: "ongoing" }
            : {},
    );
    return NextResponse.json({ status: "SUCCESS", data: session });
  } catch (error) {
    console.error("[IDfier] create login request failed:", error instanceof Error ? error.message : error);
    const message =
      error instanceof IdfierApiError ? error.message : "Could not start the login. Try again.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

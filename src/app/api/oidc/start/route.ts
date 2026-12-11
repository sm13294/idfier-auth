import { NextRequest, NextResponse } from "next/server";
import * as client from "openid-client";
import { FLOW_COOKIE, SCOPE, callbackUrl, encodeCookie, oidcConfig, type OidcFlow } from "@/lib/oidc";

export const dynamic = "force-dynamic";

/**
 * Demo F: sends the browser to IDfier's sign-in page, which shows the QR code.
 * state, nonce and the PKCE verifier wait in a cookie for the callback.
 */
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  try {
    const config = await oidcConfig();
    const flow: OidcFlow = {
      state: client.randomState(),
      nonce: client.randomNonce(),
      verifier: client.randomPKCECodeVerifier(),
      redirectUri: callbackUrl(origin),
    };
    const url = client.buildAuthorizationUrl(config, {
      redirect_uri: flow.redirectUri,
      scope: SCOPE,
      code_challenge: await client.calculatePKCECodeChallenge(flow.verifier),
      code_challenge_method: "S256",
      state: flow.state,
      nonce: flow.nonce,
    });

    const response = NextResponse.redirect(url, 303);
    response.cookies.set(FLOW_COOKIE, encodeCookie(flow), {
      httpOnly: true,
      secure: origin.startsWith("https:"),
      sameSite: "lax",
      path: "/api/oidc",
      maxAge: 15 * 60,
    });
    return response;
  } catch (error) {
    console.error("[IDfier] OpenID Connect start failed:", error instanceof Error ? error.message : error);
    return NextResponse.redirect(new URL("/?oidc_error=unavailable", origin), 303);
  }
}

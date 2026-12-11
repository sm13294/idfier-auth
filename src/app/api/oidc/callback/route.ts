import { NextRequest, NextResponse } from "next/server";
import * as client from "openid-client";
import {
  FLOW_COOKIE,
  RESULT_COOKIE,
  decodeCookie,
  encodeCookie,
  issuer,
  oidcConfig,
  type OidcFlow,
  type OidcResult,
} from "@/lib/oidc";

export const dynamic = "force-dynamic";

/**
 * Demo F: IDfier sends the browser back here with a code (or an error). The
 * code is exchanged for tokens; openid-client checks state, PKCE, the issuer
 * and the ID token (signature, audience, nonce, expiry).
 */
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const flow = decodeCookie<OidcFlow>(request.cookies.get(FLOW_COOKIE)?.value);
  const secure = origin.startsWith("https:");

  const back = (error: string, description?: string) => {
    const url = new URL("/", origin);
    url.searchParams.set("oidc_error", error);
    if (description) url.searchParams.set("oidc_error_description", description);
    const response = NextResponse.redirect(url, 303);
    response.cookies.delete({ name: FLOW_COOKIE, path: "/api/oidc" });
    return response;
  };

  if (!flow) return back("expired");

  try {
    const config = await oidcConfig();
    // The address IDfier answered to: the registered redirect URL and its answer
    const currentUrl = new URL(flow.redirectUri);
    currentUrl.search = request.nextUrl.search;

    const tokens = await client.authorizationCodeGrant(config, currentUrl, {
      pkceCodeVerifier: flow.verifier,
      expectedState: flow.state,
      expectedNonce: flow.nonce,
      idTokenExpected: true,
    });
    const claims = tokens.claims();
    if (!claims || !tokens.id_token) throw new Error("No ID token");
    const userinfo = await client.fetchUserInfo(config, tokens.access_token, claims.sub);

    const result: OidcResult = {
      header: JSON.parse(Buffer.from(tokens.id_token.split(".")[0], "base64url").toString("utf8")),
      claims: { ...claims },
      userinfo: { ...userinfo },
      scope: tokens.scope ?? "",
      expiresIn: tokens.expiresIn() ?? null,
      refreshToken: Boolean(tokens.refresh_token),
      issuer: issuer(),
      clientId: config.clientMetadata().client_id,
      redirectUri: flow.redirectUri,
    };

    const response = NextResponse.redirect(new URL("/oidc", origin), 303);
    response.cookies.delete({ name: FLOW_COOKIE, path: "/api/oidc" });
    response.cookies.set(RESULT_COOKIE, encodeCookie(result), {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 60,
    });
    return response;
  } catch (error) {
    if (error instanceof client.AuthorizationResponseError) {
      return back(error.error, error.error_description);
    }
    console.error("[IDfier] OpenID Connect callback failed:", error instanceof Error ? error.message : error);
    return back("failed");
  }
}

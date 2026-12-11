import * as client from "openid-client";

/**
 * Demo F: Sign in with IDfier over OpenID Connect.
 *
 * The site uses openid-client, an ordinary OpenID Connect library, with three
 * settings: IDfier's issuer and the business's client id and secret (the same
 * ones as for the API). Nothing in this file is specific to IDfier.
 *
 *   IDFIER_OIDC_ISSUER   optional. Default: the origin of IDFIER_API_BASE_URL
 *                        + /oidc, so https://api.idfier.com/oidc in production
 *
 * The redirect URL, <this site>/api/oidc/callback, is registered for the
 * business in the IDfier business portal (Settings).
 */

export const SCOPE = "openid profile email";

/** state, nonce and the PKCE verifier, between /api/oidc/start and the callback */
export const FLOW_COOKIE = "idfier_oidc_flow";
/** What the result page shows (the demo keeps no server-side sessions) */
export const RESULT_COOKIE = "idfier_oidc_result";

export interface OidcFlow {
  state: string;
  nonce: string;
  verifier: string;
  redirectUri: string;
}

export interface OidcResult {
  /** The ID token's header: alg and kid */
  header: Record<string, unknown>;
  /** The ID token's claims, after openid-client checked them */
  claims: Record<string, unknown>;
  /** The answer of the userinfo endpoint, with the access token */
  userinfo: Record<string, unknown> | null;
  scope: string;
  expiresIn: number | null;
  refreshToken: boolean;
  issuer: string;
  clientId: string;
  redirectUri: string;
}

export function issuer(): string {
  const explicit = process.env.IDFIER_OIDC_ISSUER?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  return `${new URL(process.env.IDFIER_API_BASE_URL || "https://api.idfier.com").origin}/oidc`;
}

export const callbackUrl = (origin: string) => `${origin}/api/oidc/callback`;

let cached: Promise<client.Configuration> | null = null;

/** IDfier's settings, read once from its discovery document. */
export function oidcConfig(): Promise<client.Configuration> {
  if (!cached) {
    cached = (async () => {
      const id = process.env.IDFIER_CLIENT_ID;
      const secret = process.env.IDFIER_CLIENT_SECRET;
      if (!id || !secret) throw new Error("IDFIER_CLIENT_ID and IDFIER_CLIENT_SECRET are needed");
      const config = await client.discovery(new URL(issuer()), id, secret);
      // Also check the ID token's signature with the keys IDfier publishes
      client.enableNonRepudiationChecks(config);
      return config;
    })();
    cached.catch(() => {
      cached = null;
    });
  }
  return cached;
}

export const encodeCookie = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

export function decodeCookie<T>(value: string | undefined): T | null {
  if (!value) return null;
  try {
    return JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

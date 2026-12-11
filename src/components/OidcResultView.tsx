import type { OidcResult } from "@/lib/oidc";

// The ID token claims that are about the sign-in, not about the person
const PROTOCOL_CLAIMS = new Set(["iss", "aud", "exp", "iat", "nbf", "auth_time", "nonce", "at_hash", "c_hash", "acr", "amr", "azp", "sid", "sub", "jti"]);

const LABELS: Record<string, string> = {
  name: "Name",
  birthdate: "Date of birth",
  email: "Email",
  email_verified: "Email verified",
  preferred_username: "Handle",
  gender: "Gender",
  country: "Country",
  nationality: "Nationality",
  personal_number: "Personal number",
  document_type: "Document type",
  verification_level: "Verification level",
};

const labelFor = (claim: string) => {
  if (LABELS[claim]) return LABELS[claim];
  const over = /^age_over_(\d+)$/.exec(claim);
  if (over) return `Over ${over[1]}`;
  const range = /^age_between_(\d+)_and_(\d+)$/.exec(claim);
  if (range) return `Between ${range[1]} and ${range[2]}`;
  return claim;
};

const valueFor = (value: unknown): string => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

const json = (value: unknown) => JSON.stringify(value, null, 2);

const SectionTitle = ({ children }: { children: React.ReactNode }) => (
  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{children}</p>
);

const Code = ({ children }: { children: string }) => (
  <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-all rounded-xl bg-slate-50 p-4 font-mono text-[12.5px] leading-relaxed text-slate-800">
    {children}
  </pre>
);

export default function OidcResultView({ result }: { result: OidcResult }) {
  const { claims, header } = result;
  const personal = Object.entries(claims).filter(([claim]) => !PROTOCOL_CLAIMS.has(claim));
  const code = `import * as client from "openid-client";

// Once: IDfier's settings, from its discovery document
const config = await client.discovery(
  new URL("${result.issuer}"),
  process.env.IDFIER_CLIENT_ID,
  process.env.IDFIER_CLIENT_SECRET,
);

// Sign in: send the browser to IDfier
const url = client.buildAuthorizationUrl(config, {
  redirect_uri: "${result.redirectUri}",
  scope: "${result.scope || "openid profile email"}",
  code_challenge, code_challenge_method: "S256", state, nonce,
});

// Back from IDfier: exchange the code, check the ID token
const tokens = await client.authorizationCodeGrant(config, currentUrl, {
  pkceCodeVerifier, expectedState: state, expectedNonce: nonce,
});
const user = tokens.claims(); // sub, name, birthdate, email …`;

  return (
    <div className="overflow-hidden rounded-3xl bg-surface shadow-2xl">
      <div className="bg-ink p-10 text-center text-white">
        <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-white/20">
          <img src="/icon.png" alt="IDfier logo" className="h-20 w-20 object-cover" />
        </div>
        <h1 className="mb-2 text-3xl font-bold">Signed in with OpenID Connect</h1>
        {/* white/75, not a slate shade: the dark theme repaints the slates */}
        <p className="text-lg text-white/75">
          This is what the site received, through a standard OpenID Connect library.
        </p>
      </div>

      <div className="space-y-6 bg-gray-50 p-6">
        <section>
          <SectionTitle>Verified data</SectionTitle>
          {personal.length > 0 ? (
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {personal.map(([claim, value]) => (
                <div key={claim} className="rounded-xl border border-gray-200 bg-surface p-5 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-wide text-gray-500">{labelFor(claim)}</p>
                  <p className="mt-1 break-words text-lg font-semibold text-gray-900">{valueFor(value)}</p>
                  <p className="mt-1 font-mono text-xs text-gray-500">{claim}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-gray-600">No personal claims: the scopes asked for none this business has.</p>
          )}
          <p className="mt-4 text-xs text-gray-500">
            User ID for this site (<span className="font-mono">sub</span>):{" "}
            <span className="break-all font-mono">{String(claims.sub)}</span>
          </p>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-surface p-6 shadow-sm">
          <SectionTitle>The ID token</SectionTitle>
          <p className="mt-3 text-gray-700">
            Signed by IDfier ({String(header.alg ?? "RS256")}). openid-client checked the signature with the keys
            at <span className="break-all font-mono text-sm">{result.issuer}/jwks</span>, and the issuer, audience,
            nonce and expiry.
          </p>
          <div className="mt-1 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <div>
              <p className="mt-4 text-sm font-semibold text-slate-700">Header</p>
              <Code>{json(header)}</Code>
            </div>
            <div>
              <p className="mt-4 text-sm font-semibold text-slate-700">Claims</p>
              <Code>{json(claims)}</Code>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-surface p-6 shadow-sm">
          <SectionTitle>Userinfo</SectionTitle>
          <p className="mt-3 text-gray-700">
            The same data, read again from <span className="break-all font-mono text-sm">{result.issuer}/userinfo</span>{" "}
            with the access token{result.expiresIn ? ` (valid for ${Math.round(result.expiresIn / 60)} minutes)` : ""}.
            {result.refreshToken
              ? " IDfier also sent a refresh token: the site stays connected."
              : " No refresh token: this was a one-time sign-in."}
          </p>
          <Code>{json(result.userinfo)}</Code>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-surface p-6 shadow-sm">
          <SectionTitle>How this site is set up</SectionTitle>
          <dl className="mt-3 divide-y divide-slate-100 border-y border-slate-100">
            {[
              ["Issuer", result.issuer],
              ["Client ID", result.clientId],
              ["Client secret", "Kept on the server"],
              ["Redirect URL", result.redirectUri],
              ["Scope", result.scope || "openid profile email"],
            ].map(([term, value]) => (
              <div key={term} className="grid grid-cols-1 gap-x-4 gap-y-0.5 py-2.5 sm:grid-cols-[minmax(0,9rem)_1fr]">
                <dt className="text-sm text-slate-600">{term}</dt>
                <dd className="break-all font-mono text-[13px] text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-slate-600">
            The client ID and secret are the business&apos;s API credentials; the redirect URL is registered in the
            business portal. This is the code that signed you in:
          </p>
          <Code>{code}</Code>
        </section>
      </div>

      <div className="flex justify-center bg-gray-100 px-8 py-6">
        <form action="/api/oidc/signout" method="post">
          <button
            type="submit"
            className="cursor-pointer rounded-xl bg-brand-700 px-8 py-3 text-lg font-semibold text-white hover:bg-brand-800"
          >
            Sign out and try another demo
          </button>
        </form>
      </div>
    </div>
  );
}

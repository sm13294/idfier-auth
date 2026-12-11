import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import OidcResultView from "@/components/OidcResultView";
import { RESULT_COOKIE, decodeCookie, type OidcResult } from "@/lib/oidc";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Signed in with OpenID Connect · IDfier business demo",
  robots: { index: false },
};

/** Demo F: what the site received after an OpenID Connect sign-in. */
export default async function OidcPage() {
  const result = decodeCookie<OidcResult>((await cookies()).get(RESULT_COOKIE)?.value);
  if (!result) redirect("/");
  return (
    <div className="relative min-h-screen bg-page">
      <div className="relative z-10 mx-auto w-full max-w-5xl px-5 py-8 sm:px-8">
        <OidcResultView result={result} />
      </div>
    </div>
  );
}

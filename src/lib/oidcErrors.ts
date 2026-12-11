// Demo F: the messages for a sign-in that came back without a result (the
// callback's oidc_error). Apart from lib/oidc.ts, which is for the server.

/** What the visitor reads when a sign-in comes back without a result. */
export function oidcErrorMessage(code: string, description: string | null): string {
  if (code === "access_denied" && description === "The customer declined") {
    return "You declined the sign-in in the IDfier app.";
  }
  if (code === "access_denied" && description === "The sign-in expired") {
    return "The sign-in expired before it was approved. Start again.";
  }
  if (code === "expired") return "The sign-in took too long, or was started in another browser. Start again.";
  if (code === "unavailable") return "IDfier's sign-in couldn't be reached. Try again.";
  if (code === "failed") return "The sign-in couldn't be completed. Try again.";
  return description ? `IDfier: ${description}` : `IDfier answered ${code}.`;
}

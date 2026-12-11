import { useCallback } from "react";
import type { IdfierUser, LoginSession, SessionStatus } from "@/lib/services/idfier";

export type { IdfierUser, LoginSession, SessionStatus };

const POLL_INTERVAL_MS = 2000;
// Consecutive failed checks (network, server) before giving up
const MAX_FAILURES = 5;

export interface PollHandlers {
  onStatus: (status: SessionStatus) => void;
  /** `access` is "ongoing" when the user agreed to ongoing access */
  onApproved: (user: IdfierUser, access: "once" | "ongoing") => void;
  onDenied: () => void;
  onError: (message: string) => void;
}

/** Talks to this demo's own API routes (which call IDfier server-side). */
export const useIdfier = () => {
  /**
   * Starts a session. `photo` (a JPEG data URL) asks for a photoMatch check;
   * `access: "ongoing"` asks to read the user's data again later;
   * `ageCheck` (e.g. "ageOver18") asks only that.
   */
  const createLoginRequest = useCallback(
    async (options: { photo?: string; access?: "ongoing"; ageCheck?: string } = {}): Promise<LoginSession> => {
    const response = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(options),
    });
    const json = await response.json().catch(() => null);
    if (!response.ok || json?.status !== "SUCCESS") {
      throw new Error(json?.error || `Could not start the login (HTTP ${response.status})`);
    }
    return json.data as LoginSession;
    },
    [],
  );

  /**
   * Checks the session every 2 s until it ends: approved, denied, error or
   * expired. Returns a function that stops checking.
   */
  const pollResult = useCallback((session: LoginSession & { expiresAt?: string }, handlers: PollHandlers) => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;
    // Sessions last 5 minutes; the result also reports expiresAt
    let expiresAt = session.expiresAt
      ? Date.parse(session.expiresAt)
      : Date.parse(session.createdAt) + 5 * 60 * 1000;

    const next = () => {
      if (!stopped) timer = setTimeout(check, POLL_INTERVAL_MS);
    };

    const check = async () => {
      if (stopped) return;
      if (Date.now() > expiresAt) {
        handlers.onError("The QR code expired. Start a new login.");
        return;
      }
      try {
        const response = await fetch("/api/auth/result", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ referenceId: session.referenceId }),
        });
        const json = await response.json().catch(() => null);
        if (stopped) return;
        if (!response.ok || json?.status !== "SUCCESS") {
          if (json?.final) return handlers.onError(json.error);
          throw new Error(json?.error || `HTTP ${response.status}`);
        }
        failures = 0;
        const { user, session: s } = json.data as {
          user: IdfierUser | null;
          session: { status: SessionStatus; expiresAt?: string; access?: "once" | "ongoing" };
        };
        if (s.expiresAt) expiresAt = Date.parse(s.expiresAt);
        handlers.onStatus(s.status);

        if (s.status === "approved" && user) return handlers.onApproved(user, s.access === "ongoing" ? "ongoing" : "once");
        if (s.status === "denied") return handlers.onDenied();
        if (s.status === "error") return handlers.onError("The login failed in the IDfier app. Try again.");
        next();
      } catch (error) {
        if (stopped) return;
        failures++;
        console.warn("[IDfier demo] result check failed:", error);
        if (failures >= MAX_FAILURES) {
          handlers.onError("Lost contact with the server. Start a new login.");
          return;
        }
        next();
      }
    };

    check();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  return { createLoginRequest, pollResult };
};

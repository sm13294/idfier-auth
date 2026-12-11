"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/*
  Demo D: verifying without the IDfier app. The QR code holds a verification
  link (https://www.idfier.com/v/<token>). Scanned with an iPhone's Camera it
  opens the IDfier App Clip: the person scans their ID document and takes a
  selfie, or signs in with their IDfier account, and installs nothing. With
  IDfier installed the link opens the app; on Android or a computer, the link
  page on idfier.com.

  The link is created only when asked for: each one uses a verification
  credit.
*/

type LinkStatus = "sent" | "opened" | "approved" | "denied" | "cancelled" | "expired";

type State =
  | { kind: "idle" }
  | { kind: "creating" }
  | { kind: "waiting"; id: string; url: string; qr: string; status: LinkStatus }
  | { kind: "done"; status: LinkStatus; method: string | null; result: Record<string, unknown> | null }
  | { kind: "error"; message: string };

const POLL_MS = 3000;

const METHODS: Record<string, string> = {
  idfier: "an IDfier account",
  eudi_wallet: "an EU Digital Identity Wallet",
  document: "an ID document, without the app",
};

const CLOSED: Record<string, string> = {
  denied: "Declined",
  cancelled: "Cancelled",
  expired: "Expired",
};

const show = (value: unknown) =>
  value === null || value === undefined || value === ""
    ? "—"
    : typeof value === "boolean"
      ? value
        ? "Yes"
        : "No"
      : String(value);

/**
 * `ageCheck` (Demo E): the link asks only that check. `secondary`: the
 * button is the second choice on the panel, so it isn't filled.
 */
export default function ClipPanel({ ageCheck, secondary = false }: { ageCheck?: string; secondary?: boolean } = {}) {
  const [state, setState] = useState<State>({ kind: "idle" });

  const create = async () => {
    setState({ kind: "creating" });
    try {
      const response = await fetch("/api/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ageCheck ? { ageCheck } : {}),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || `HTTP ${response.status}`);
      const qr = await QRCode.toDataURL(body.data.url, {
        margin: 1,
        width: 520,
        color: { dark: "#0f172a", light: "#ffffff" },
      });
      setState({ kind: "waiting", id: body.data.id, url: body.data.url, qr, status: "sent" });
    } catch (error) {
      setState({ kind: "error", message: error instanceof Error ? error.message : "Could not create the link." });
    }
  };

  // Poll the link until it is answered or closed
  const waitingId = state.kind === "waiting" ? state.id : null;
  useEffect(() => {
    if (!waitingId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const response = await fetch(`/api/link/${waitingId}`, { cache: "no-store" });
        const body = await response.json();
        if (stopped) return;
        if (response.ok) {
          const { status, method, result } = body.data;
          if (status === "sent" || status === "opened") {
            setState((s) => (s.kind === "waiting" ? { ...s, status } : s));
          } else {
            setState({ kind: "done", status, method: method ?? null, result: result ?? null });
            return;
          }
        } else if (body.final) {
          setState({ kind: "error", message: body.error });
          return;
        }
      } catch {
        // Try again on the next tick
      }
      if (!stopped) timer = setTimeout(tick, POLL_MS);
    };
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [waitingId]);

  const buttonClass =
    "mt-7 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-brand-700 px-6 py-3.5 text-base font-semibold text-white transition-colors duration-200 hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500";

  const secondaryClass =
    "mt-4 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-surface px-6 py-3.5 text-base font-semibold text-slate-800 transition-colors duration-200 hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-50";

  if (state.kind === "idle" || state.kind === "creating") {
    return (
      <>
        <button
          type="button"
          onClick={create}
          disabled={state.kind === "creating"}
          className={secondary ? secondaryClass : buttonClass}
        >
          {state.kind === "creating" ? "Creating the link…" : "Show App Clip code"}
        </button>
        <p className="mt-3 text-center text-xs text-slate-500">
          Creates a verification link, which uses one verification credit.
        </p>
      </>
    );
  }

  if (state.kind === "waiting") {
    return (
      <div className="mt-7 flex flex-col items-center text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          <img src={state.qr} alt="QR code that opens the IDfier App Clip" className="h-56 w-56" />
        </div>
        <p className="mt-4 text-sm font-medium text-slate-800" aria-live="polite">
          {state.status === "opened" ? "Opened. Waiting for the verification…" : "Scan with your iPhone's Camera"}
        </p>
        <p className="mt-1 max-w-sm text-xs text-slate-500">
          Not the IDfier app: the Camera. With IDfier installed the code opens the app instead; on Android or a
          computer, the link page.
        </p>
        <a href={state.url} target="_blank" rel="noreferrer" className="mt-3 break-all text-xs text-brand-700 dark:text-brand-500 underline">
          {state.url}
        </a>
        <button
          type="button"
          onClick={() => setState({ kind: "idle" })}
          className="mt-4 cursor-pointer text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          Cancel
        </button>
      </div>
    );
  }

  if (state.kind === "done") {
    const approved = state.status === "approved";
    return (
      <div className="mt-7">
        <p className={`text-lg font-semibold ${approved ? "text-green-700" : "text-slate-800"}`}>
          {approved ? "Verified" : CLOSED[state.status] ?? state.status}
        </p>
        {state.method ? (
          <p className="mt-1 text-sm text-slate-600">
            With {METHODS[state.method] ?? state.method}{" "}
            <span className="font-mono text-xs text-slate-400">(method: {state.method})</span>
          </p>
        ) : null}
        {state.result ? (
          <dl className="mt-4 divide-y divide-slate-100 border-y border-slate-100">
            {Object.entries(state.result).map(([field, value]) => (
              <div key={field} className="grid grid-cols-1 gap-x-4 gap-y-0.5 py-2.5 sm:grid-cols-[minmax(0,11rem)_1fr]">
                <dt className="font-mono text-[13px] text-slate-900 break-words">{field}</dt>
                <dd className="break-all text-sm text-slate-600">{show(value)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <button type="button" onClick={() => setState({ kind: "idle" })} className={buttonClass}>
          New code
        </button>
      </div>
    );
  }

  return (
    <div className="mt-7">
      <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
        {state.message}
      </p>
      <button type="button" onClick={create} className={buttonClass}>
        Try again
      </button>
    </div>
  );
}

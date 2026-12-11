"use client";

import { useState } from "react";
import type { IdfierUser } from "@/hooks/useIdfier";
import type { DemoMode } from "@/hooks/useIdfierAuth";
import { ageCheckLabel, ageCheckQuestion } from "@/lib/ageCheck";

interface UserDataDisplayProps {
  userData: IdfierUser;
  mode: DemoMode;
  /** The photo this site sent for photoMatch (Demo B) */
  sentPhoto: string | null;
  /** "ongoing" when the user agreed to ongoing access (Demo C) */
  access: "once" | "ongoing";
  /** The age check asked for (Demo E), e.g. "ageOver18" */
  ageCheck: string | null;
  onLogout: () => void;
}

// Face-check fields get their own panel; `id` is shown separately
const FACE_FIELDS = new Set([
  "photoMatch",
  "photoMatchScore",
  "profilePicture",
  "profilePictureMatch",
  "profilePictureMatchScore",
]);

const LABELS: Record<string, string> = {
  fullname: "Full name",
  name: "Name",
  email: "Email",
  phone: "Phone",
  phoneNumber: "Phone",
  handle: "Handle",
  personalNo: "Personal number",
  dateOfBirth: "Date of birth",
  age: "Age",
  country: "Country",
  nationality: "Nationality",
  gender: "Gender",
  documentType: "Document type",
  authMethodId: "ID method",
  authLevel: "Verification level",
};

const labelFor = (key: string) =>
  LABELS[key] ??
  ageCheckLabel(key) ??
  key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());

const valueFor = (key: string, value: unknown): string => {
  if (value === null || value === undefined || value === "") return "—";
  if (key === "authMethodId") return value === 1 || value === "1" ? "Swedish BankID" : value === 2 || value === "2" ? "ID document scan" : String(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

function MatchBadge({ match, score }: { match?: boolean; score?: number }) {
  if (typeof match !== "boolean") {
    return (
      <span className="inline-flex items-center rounded-full bg-gray-100 text-gray-600 px-3 py-1 text-sm font-semibold">
        Couldn&apos;t be checked
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${
        match ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"
      }`}
    >
      {match ? "✓ Matches the ID photo" : "Doesn't match the ID photo"}
      {typeof score === "number" ? <span className="font-mono">· {score}/100</span> : null}
    </span>
  );
}

function ProfilePicturePanel({ user }: { user: IdfierUser }) {
  return (
    <section className="bg-surface rounded-2xl p-6 border border-gray-200 shadow-sm">
      <p className="text-xs font-bold text-blue-600 uppercase tracking-wide">Profile picture (scope: profilePicture)</p>
      {user.profilePicture ? (
        <div className="mt-4 flex flex-col sm:flex-row items-center gap-6">
          <img
            src={user.profilePicture}
            alt="Profile picture shared by IDfier"
            className="w-32 h-32 rounded-full object-cover border-4 border-surface shadow"
          />
          <div className="space-y-2 text-center sm:text-left">
            <p className="text-gray-700">The picture on the user&apos;s default IDfier profile.</p>
            <MatchBadge match={user.profilePictureMatch} score={user.profilePictureMatchScore} />
          </div>
        </div>
      ) : (
        <p className="mt-3 text-gray-600">
          No profile picture was shared. Either the user has no picture on their default IDfier profile,
          or the <code className="font-mono text-sm">profilePicture</code> scope isn&apos;t enabled for
          this demo&apos;s business client.
        </p>
      )}
    </section>
  );
}

function PhotoMatchPanel({ user, sentPhoto }: { user: IdfierUser; sentPhoto: string | null }) {
  const checked = typeof user.photoMatch === "boolean";
  return (
    <section className="bg-surface rounded-2xl p-6 border border-gray-200 shadow-sm">
      <p className="text-xs font-bold text-indigo-600 uppercase tracking-wide">Photo check (scope: photoMatch)</p>
      <div className="mt-4 flex flex-col sm:flex-row items-center gap-6">
        {sentPhoto ? (
          <img src={sentPhoto} alt="The photo you gave this site" className="w-32 h-32 rounded-full object-cover border-4 border-surface shadow" />
        ) : null}
        <div className="space-y-2 text-center sm:text-left">
          <p className="text-gray-700">
            The photo you gave this site, compared by IDfier with the photo on your ID. This site never sees
            your ID photo.
          </p>
          {checked ? (
            <MatchBadge match={user.photoMatch} score={user.photoMatchScore} />
          ) : (
            <p className="text-gray-600 text-sm">
              No result: the check isn&apos;t possible when the user verified without an ID document (e.g.
              BankID) or shared from an EU wallet.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

/** Demo E: the one answer this site got, yes or no. */
function AgeCheckPanel({ user, scope }: { user: IdfierUser; scope: string }) {
  const answer = user[scope];
  return (
    <section className="bg-surface rounded-2xl p-6 border border-gray-200 shadow-sm">
      <p className="text-xs font-bold text-blue-600 uppercase tracking-wide">
        Age check (scope: <span className="normal-case">{scope}</span>)
      </p>
      <p className="mt-4 text-gray-700">Is this person {ageCheckQuestion(scope)}?</p>
      <p
        className={`mt-2 text-4xl font-bold ${
          answer === true ? "text-green-700" : answer === false ? "text-amber-700" : "text-gray-500"
        }`}
      >
        {answer === true ? "Yes" : answer === false ? "No" : "Not verified"}
      </p>
      <p className="mt-3 text-sm text-gray-600">
        {typeof answer === "boolean"
          ? "IDfier worked this out from the date of birth on the verified ID. This site never sees the date of birth."
          : "IDfier has no verified date of birth for this person, so the answer was left out. Treat it as no."}
      </p>
    </section>
  );
}

type ReadState =
  | { kind: "idle" }
  | { kind: "reading" }
  | { kind: "ok"; at: Date; scopes: string[] }
  | { kind: "removed" }
  | { kind: "gone" }
  | { kind: "error"; message: string };

/**
 * Demo C: what the site stores (only the id), and reading the user's data
 * again from IDfier. `onRead` replaces the data shown below with what IDfier
 * answered now, or clears it when access is gone.
 */
function OngoingAccessPanel({
  id,
  access,
  onRead,
}: {
  id: string;
  access: "once" | "ongoing";
  onRead: (user: IdfierUser | null) => void;
}) {
  const [state, setState] = useState<ReadState>({ kind: "idle" });

  const read = async () => {
    setState({ kind: "reading" });
    try {
      const response = await fetch("/api/user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const json = await response.json().catch(() => null);
      if (json?.status === "SUCCESS") {
        onRead(json.data.user as IdfierUser);
        setState({ kind: "ok", at: new Date(), scopes: json.data.access?.scopes ?? [] });
      } else if (json?.status === "CONSENT_REQUIRED") {
        onRead(null);
        setState({ kind: "removed" });
      } else if (json?.status === "NOT_FOUND") {
        onRead(null);
        setState({ kind: "gone" });
      } else {
        setState({ kind: "error", message: json?.error || `Could not read the data (HTTP ${response.status})` });
      }
    } catch {
      setState({ kind: "error", message: "Could not reach the server." });
    }
  };

  return (
    <section className="bg-surface rounded-2xl p-6 border border-gray-200 shadow-sm">
      <p className="text-xs font-bold text-emerald-600 uppercase tracking-wide">Connected app</p>

      {access === "ongoing" ? (
        <>
          <p className="mt-3 text-gray-700">
            This site is now one of your connected apps. This is all it has to store about you:
          </p>
          <p className="mt-2 font-mono text-sm bg-gray-100 rounded-lg px-3 py-2 break-all">{id}</p>
          <p className="mt-3 text-sm text-gray-600">
            With this ID the site reads your current data from IDfier when it needs it. Disconnect it in the
            IDfier app, then read again to see what the site gets.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={read}
              disabled={state.kind === "reading"}
              className="px-5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white font-semibold cursor-pointer disabled:opacity-50"
            >
              {state.kind === "reading" ? "Reading…" : "Read my data again from IDfier"}
            </button>
            {state.kind === "ok" ? (
              <span className="text-sm text-green-700">
                ✓ Read at {state.at.toLocaleTimeString()}
                {state.scopes.length > 0 ? ` · scopes: ${state.scopes.join(", ")}` : ""}
              </span>
            ) : null}
          </div>
          {state.kind === "removed" ? (
            <p className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-900">
              IDfier answered <span className="font-mono">403 consent_required</span>: you disconnected this
              site in the IDfier app, or the connection lapsed. The site can no longer read your data and has
              to ask you to connect again.
            </p>
          ) : null}
          {state.kind === "gone" ? (
            <p className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-900">
              IDfier answered <span className="font-mono">404</span>: there is no connection for this ID (for
              example, the IDfier account was deleted).
            </p>
          ) : null}
          {state.kind === "error" ? <p className="mt-3 text-sm text-red-600">{state.message}</p> : null}
        </>
      ) : (
        <p className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-900">
          This login was approved as a one-time login (<span className="font-mono">session.access: &quot;once&quot;</span>),
          so the site isn&apos;t connected and can&apos;t read your data again later. That happens when the IDfier app
          is too old to show connected apps, or when an EU wallet was used.
        </p>
      )}
    </section>
  );
}

export default function UserDataDisplay({
  userData: loginData,
  mode,
  sentPhoto,
  access,
  ageCheck,
  onLogout,
}: UserDataDisplayProps) {
  // Demo C: the data shown is replaced by each read; null once access is gone
  const [readData, setReadData] = useState<IdfierUser | null | undefined>(undefined);
  const userData: IdfierUser = readData === undefined ? loginData : readData ?? { id: loginData.id };
  const accessGone = readData === null;
  const fields = Object.entries(userData).filter(
    ([key]) => key !== "id" && !FACE_FIELDS.has(key) && !(mode === "age" && key === ageCheck),
  );
  const hasProfilePictureScope = "profilePicture" in userData;

  return (
    <div className="max-w-5xl w-full mx-auto px-4">
      <div className="bg-surface rounded-3xl shadow-2xl overflow-hidden">
        <div className="bg-ink p-10 text-white text-center">
          <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-5 overflow-hidden">
            <img src="/icon.png" alt="IDfier logo" className="w-20 h-20 object-cover" />
          </div>
          <h1 className="text-3xl font-bold mb-2">
            {mode === "photo" ? "Photo check done" : mode === "age" ? "Age check done" : "Signed in with IDfier"}
          </h1>
          <p className="text-slate-300 text-lg">This is what the business receives.</p>
        </div>

        <div className="p-6 bg-gray-50 space-y-6">
          {/* The demo's face check first, then any other check the client has */}
          {mode === "ongoing" ? (
            <OngoingAccessPanel id={loginData.id} access={access} onRead={setReadData} />
          ) : mode === "age" && ageCheck ? (
            <AgeCheckPanel user={userData} scope={ageCheck} />
          ) : mode === "photo" ? (
            <PhotoMatchPanel user={userData} sentPhoto={sentPhoto} />
          ) : (
            <ProfilePicturePanel user={userData} />
          )}
          {mode === "photo" && hasProfilePictureScope ? <ProfilePicturePanel user={userData} /> : null}

          {mode === "photo" && fields.length === 0 ? (
            <p className="text-sm text-gray-600">
              A photo check shares nothing else: no name, no email, no other data. Only the answer
              above, and an ID for this site.
            </p>
          ) : mode === "age" && fields.length === 0 ? (
            <>
              <p className="text-sm text-gray-600">
                An age check shares nothing else: no name, no date of birth, no other data. Only the answer
                above, and an ID for this site.
              </p>
              <p className="text-xs text-gray-500">
                User ID for this site: <span className="font-mono break-all">{userData.id}</span>
              </p>
            </>
          ) : (
          <section>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Verified data</p>
            {fields.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {fields.map(([key, value]) => (
                  <div key={key} className="bg-surface rounded-xl p-5 border border-gray-200 shadow-sm">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">{labelFor(key)}</p>
                    <p className="text-lg font-semibold text-gray-900 break-words mt-1">{valueFor(key, value)}</p>
                  </div>
                ))}
              </div>
            ) : accessGone ? (
              <p className="text-gray-600">Nothing: the site no longer has access to your data.</p>
            ) : (
              <p className="text-gray-600">No other fields are in this client&apos;s scopes.</p>
            )}
            <p className="text-xs text-gray-500 mt-4">
              User ID for this site: <span className="font-mono break-all">{userData.id}</span>
            </p>
          </section>
          )}
        </div>

        <div className="bg-gray-100 px-8 py-6 flex justify-center">
          <button
            onClick={onLogout}
            className="px-8 cursor-pointer py-3 bg-brand-700 hover:bg-brand-800 text-white rounded-xl font-semibold text-lg"
          >
            Try another demo
          </button>
        </div>
      </div>
    </div>
  );
}

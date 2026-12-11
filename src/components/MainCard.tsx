"use client";

import { useRef, useState } from "react";
import { photoToJpegDataUrl } from "@/lib/photo";
import { MAX_AGE, ageCheckQuestion, ageOverScope, ageRangeScope } from "@/lib/ageCheck";
import ClipPanel from "./ClipPanel";

interface MainCardProps {
  /** Sign in; IDfier shares the profile picture + whether it matches */
  onLogin: () => void;
  /** Photo check; IDfier says whether the photo shows the user */
  onPhotoLogin: (photo: string) => void;
  /** Sign in with ongoing access; the site only stores the user's id */
  onOngoingLogin: () => void;
  /** An age check on its own, e.g. "ageOver18"; the site gets a yes or no */
  onAgeLogin: (ageCheck: string) => void;
  /** The scenario shown first (back from an OpenID Connect sign-in: "oidc") */
  initialDemo?: DemoId;
}

export type DemoId = "profile" | "photo" | "ongoing" | "clip" | "age" | "oidc";

/** Demo E: which check the visitor picked */
type AgeChoice = "over18" | "over21" | "range";

const AGE_CHOICES: Array<[AgeChoice, string]> = [
  ["over18", "18 or older"],
  ["over21", "21 or older"],
  ["range", "In an age range"],
];

interface Demo {
  id: DemoId;
  no: string;
  name: string;
  /** One line under the name in the list */
  line: string;
  title: string;
  body: string;
  /** What this site gets back, as the API names it */
  receives: Array<[field: string, meaning: string]>;
  footnote: string;
  cta: string;
  isNew?: boolean;
}

const DEMOS: Demo[] = [
  {
    id: "profile",
    no: "01",
    name: "Sign in",
    line: "Verified data and a profile picture check",
    title: "Sign in with a verified identity",
    body: "Scan the code with the IDfier app and approve. The site gets the data it asked for, once.",
    receives: [
      ["id", "A stable ID for you on this site"],
      ["fullname, email …", "The fields in this demo's scopes"],
      ["profilePicture", "The picture on your IDfier profile"],
      ["profilePictureMatch", "Whether it matches your ID, with a score"],
    ],
    footnote: "Your ID photo is never shared with this site.",
    cta: "Login with IDfier",
  },
  {
    id: "photo",
    no: "02",
    name: "Photo check",
    line: "Is this photo really you? Yes or no",
    title: "Check a photo against your ID",
    body: "Give the site a photo and approve in the app. IDfier compares it with the photo on your ID.",
    receives: [
      ["id", "A stable ID for you on this site"],
      ["photoMatch", "Yes or no: the photo shows you"],
      ["photoMatchScore", "How close the match is, 0 to 100"],
    ],
    footnote: "Nothing else is shared: no name, no email. The photo is deleted after the check.",
    cta: "Check photo with IDfier",
  },
  {
    id: "ongoing",
    no: "03",
    name: "Connected app",
    line: "Stay connected: the site stores only an ID",
    title: "Connect, and let the site read your data when it needs it",
    body: "Approve in the app and this site becomes one of your connected apps. It keeps an ID for you and reads your current data from IDfier, until you disconnect it.",
    receives: [
      ["id", "The only thing this site stores"],
      ["session.access", "\"ongoing\" once you connect"],
      ["GET /business/users/:id", "Your current data, on request"],
    ],
    footnote: "You can disconnect this site in the IDfier app at any time.",
    cta: "Connect with IDfier",
  },
  {
    id: "clip",
    no: "04",
    name: "No app",
    line: "Verify with an ID document, nothing installed",
    title: "Verify without the IDfier app",
    body: "Scan the code with your iPhone's Camera. The IDfier App Clip opens: scan your passport, ID card or driving licence and take a selfie, or sign in with your IDfier account. Nothing is installed.",
    receives: [
      ["fullname, ageOver18 …", "What a document can answer of this demo's scopes"],
      ["authLevel", "Gold when the chip was read, otherwise Bronze"],
      ["method", "\"document\": you verified without the app"],
      ["id", "Only when you answer with an IDfier account: a document answer is one-time"],
    ],
    footnote: "Email and handle come from an IDfier profile, so a document can't share them.",
    cta: "Show App Clip code",
    isNew: true,
  },
  {
    id: "age",
    no: "05",
    name: "Age check",
    line: "Old enough? Yes or no, and nothing else",
    title: "Check an age, and nothing else",
    body: "Pick the check. Approve it in the IDfier app, or without the app in the App Clip. This site gets only a yes or no.",
    // Filled in from the check picked (receivesForAge)
    receives: [],
    footnote: "No name, no date of birth: IDfier works the answer out from your verified ID. In the app, this needs IDfier 2.5.2 or later.",
    cta: "Check age with IDfier",
    isNew: true,
  },
  {
    id: "oidc",
    no: "06",
    name: "OpenID Connect",
    line: "A standard sign-in library and three settings",
    title: "Sign in with IDfier, the standard way",
    body: "This site uses an ordinary OpenID Connect library, set up with IDfier's address and the business's client ID and secret. It sends you to IDfier's sign-in page: scan the code there with the IDfier app, approve, and you come back here signed in.",
    receives: [
      ["sub", "A stable ID for you on this site"],
      ["name, birthdate, preferred_username", "The profile scope"],
      ["email", "The email scope"],
      ["id_token", "All of it, signed by IDfier"],
    ],
    footnote: "No QR code on this site: IDfier's page shows it. Works with Auth.js, Keycloak, Auth0 and any other OpenID Connect client.",
    cta: "Sign in with IDfier",
    isNew: true,
  },
];

const receivesForAge = (scope: string | null): Array<[string, string]> => [
  [scope ?? "ageOver…", `Yes or no: you're ${scope ? ageCheckQuestion(scope) : "old enough"}`],
  ["id", "With the app or an IDfier account. None for a one-time document check"],
];

/** A whole age from 0 to MAX_AGE typed in a field, or null. */
const ageField = (value: string): number | null => {
  if (!/^\d{1,3}$/.test(value.trim())) return null;
  const age = Number(value);
  return age <= MAX_AGE ? age : null;
};

const IdfierMark = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 148 148" xmlns="http://www.w3.org/2000/svg" aria-hidden>
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M54.5507 1.49344C29.8072 6.38515 9.45849 23.5056 0.0612554 46.2968H24.59C26.6984 42.6535 29.2076 39.2465 32.1027 36.1758V111.368C29.4275 108.838 27.0207 106.051 24.9441 103.048H0C9.36986 125.913 29.7533 143.098 54.5507 148L54.5676 134.202C54.5507 134.197 54.4999 43.0969 54.4999 124.343V17.335C54.4999 53.3644 54.483 10.8061 54.4999 10.8012L54.5507 1.49344Z"
    />
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M87.1548 1.2754C82.6786 0.43794 78.0617 0 73.3426 0C70.439 0 67.5741 0.165788 64.7569 0.488414V122.183L64.8425 121.876L90.5354 147.574L90.8231 147.286C123.622 139.416 148 109.891 148 74.6722C148 54.2587 139.81 35.7584 126.538 22.2789L111.903 36.9165C120.597 46.4069 126.385 60.0338 125.916 78.0324C123.729 98.1577 112.208 113.615 96.0746 121.306L87.1542 112.384V21.9558L87.1556 21.9562L87.1548 1.2754Z"
    />
  </svg>
);

export default function MainCard({ onLogin, onPhotoLogin, onOngoingLogin, onAgeLogin, initialDemo }: MainCardProps) {
  const [selected, setSelected] = useState<DemoId>(initialDemo ?? "profile");
  const [ageChoice, setAgeChoice] = useState<AgeChoice>("over18");
  const [rangeMin, setRangeMin] = useState("18");
  const [rangeMax, setRangeMax] = useState("25");
  const fileInput = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);

  const demo = DEMOS.find((d) => d.id === selected) ?? DEMOS[0];

  const onPickFile = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    setPreparing(true);
    try {
      setPhoto(await photoToJpegDataUrl(file));
    } catch (error) {
      setPhoto(null);
      setPhotoError(error instanceof Error ? error.message : "Couldn't read that image.");
    } finally {
      setPreparing(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  // The age check scope, or null while the range typed isn't one
  const min = ageField(rangeMin);
  const max = ageField(rangeMax);
  const ageScope =
    ageChoice === "over18"
      ? ageOverScope(18)
      : ageChoice === "over21"
        ? ageOverScope(21)
        : min !== null && max !== null && min < max
          ? ageRangeScope(min, max)
          : null;
  const rangeError =
    ageChoice === "range" && ageScope === null
      ? min === null || max === null
        ? `Enter two ages from 0 to ${MAX_AGE}.`
        : "The first age must be lower than the second."
      : null;
  const receives = demo.id === "age" ? receivesForAge(ageScope) : demo.receives;

  const needsPhoto = demo.id === "photo" && !photo;
  const start = () => {
    if (demo.id === "profile") onLogin();
    else if (demo.id === "ongoing") onOngoingLogin();
    else if (demo.id === "age") {
      if (ageScope) onAgeLogin(ageScope);
    } else if (photo) onPhotoLogin(photo);
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16 lg:items-start">
      {/* Left: what this is, and the scenarios */}
      <div>
        <div className="flex items-center gap-3">
          <img src="/icon.png" alt="" className="h-9 w-9 rounded-lg" />
          <span className="text-sm font-semibold tracking-wide text-slate-900">
            IDfier <span className="font-normal text-slate-500">· Business demo</span>
          </span>
        </div>

        <h1 className="mt-8 text-[clamp(2rem,4.2vw,3rem)] font-semibold leading-[1.08] tracking-tight text-slate-900">
          See what a business gets from Login with IDfier.
        </h1>
        <p className="mt-4 max-w-md text-base leading-relaxed text-slate-600">
          Pick a scenario and approve it in the IDfier app. Afterwards this site shows you exactly what
          it received.
        </p>

        <div
          role="tablist"
          aria-label="Demo scenarios"
          className="mt-8 grid grid-cols-2 gap-1 rounded-2xl sm:grid-cols-3 bg-slate-200/60 p-1 lg:mt-10 lg:grid-cols-1 lg:gap-0 lg:rounded-none lg:bg-transparent lg:p-0"
        >
          {DEMOS.map((d) => {
            const active = d.id === selected;
            return (
              <button
                key={d.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="demo-panel"
                onClick={() => setSelected(d.id)}
                className={`group cursor-pointer rounded-xl px-3 py-2.5 text-center transition-colors duration-200 lg:flex lg:items-baseline lg:gap-5 lg:rounded-none lg:border-t lg:border-slate-200 lg:px-1 lg:py-5 lg:text-left lg:last:border-b ${
                  active ? "bg-raised shadow-sm lg:bg-transparent lg:shadow-none" : "hover:bg-raised/60 lg:hover:bg-transparent"
                }`}
              >
                <span
                  className={`hidden font-mono text-xs tabular-nums lg:inline ${
                    active ? "text-brand-700 dark:text-brand-500" : "text-slate-400"
                  }`}
                >
                  {d.no}
                </span>
                <span className="min-w-0 lg:flex-1">
                  <span
                    className={`block text-sm font-semibold lg:text-lg ${
                      active ? "text-slate-900" : "text-slate-500 group-hover:text-slate-800"
                    }`}
                  >
                    {d.name}
                    {d.isNew ? (
                      <span className="ml-2 hidden rounded-full bg-brand-50 px-2 py-0.5 align-middle text-[11px] font-semibold text-brand-800 dark:bg-brand-900/50 dark:text-brand-100 lg:inline">
                        New
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 hidden text-sm text-slate-500 lg:block">{d.line}</span>
                </span>
                <span
                  aria-hidden
                  className={`hidden text-lg transition-all duration-200 lg:inline ${
                    active ? "translate-x-0 text-brand-700 dark:text-brand-500 opacity-100" : "-translate-x-1 text-slate-300 opacity-0 group-hover:opacity-100"
                  }`}
                >
                  →
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: the selected scenario */}
      <div
        id="demo-panel"
        role="tabpanel"
        key={demo.id}
        className="demo-panel-in rounded-3xl border border-slate-200 bg-surface p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_24px_48px_-24px_rgba(15,23,42,0.18)] sm:p-9"
      >
        <p className="font-mono text-xs text-brand-700 dark:text-brand-500">
          {demo.no} <span className="text-slate-300">/</span> {demo.name}
        </p>
        <h2 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">{demo.title}</h2>
        <p className="mt-2 leading-relaxed text-slate-600">{demo.body}</p>

        {demo.id === "photo" ? (
          <div className="mt-6 flex items-center gap-4 rounded-2xl bg-slate-50 p-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-surface">
              {photo ? (
                <img src={photo} alt="Your photo" className="h-full w-full object-cover" />
              ) : (
                <svg className="h-7 w-7 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                capture="user"
                className="hidden"
                onChange={(e) => onPickFile(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={preparing}
                className="cursor-pointer rounded-lg border border-slate-300 bg-surface px-3.5 py-2 text-sm font-semibold text-slate-800 transition-colors hover:border-slate-400 disabled:opacity-50"
              >
                {preparing ? "Preparing…" : photo ? "Choose another photo" : "Choose or take a photo"}
              </button>
              <p className="mt-1.5 text-xs text-slate-500">A clear photo of your face.</p>
              {photoError ? <p className="mt-1 text-xs text-red-600">{photoError}</p> : null}
            </div>
          </div>
        ) : null}

        {demo.id === "age" ? (
          <fieldset className="mt-6 rounded-2xl bg-slate-50 p-4">
            <legend className="sr-only">The age check</legend>
            <p className="text-sm font-semibold text-slate-800" aria-hidden>
              Ask whether you&apos;re
            </p>
            <div role="radiogroup" aria-label="Ask whether you're" className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {AGE_CHOICES.map(([choice, label]) => {
                const checked = ageChoice === choice;
                return (
                  <button
                    key={choice}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    onClick={() => setAgeChoice(choice)}
                    className={`cursor-pointer rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                      checked
                        ? "border-brand-700 bg-surface text-brand-800 dark:border-brand-500 dark:text-brand-100"
                        : "border-slate-300 bg-surface text-slate-600 hover:border-slate-400"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            {ageChoice === "range" ? (
              <div className="mt-3">
                <div className="flex items-center gap-2 text-sm text-slate-700">
                  <label htmlFor="age-min">From</label>
                  <input
                    id="age-min"
                    inputMode="numeric"
                    value={rangeMin}
                    onChange={(e) => setRangeMin(e.target.value)}
                    aria-invalid={rangeError !== null}
                    className="w-16 rounded-lg border border-slate-300 bg-surface px-2 py-1.5 text-center text-slate-900"
                  />
                  <label htmlFor="age-max">to</label>
                  <input
                    id="age-max"
                    inputMode="numeric"
                    value={rangeMax}
                    onChange={(e) => setRangeMax(e.target.value)}
                    aria-invalid={rangeError !== null}
                    className="w-16 rounded-lg border border-slate-300 bg-surface px-2 py-1.5 text-center text-slate-900"
                  />
                  <span>years old, both included</span>
                </div>
                {rangeError ? (
                  <p role="alert" className="mt-1.5 text-xs text-red-600">
                    {rangeError}
                  </p>
                ) : null}
              </div>
            ) : null}
          </fieldset>
        ) : null}

        <div className="mt-7">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">This site receives</p>
          <dl className="mt-2 divide-y divide-slate-100 border-y border-slate-100">
            {receives.map(([field, meaning]) => (
              <div key={field} className="grid grid-cols-1 gap-x-4 gap-y-0.5 py-2.5 sm:grid-cols-[minmax(0,11rem)_1fr]">
                <dt className="font-mono text-[13px] text-slate-900 break-words">{field}</dt>
                <dd className="text-sm text-slate-600">{meaning}</dd>
              </div>
            ))}
          </dl>
        </div>

        {demo.id === "oidc" ? (
          <>
            {/* A plain link: the site's server sends the browser on to IDfier */}
            <a
              href="/api/oidc/start"
              className="mt-7 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-brand-700 px-6 py-3.5 text-base font-semibold text-white transition-colors duration-200 hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
            >
              <IdfierMark />
              <span>{demo.cta}</span>
            </a>
            <p className="mt-3 text-center text-xs text-slate-500">{demo.footnote}</p>
          </>
        ) : demo.id === "clip" ? (
          <>
            <ClipPanel />
            <p className="mt-3 text-center text-xs text-slate-500">{demo.footnote}</p>
          </>
        ) : demo.id === "age" ? (
          <>
            <button
              type="button"
              onClick={start}
              disabled={!ageScope}
              className="mt-7 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-brand-700 px-6 py-3.5 text-base font-semibold text-white transition-colors duration-200 hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >
              <IdfierMark />
              <span>{demo.cta}</span>
            </button>
            {ageScope ? (
              <>
                <p className="mt-6 text-center text-sm text-slate-600">No IDfier app? Use the App Clip on an iPhone.</p>
                {/* A new link for each check: the link carries its scope */}
                <ClipPanel key={ageScope} ageCheck={ageScope} secondary />
              </>
            ) : null}
            <p className="mt-4 text-center text-xs text-slate-500">{demo.footnote}</p>
          </>
        ) : (
          <>
        <button
          type="button"
          onClick={start}
          disabled={needsPhoto || preparing}
          className="mt-7 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-brand-700 px-6 py-3.5 text-base font-semibold text-white transition-colors duration-200 hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
        >
          <IdfierMark />
          <span>{needsPhoto ? "Choose a photo first" : demo.cta}</span>
        </button>
        <p className="mt-3 text-center text-xs text-slate-500">{demo.footnote}</p>
          </>
        )}
      </div>
    </div>
  );
}

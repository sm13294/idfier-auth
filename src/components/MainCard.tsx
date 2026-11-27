"use client";

import { useRef, useState } from "react";
import { photoToJpegDataUrl } from "@/lib/photo";

interface MainCardProps {
  /** Demo A: login; IDfier shares the profile picture + whether it matches */
  onLogin: () => void;
  /** Demo B: login with a photo; IDfier says whether it shows the user */
  onPhotoLogin: (photo: string) => void;
  /** Demo C: login with ongoing access; the site only stores the user's id */
  onOngoingLogin: () => void;
}

const IdfierMark = ({ className = "w-6 h-6" }: { className?: string }) => (
  <svg className={className} fill="white" viewBox="0 0 148 148" xmlns="http://www.w3.org/2000/svg" aria-hidden>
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

export default function MainCard({ onLogin, onPhotoLogin, onOngoingLogin }: MainCardProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);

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

  return (
    <div className="bg-white/90 backdrop-blur-sm rounded-3xl shadow-2xl p-8 sm:p-10 border border-white/20">
      <div className="mb-8 text-center">
        <div className="w-20 h-20 bg-gradient-to-br from-blue-500 via-indigo-600 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-5 shadow-lg overflow-hidden">
          <img src="/icon.png" alt="IDfier logo" className="w-20 h-20 object-cover" />
        </div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Login with IDfier</h1>
        <p className="text-gray-600">
          Demos of IDfier&apos;s face checks and ongoing access. Your ID photo is never shared with
          this site.
        </p>
      </div>

      <div className="space-y-5">
        {/* Demo A: profile picture */}
        <section className="rounded-2xl border border-gray-200 bg-white p-5">
          <p className="text-xs font-bold text-blue-600 uppercase tracking-wide">Demo A · Profile picture</p>
          <h2 className="text-lg font-bold text-gray-900 mt-1">Use your IDfier profile picture</h2>
          <p className="text-sm text-gray-600 mt-1 mb-4">
            Sign in. IDfier shares the picture on your default IDfier profile and whether it matches
            your ID.
          </p>
          <button
            type="button"
            onClick={onLogin}
            className="w-full bg-blue-600 hover:bg-blue-700 cursor-pointer text-white py-4 px-6 rounded-xl font-bold text-lg shadow flex items-center justify-center gap-3"
          >
            <IdfierMark />
            <span>Login with IDfier</span>
          </button>
        </section>

        {/* Demo B: photo the site has */}
        <section className="rounded-2xl border border-gray-200 bg-white p-5">
          <p className="text-xs font-bold text-indigo-600 uppercase tracking-wide">Demo B · Photo check</p>
          <h2 className="text-lg font-bold text-gray-900 mt-1">Upload a photo of yourself</h2>
          <p className="text-sm text-gray-600 mt-1 mb-4">
            Give us a photo and approve in the IDfier app. IDfier tells us only whether it shows you,
            with a match score. No other data is shared.
          </p>

          <div className="flex items-center gap-4 mb-4">
            <div className="w-20 h-20 rounded-full bg-gray-100 border border-gray-200 overflow-hidden flex items-center justify-center shrink-0">
              {photo ? (
                <img src={photo} alt="Your photo" className="w-full h-full object-cover" />
              ) : (
                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              )}
            </div>
            <div className="flex-1 min-w-0">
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
                className="px-4 py-2 rounded-lg border border-indigo-200 text-indigo-700 font-semibold hover:bg-indigo-50 cursor-pointer disabled:opacity-50"
              >
                {preparing ? "Preparing…" : photo ? "Choose another photo" : "Choose or take a photo"}
              </button>
              <p className="text-xs text-gray-500 mt-2">A clear photo of your face. It&apos;s deleted after the check.</p>
              {photoError ? <p className="text-xs text-red-600 mt-1">{photoError}</p> : null}
            </div>
          </div>

          <button
            type="button"
            onClick={() => photo && onPhotoLogin(photo)}
            disabled={!photo || preparing}
            className="w-full bg-indigo-600 hover:bg-indigo-700 cursor-pointer text-white py-4 px-6 rounded-xl font-bold text-lg shadow flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <IdfierMark />
            <span>Check photo with IDfier</span>
          </button>
        </section>

        {/* Demo C: ongoing access */}
        <section className="rounded-2xl border border-gray-200 bg-white p-5">
          <p className="text-xs font-bold text-emerald-600 uppercase tracking-wide">Demo C · Ongoing access</p>
          <h2 className="text-lg font-bold text-gray-900 mt-1">Let us read your data when we need it</h2>
          <p className="text-sm text-gray-600 mt-1 mb-4">
            Sign in and agree to ongoing access. This site then stores only an ID for you, and reads
            your data from IDfier when it needs it. You can remove access in the IDfier app at any time.
          </p>
          <button
            type="button"
            onClick={onOngoingLogin}
            className="w-full bg-emerald-600 hover:bg-emerald-700 cursor-pointer text-white py-4 px-6 rounded-xl font-bold text-lg shadow flex items-center justify-center gap-3"
          >
            <IdfierMark />
            <span>Login with ongoing access</span>
          </button>
        </section>
      </div>
    </div>
  );
}

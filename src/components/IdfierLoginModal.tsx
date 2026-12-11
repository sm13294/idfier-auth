"use client";

import { useRef, useEffect, useState } from "react";
import { IdfierQRCode } from "@/lib/services/IdfierQRCode";
import type { AuthStatus, DemoMode } from "@/hooks/useIdfierAuth";
import type { LoginSession } from "@/hooks/useIdfier";
import { ageCheckQuestion } from "@/lib/ageCheck";

interface IdfierLoginModalProps {
  isOpen: boolean;
  status: AuthStatus;
  mode: DemoMode;
  qrCodeData: LoginSession | null;
  /** Demo B: the photo being checked */
  photo?: string | null;
  /** Demo E: the age check asked for, e.g. "ageOver18" */
  ageCheck?: string | null;
  apiError: string | null;
  onClose: () => void;
  onRetry: () => void;
}

const MODE_HINT: Record<Exclude<DemoMode, "age">, string> = {
  profile: "IDfier will share the picture on your IDfier profile and whether it matches your ID.",
  photo: "A photo check only: IDfier says whether the photo you gave us shows you. Nothing else is shared.",
  ongoing: "Connected app: this site asks to read your data again later, until you disconnect it in the IDfier app.",
};

export default function IdfierLoginModal({
  isOpen,
  status,
  mode,
  qrCodeData,
  photo,
  ageCheck,
  apiError,
  onClose,
  onRetry,
}: IdfierLoginModalProps) {
  const hint =
    mode === "age"
      ? `An age check only: IDfier answers whether you're ${ageCheck ? ageCheckQuestion(ageCheck) : "old enough"}, yes or no. Your name and date of birth aren't shared.`
      : MODE_HINT[mode];
  const qrContainerRef = useRef<HTMLDivElement>(null);
  // The current signed payload (it changes every 2 s), for the phone button
  const [authPayload, setAuthPayload] = useState<string | null>(null);

  // One QR generator per session while the QR is on screen; stopped when the
  // session is scanned, ends, or the modal closes
  useEffect(() => {
    if (status !== "pending" || !qrCodeData || !qrContainerRef.current) return;
    const qr = new IdfierQRCode(
      qrCodeData.qrReferenceSecret,
      qrCodeData.createdAt,
      qrCodeData.referenceId,
      (_partial, complete) => setAuthPayload(complete),
    );
    qr.start(qrContainerRef.current);
    return () => {
      qr.stop();
      setAuthPayload(null);
    };
  }, [status, qrCodeData]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-ink/60 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
      <div className="bg-surface rounded-3xl shadow-2xl max-w-md w-full overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-ink p-6 text-white text-center relative">
          <div className="flex items-center justify-center mb-4">
            <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center overflow-hidden">
              <img
                src="/icon.png"
                alt="Idfier Logo"
                className="w-16 h-16 object-cover"
              />
            </div>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight">Login with IDfier</h2>
          <p className="text-slate-300 mt-1">Scan the QR code to continue</p>
          <p className="text-slate-400 text-sm mt-2">{hint}</p>

          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white hover:text-slate-200 transition-colors"
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Content (shared skeleton for all states) */}
        <div className="flex flex-col items-center justify-center space-y-6 p-8 min-h-[300px]">
          {status === "loading" && (
            <>
              <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-white animate-spin"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-gray-900">
                Generating QR code...
              </h3>
              <p className="text-gray-600">Please wait a few seconds</p>
            </>
          )}

          {status === "pending" && (
            <>
              <h3 className="text-xl font-bold text-gray-900">Scan QR Code</h3>
              {mode === "photo" && photo ? (
                <div className="flex items-center gap-3 rounded-xl bg-indigo-50 px-3 py-2">
                  <img src={photo} alt="Photo to check" className="w-10 h-10 rounded-full object-cover" />
                  <p className="text-sm text-indigo-900">This photo will be checked against your ID in IDfier.</p>
                </div>
              ) : null}
              <p className="text-gray-600">
                Use the IDfier app to scan this code
              </p>
              <div
                ref={qrContainerRef}
                className="w-64 h-64 bg-white border-4 border-gray-200 rounded-2xl flex items-center justify-center shadow-lg"
              />

              <p className="text-sm text-gray-600 font-semibold">Or</p>

              {/* On a phone: open the IDfier app with the same signed payload */}
              <button
                disabled={!authPayload}
                onClick={() => {
                  if (!authPayload) return;
                  window.location.href = `https://www.idfier.com/auth?authData=${encodeURIComponent(authPayload)}`;
                }}
                className="w-full cursor-pointer bg-brand-700 hover:bg-brand-800 disabled:opacity-50 disabled:cursor-wait text-white py-3 px-6 rounded-xl font-semibold flex items-center justify-center "
              >
                <svg
                  className="w-5 h-5"
                  fill="white"
                  viewBox="0 0 148 148"
                  xmlns="http://www.w3.org/2000/svg"
                >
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
                <span className="pl-2">On this phone? Open the IDfier app</span>
              </button>
            </>
          )}

          {status === "started" && mode === "photo" && photo && (
            <>
              <style>{`
                @keyframes idfier-scan { 0% { top: 0% } 50% { top: calc(100% - 3px) } 100% { top: 0% } }
                @keyframes idfier-ring { 0%,100% { box-shadow: 0 0 0 0 rgba(99,102,241,.45) } 50% { box-shadow: 0 0 0 10px rgba(99,102,241,0) } }
              `}</style>
              <div
                className="relative w-40 h-40 rounded-2xl overflow-hidden border-4 border-indigo-200"
                style={{ animation: "idfier-ring 1.6s ease-in-out infinite" }}
              >
                <img src={photo} alt="Your photo being checked" className="w-full h-full object-cover" />
                <div
                  className="absolute left-0 right-0 h-[3px] bg-indigo-500 shadow-[0_0_12px_rgba(99,102,241,.9)]"
                  style={{ animation: "idfier-scan 1.8s ease-in-out infinite" }}
                />
              </div>
              <h3 className="text-xl font-bold text-gray-900">Comparing your photo…</h3>
              <p className="text-gray-600 text-center">
                Approve in the IDfier app. IDfier then compares this photo with the photo on your ID.
                <br />
                <span className="text-sm text-gray-500">
                  This site never sees your ID photo. It only gets yes/no and a score.
                </span>
              </p>
            </>
          )}

          {status === "started" && !(mode === "photo" && photo) && (
            <>
              <div className="w-16 h-16 bg-gradient-to-r from-yellow-500 to-orange-500 rounded-full flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-white animate-pulse"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-gray-900">
                QR code scanned
              </h3>
              <p className="text-gray-600 text-center">
                Approve the request in the IDfier app.
                <br />
                <span className="text-sm text-gray-500">
                  The face check runs when you approve, so it can take a few seconds.
                </span>
              </p>
            </>
          )}

          {status === "error" && (
            <>
              <div className="w-16 h-16 bg-gradient-to-r from-red-500 to-pink-600 rounded-full flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-gray-900">
                Authentication Error
              </h3>
              <p className="text-gray-600">
                {apiError || "An unexpected error occurred"}
              </p>
              <button
                onClick={onRetry}
                className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 text-white py-3 px-6 rounded-xl font-semibold hover:shadow-lg transform hover:scale-105 transition-all duration-200"
              >
                Try Again
              </button>
            </>
          )}

          {status === "denied" && (
            <>
              <div className="w-16 h-16 bg-gradient-to-r from-red-500 to-red-600 rounded-full flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-gray-900">Access Denied</h3>
              <p className="text-gray-600 text-center">
                Authentication was denied.
                <br />
                Redirecting to home page in 2 seconds...
              </p>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div className="bg-gradient-to-r from-red-500 to-red-600 h-2 rounded-full animate-pulse"></div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

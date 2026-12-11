"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useIdfier, type IdfierUser, type LoginSession } from "./useIdfier";

export type AuthStatus = "idle" | "loading" | "pending" | "started" | "success" | "error" | "denied";

/**
 * Which face check the demo shows:
 *   profile — profilePicture: IDfier shares the picture on the user's default
 *             profile and whether it matches their ID
 *   photo   — photoMatch: the visitor gives this site a photo, and IDfier
 *             says whether it shows them
 * and ongoing access:
 *   ongoing — the site asks to read the user's data again later, and only
 *             stores their id
 *   age     — an age check on its own (ageOver18, ageBetween18And25): the
 *             site gets a yes or no and nothing else
 */
export type DemoMode = "profile" | "photo" | "ongoing" | "age";

export function useIdfierAuth() {
  const [userData, setUserData] = useState<IdfierUser | null>(null);
  const [showIdfierLogin, setShowIdfierLogin] = useState(false);
  const [idfierStatus, setIdfierStatus] = useState<AuthStatus>("idle");
  const [qrCodeData, setQrCodeData] = useState<LoginSession | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [mode, setMode] = useState<DemoMode>("profile");
  // The photo sent for photoMatch, shown next to the result
  const [sentPhoto, setSentPhoto] = useState<string | null>(null);
  // What the user agreed to: "ongoing" only when they approved ongoing access
  const [access, setAccess] = useState<"once" | "ongoing">("once");
  // The age check asked for (Demo E), shown with the result
  const [ageCheck, setAgeCheck] = useState<string | null>(null);
  // Remembered for "Try again"
  const lastRequest = useRef<{ mode: DemoMode; photo?: string; ageCheck?: string }>({ mode: "profile" });

  const stopPollingRef = useRef<(() => void) | null>(null);
  const { createLoginRequest, pollResult } = useIdfier();

  const stopPolling = useCallback(() => {
    stopPollingRef.current?.();
    stopPollingRef.current = null;
  }, []);

  useEffect(() => stopPolling, [stopPolling]);

  // A denied login closes the modal after a moment
  useEffect(() => {
    if (idfierStatus !== "denied") return;
    const timer = setTimeout(() => {
      setShowIdfierLogin(false);
      setIdfierStatus("idle");
    }, 2500);
    return () => clearTimeout(timer);
  }, [idfierStatus]);

  const startLogin = useCallback(
    async (nextMode: DemoMode, photo?: string, check?: string) => {
      stopPolling();
      lastRequest.current = { mode: nextMode, photo, ageCheck: check };
      setMode(nextMode);
      setSentPhoto(nextMode === "photo" ? photo ?? null : null);
      setAgeCheck(nextMode === "age" ? check ?? null : null);
      setIdfierStatus("loading");
      setShowIdfierLogin(true);
      setApiError(null);
      setQrCodeData(null);

      try {
        const session = await createLoginRequest(
          nextMode === "photo"
            ? { photo }
            : nextMode === "ongoing"
              ? { access: "ongoing" }
              : nextMode === "age"
                ? { ageCheck: check }
                : {},
        );
        setQrCodeData(session);
        setIdfierStatus("pending");

        stopPollingRef.current = pollResult(session, {
          onStatus: (status) => {
            if (status === "pending" || status === "started") setIdfierStatus(status);
          },
          onApproved: (user, agreedAccess) => {
            stopPollingRef.current = null;
            setAccess(agreedAccess);
            setUserData(user);
            setIdfierStatus("success");
            setShowIdfierLogin(false);
          },
          onDenied: () => {
            stopPollingRef.current = null;
            setIdfierStatus("denied");
          },
          onError: (message) => {
            stopPollingRef.current = null;
            setApiError(message);
            setIdfierStatus("error");
          },
        });
      } catch (error) {
        setApiError(error instanceof Error ? error.message : "Could not start the login.");
        setIdfierStatus("error");
      }
    },
    [createLoginRequest, pollResult, stopPolling],
  );

  const handleIdfierLogin = useCallback(() => startLogin("profile"), [startLogin]);
  const handlePhotoLogin = useCallback((photo: string) => startLogin("photo", photo), [startLogin]);
  const handleOngoingLogin = useCallback(() => startLogin("ongoing"), [startLogin]);
  const handleAgeLogin = useCallback((check: string) => startLogin("age", undefined, check), [startLogin]);
  const handleRetry = useCallback(
    () => startLogin(lastRequest.current.mode, lastRequest.current.photo, lastRequest.current.ageCheck),
    [startLogin],
  );

  const handleCloseModal = useCallback(() => {
    stopPolling();
    setShowIdfierLogin(false);
    setIdfierStatus("idle");
  }, [stopPolling]);

  const handleLogout = useCallback(() => {
    stopPolling();
    setUserData(null);
    setAccess("once");
    setSentPhoto(null);
    setAgeCheck(null);
    setShowIdfierLogin(false);
    setIdfierStatus("idle");
    setApiError(null);
  }, [stopPolling]);

  const handleCloseError = useCallback(() => setApiError(null), []);

  return {
    userData,
    showIdfierLogin,
    idfierStatus,
    qrCodeData,
    apiError,
    mode,
    sentPhoto,
    access,
    ageCheck,
    handleIdfierLogin,
    handlePhotoLogin,
    handleOngoingLogin,
    handleAgeLogin,
    handleRetry,
    handleCloseModal,
    handleLogout,
    handleCloseError,
  };
}

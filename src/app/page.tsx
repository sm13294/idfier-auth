"use client";

import { useEffect, useState } from "react";
import MainCard from "@/components/MainCard";
import IdfierLoginModal from "@/components/IdfierLoginModal";
import UserDataDisplay from "@/components/UserDataDisplay";
import ErrorToast from "@/components/ErrorToast";
import { useIdfierAuth } from "@/hooks/useIdfierAuth";
import { oidcErrorMessage } from "@/lib/oidcErrors";

export default function Home() {
  // Demo F: back from an OpenID Connect sign-in that brought no result
  const [oidcError, setOidcError] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("oidc_error");
    if (!code) return;
    setOidcError(oidcErrorMessage(code, params.get("oidc_error_description")));
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const {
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
  } = useIdfierAuth();

  return (
    <div className="relative min-h-screen bg-page">
      {/* A soft wash of IDfier's blue behind the top of the page */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(60%_100%_at_15%_0%,rgba(24,164,224,0.13),transparent)]"
      />

      <div
        className={`relative z-10 mx-auto w-full px-5 sm:px-8 ${
          userData ? "max-w-5xl py-8" : "max-w-6xl py-10 lg:flex lg:min-h-screen lg:flex-col lg:justify-center lg:py-16"
        }`}
      >
        {!userData ? (
          <>
            <MainCard
              // Remounted on the OpenID Connect scenario after an error there
              key={oidcError ? "oidc" : "demos"}
              initialDemo={oidcError ? "oidc" : undefined}
              onLogin={handleIdfierLogin}
              onPhotoLogin={handlePhotoLogin}
              onOngoingLogin={handleOngoingLogin}
              onAgeLogin={handleAgeLogin}
            />
            <IdfierLoginModal
              isOpen={showIdfierLogin}
              status={idfierStatus}
              mode={mode}
              qrCodeData={qrCodeData}
              photo={sentPhoto}
              ageCheck={ageCheck}
              apiError={apiError}
              onClose={handleCloseModal}
              onRetry={handleRetry}
            />
          </>
        ) : (
          <UserDataDisplay
            userData={userData}
            mode={mode}
            sentPhoto={sentPhoto}
            access={access}
            ageCheck={ageCheck}
            onLogout={handleLogout}
          />
        )}
      </div>

      <ErrorToast
        error={apiError ?? oidcError}
        onClose={() => {
          handleCloseError();
          setOidcError(null);
        }}
      />
    </div>
  );
}

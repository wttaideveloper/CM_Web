"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import ShellI18nProvider from "@/i18n/ShellI18nProvider";
import SuperAdminPasswordResetFlow from "@/components/auth/SuperAdminPasswordResetFlow";
import { ROUTE_PATHS } from "@/routing/route-ownership";
import {
  buildAuthCallbackPath,
  getEnterpriseAdminAppOrigin,
  getSafeEnterpriseAdminReturnUrl,
  getPlatformAdminAppOrigin,
  getSafePlatformAdminReturnUrl,
  getSafeShellReturnPath,
  loginSuperAdmin,
  SuperAdminAuthError,
  startLogin,
  useAuth,
} from "@ihp/auth";

function LoginPageContent() {
  const { t } = useTranslation("shell");
  const searchParams = useSearchParams();
  const { authenticated, isLoading } = useAuth();
  const returnTo = searchParams.get("return_to");
  const enterpriseAdminReturnUrl = getSafeEnterpriseAdminReturnUrl(returnTo);
  const platformAdminReturnUrl = getSafePlatformAdminReturnUrl(returnTo);
  const shellReturnPath = getSafeShellReturnPath(returnTo);
  const registrationHref =
    shellReturnPath === ROUTE_PATHS.public.individualProviderOnboarding
      ? `${ROUTE_PATHS.public.auth.register}?return_to=${encodeURIComponent(shellReturnPath)}&provider_signup=individual`
      : ROUTE_PATHS.public.auth.register;
  const [loginType, setLoginType] = useState<"super-admin" | "admin">(() =>
    enterpriseAdminReturnUrl ||
    shellReturnPath === ROUTE_PATHS.public.individualProviderOnboarding
      ? "admin"
      : "super-admin",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [superAdminEmail, setSuperAdminEmail] = useState("");
  const [superAdminPassword, setSuperAdminPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [superAdminResetOpen, setSuperAdminResetOpen] = useState(false);
  const crossAppReturnUrl = enterpriseAdminReturnUrl ?? platformAdminReturnUrl;
  const isSuperAdmin = loginType === "super-admin";

  useEffect(() => {
    if (isLoading || !authenticated || isSuperAdmin) {
      return;
    }

    if (crossAppReturnUrl) {
      window.location.replace(crossAppReturnUrl);
      return;
    }

    if (shellReturnPath) {
      window.location.replace(shellReturnPath);
      return;
    }

    const enterpriseAdminOrigin = getEnterpriseAdminAppOrigin();
    if (enterpriseAdminOrigin) {
      window.location.replace(
        new URL("/admin/dashboard", enterpriseAdminOrigin).toString(),
      );
    }
  }, [authenticated, crossAppReturnUrl, isLoading, isSuperAdmin, shellReturnPath]);

  const subtitle = isSuperAdmin
    ? "Sign in to the Super Admin portal"
    : "Sign in to your Enterprise Owner or Staff portal";
  const buttonLabel = isSuperAdmin
    ? "Sign In as Super Admin"
    : "Sign In to Enterprise Portal";
  const canSubmit = !isSubmitting;

  function handleWebPortalLogin() {
    const platformAdminOrigin = getPlatformAdminAppOrigin();
    if (!platformAdminOrigin) {
      setLoginError("Platform Admin origin is not configured.");
      return;
    }
    const targetUrl = platformAdminReturnUrl ?? new URL("/dashboard", platformAdminOrigin).toString();
    const callbackPath = buildAuthCallbackPath(targetUrl);
    startLogin({
      ...(callbackPath === "/auth/validate" ? {} : { callbackPath }),
      rememberMe,
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setLoginError(null);
    setIsSubmitting(true);

    try {
      if (isSuperAdmin) {
        const platformAdminOrigin = getPlatformAdminAppOrigin();
        if (!platformAdminOrigin) {
          throw new Error("Platform Admin origin is not configured.");
        }
        const formData = new FormData(event.currentTarget);
        const email = ((formData.get("email") as string | null) ?? superAdminEmail).trim() || superAdminEmail.trim();
        const password = (formData.get("password") as string | null) ?? superAdminPassword;

        if (email && password) {
          try {
            setSuperAdminEmail(email);
            setSuperAdminPassword(password);
            await loginSuperAdmin({ email, password, rememberMe });
            window.location.assign(platformAdminReturnUrl ?? new URL("/dashboard", platformAdminOrigin).toString());
            return;
          } catch (error) {
            const message = error instanceof Error ? error.message : "";
            const isWebPortalRequired =
              message.toLowerCase().includes("web portal") ||
              message.toLowerCase().includes("external users");
            if (!isWebPortalRequired) {
              throw error;
            }
          }
        }

        handleWebPortalLogin();
        return;
      }

      if (shellReturnPath) {
        const callbackPath = buildAuthCallbackPath(shellReturnPath);
        startLogin({
          ...(callbackPath === "/auth/validate" ? {} : { callbackPath }),
          rememberMe: false,
        });
        return;
      }

      // Enterprise sign-in completes on the Enterprise Admin origin so the
      // Invigorate session cookie is scoped to that host. The Shell never
      // handles enterprise credentials.
      const enterpriseAdminOrigin = getEnterpriseAdminAppOrigin();
      if (enterpriseAdminOrigin) {
        const enterpriseLoginUrl = new URL("/auth/login", enterpriseAdminOrigin);
        if (enterpriseAdminReturnUrl) {
          enterpriseLoginUrl.searchParams.set("return_to", enterpriseAdminReturnUrl);
        }
        window.location.assign(enterpriseLoginUrl.toString());
        return;
      }

      // Fallback when the Enterprise Admin origin is not configured: keep the
      // Shell-hosted OIDC flow.
      const callbackPath = buildAuthCallbackPath(searchParams.get("return_to"));
      startLogin({
        ...(callbackPath === "/auth/validate" ? {} : { callbackPath }),
        rememberMe: false,
      });
    } catch (error) {
      setLoginError(
        error instanceof SuperAdminAuthError && error.kind === "transport"
          ? t("superAdminLogin.networkError")
          : error instanceof SuperAdminAuthError && error.kind === "login"
            ? error.message
            : error instanceof Error
              ? error.message
              : "Unable to start secure login.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main suppressHydrationWarning className="min-h-screen bg-white text-[#06201c] lg:h-screen lg:overflow-hidden">
      <div className="grid min-h-screen lg:h-screen lg:grid-cols-[1.08fr_1fr]">
        <section className="relative flex min-h-[640px] overflow-hidden bg-[#1f6a58] px-6 py-8 text-white sm:px-10 lg:h-screen lg:min-h-0 lg:px-[58px] lg:py-9">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_16%,rgba(255,255,255,0.18)_0_1px,transparent_1px),linear-gradient(135deg,rgba(16,88,72,0.94),rgba(45,116,95,0.86))] bg-[length:48px_48px,auto]" />
          <div className="absolute inset-0 opacity-30">
            <div className="absolute left-[-3%] top-[12%] h-80 w-60 -rotate-5 rounded-[28px] border border-white/10 bg-transparent" />
            <div className="absolute left-[3%] top-[52%] h-64 w-28 rotate-3 rounded-[30px] border border-white/10 bg-transparent" />
            <div className="absolute right-[7%] top-[11%] h-64 w-[28rem] rotate-3 rounded-2xl border border-white/10 bg-transparent" />
            <div className="absolute right-[4%] top-[50%] h-64 w-28 -rotate-3 rounded-[30px] border border-white/10 bg-transparent" />
            <div className="absolute left-[34%] bottom-[10%] h-40 w-72 rotate-[-4deg] rounded-[24px] border border-white/10 bg-transparent" />
            <div className="absolute right-[-7%] bottom-[-8%] h-64 w-[31rem] rotate-3 rounded-2xl border border-white/10 bg-transparent" />
          </div>

          <div className="relative z-10 flex w-full max-w-[760px] flex-col lg:h-full">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-white/70 bg-white/10 lg:h-10 lg:w-10">
                <svg
                  aria-hidden="true"
                  className="h-8 w-8 lg:h-5 lg:w-5"
                  viewBox="0 0 32 32"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M25 7C15.2 7.9 8.3 13.6 7.6 23.7C15.7 24.2 23.1 18.8 25 7Z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M8.5 22.8C12 19.4 15.4 17.5 20 16.6"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <p className="text-[28px] font-bold tracking-tight lg:text-[22px]">
                Invigorate Health
              </p>
            </div>

            <div className="mt-24 max-w-[620px] sm:mt-28 lg:mt-12">
              <p className="text-[12px] font-bold uppercase tracking-[0.28em] text-white/65 sm:text-[13px]">
                Enterprise Platform
              </p>
              <h1 className="mt-6 max-w-[500px] text-[42px] font-extrabold leading-[1.14] tracking-normal text-white sm:text-[50px] lg:mt-5 lg:text-[36px] lg:leading-[1.12]">
                Power Your Wellness Business
              </h1>
              <p className="mt-7 max-w-[500px] text-xl leading-[1.55] text-white/95 sm:text-[23px] lg:mt-5 lg:text-[16px] lg:leading-[1.42]">
                Manage enterprises, showcase products &amp; services, host events,
                and build a thriving wellness community - all in one platform.
              </p>
            </div>

            <div className="mt-auto grid w-full max-w-[430px] grid-cols-3 gap-6 pb-10 pt-20 lg:pb-12 lg:pt-8">
              <div className="text-left">
                <p className="text-[32px] font-extrabold lg:text-[24px]">142+</p>
                <p className="mt-1.5 text-[12px] text-white/70">Enterprises</p>
              </div>
              <div className="text-left">
                <p className="text-[32px] font-extrabold lg:text-[24px]">8.2K</p>
                <p className="mt-1.5 text-[12px] text-white/70">
                  Active Members
                </p>
              </div>
              <div className="text-left">
                <p className="text-[32px] font-extrabold lg:text-[24px]">$2.4M</p>
                <p className="mt-1.5 text-[12px] text-white/70">
                  Platform GMV
                </p>
              </div>
            </div>

            <p className="absolute bottom-1 left-0 right-0 text-center text-[11px] text-white/45">
              &copy; 2026 Invigorate Health, Inc. — Admin & Owner Portal
            </p>
          </div>
        </section>

        <section className="flex min-h-screen items-center justify-center px-6 py-12 sm:px-10 lg:h-screen lg:min-h-0 lg:px-12 lg:py-8">
          <div className="w-full max-w-[430px]">
            <div className="mb-6 flex justify-center">
              <div className="inline-flex rounded-full bg-[#e9f4ee] p-0.5 shadow-[0_1px_0_rgba(7,53,45,0.03)]">
                <button
                  type="button"
                  onClick={() => {
                    setLoginType("super-admin");
                    setLoginError(null);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition ${
                    isSuperAdmin
                      ? "bg-white text-[#1f6a58] shadow-sm"
                      : "text-[#35544b] hover:text-[#1f6a58]"
                  }`}
                  aria-pressed={isSuperAdmin}
                >
                  <span className="inline-flex items-center gap-2">
                    <svg
                      aria-hidden="true"
                      className="h-3.5 w-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M12 3L19 6V11C19 15.5 16.1 19.7 12 21C7.9 19.7 5 15.5 5 11V6L12 3Z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>Super Admin</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginType("admin");
                    setRememberMe(false);
                    setLoginError(null);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition ${
                    !isSuperAdmin
                      ? "bg-white text-[#1f6a58] shadow-sm"
                      : "text-[#35544b] hover:text-[#1f6a58]"
                  }`}
                  aria-pressed={!isSuperAdmin}
                >
                  <span className="inline-flex items-center gap-2">
                    <svg
                      aria-hidden="true"
                      className="h-3.5 w-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M4 21H20"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      <path
                        d="M6 21V5C6 4.45 6.45 4 7 4H14C14.55 4 15 4.45 15 5V21"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M15 9H18C18.55 9 19 9.45 19 10V21"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M9 8H12M9 12H12M9 16H12"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span>Enterprise Owner / Staff</span>
                  </span>
                </button>
              </div>
            </div>

            <div>
              {isSuperAdmin && superAdminResetOpen ? <SuperAdminPasswordResetFlow onBackToLogin={() => setSuperAdminResetOpen(false)} /> : <>
              <h2 className="text-[24px] font-extrabold tracking-tight text-[#041a16] sm:text-[26px]">
                Welcome back
              </h2>
              <p className="mt-1.5 text-[14px] text-[#55746b]">{subtitle}</p>
              </>}

            {!superAdminResetOpen ? <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
              {isSuperAdmin ? <>
                <label className="block text-[13px] font-semibold text-[#35544b]">Email<input required name="email" type="email" autoComplete="email" value={superAdminEmail} onChange={(event) => setSuperAdminEmail(event.target.value)} className="mt-1.5 h-10 w-full rounded-[13px] border border-[#c9ddd7] px-3 text-[14px]" /></label>
                <label className="block text-[13px] font-semibold text-[#35544b]">Password<span className="relative mt-1.5 block"><input required name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={superAdminPassword} onChange={(event) => setSuperAdminPassword(event.target.value)} className="h-10 w-full rounded-[13px] border border-[#c9ddd7] px-3 pr-12 text-[14px] focus:border-[#1f6a58] focus:outline-none focus:ring-4 focus:ring-[#226b58]/10" /><button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} className="absolute inset-y-0 right-0 rounded-r-[13px] px-3 text-[12px] font-semibold text-[#52736a] transition hover:text-[#1f6a58] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f6a58]">{showPassword ? "Hide" : "Show"}</button></span></label>
                <button type="button" onClick={() => { setLoginError(null); setSuperAdminResetOpen(true); }} className="text-left text-[13px] font-semibold text-[#0b5b4e] underline transition hover:text-[#083f35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f6a58]">{t("superAdminReset.forgotPassword")}</button>
              </> : (
                <p className="rounded-[13px] border border-[#c9ddd7] bg-[#f1f7f4] px-4 py-3 text-[13px] leading-5 text-[#55746b]">
                  Continue to the secure Invigorate Health sign-in page.
                </p>
              )}
              {isSuperAdmin ? (
                <label className="flex items-center gap-2 text-[13px] text-[#35544b]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(event) => setRememberMe(event.target.checked)}
                    className="h-6 w-6 rounded border-[#9fb5ad] accent-[#1f6a58]"
                  />
                  Remember me
                </label>
              ) : null}
              <button
                type="submit"
                disabled={!canSubmit}
                className="h-10 w-full rounded-[13px] bg-[#1f6a58] text-[14px] font-bold text-white shadow-[0_3px_6px_rgba(0,0,0,0.14)] transition hover:bg-[#185746] focus:outline-none focus:ring-4 focus:ring-[#226b58]/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Signing in..." : buttonLabel}
              </button>
            </form> : null}

            {!superAdminResetOpen && loginError ? (
              <div className="mt-3 space-y-2">
                <p role="alert" className="text-sm font-medium text-[#b42318]">{loginError}</p>
                {loginError.toLowerCase().includes("web portal") || loginError.toLowerCase().includes("external users") ? (
                  <button
                    type="button"
                    onClick={handleWebPortalLogin}
                    className="w-full rounded-[13px] bg-[#1f6a58] px-3.5 py-2.5 text-[13px] font-bold text-white shadow-sm transition hover:bg-[#185746]"
                  >
                    Continue to Web Portal Sign-In &rarr;
                  </button>
                ) : null}
              </div>
            ) : null}

            {!superAdminResetOpen ? <div className="mt-5">
              {isSuperAdmin ? (
                <div className="rounded-[13px] border border-[#f0c36a] bg-[#fff8e6] px-3.5 py-3 text-[12px] text-[#7a4b00]">
                  <p className="flex items-center gap-2 font-bold">
                    <svg
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M12 3L19 6V11C19 15.5 16.1 19.7 12 21C7.9 19.7 5 15.5 5 11V6L12 3Z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>Super Admin Access</span>
                  </p>
                  <p className="mt-0.5">This portal is restricted to authorized administrators only.</p>
                  <p className="mt-0.5">All actions are logged.</p>
                  <button
                    type="button"
                    onClick={handleWebPortalLogin}
                    className="mt-2 inline-flex items-center gap-1 text-[12px] font-bold text-[#683f00] underline hover:text-[#422800]"
                  >
                    <span>Sign in directly via Web Portal &rarr;</span>
                  </button>
                </div>
              ) : (
                <p className="space-y-2 text-center text-[13px] text-[#55746b]">
                  <span className="block">Not registered yet?{" "}<Link href={registrationHref} className="font-semibold text-[#0b5b4e] underline-offset-2 hover:underline">Apply for access &rarr;</Link></span>
                </p>
              )}
            </div> : null}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <ShellI18nProvider><Suspense
      fallback={(
        <main className="flex min-h-screen items-center justify-center bg-white text-sm font-semibold text-[#52736a]">
          Preparing secure sign in...
        </main>
      )}
    >
      <LoginPageContent />
    </Suspense></ShellI18nProvider>
  );
}

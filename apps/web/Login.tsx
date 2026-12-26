import { useLanguage } from "./locale";
import { useEffect, useState, type ReactNode } from "react";
import { desktop, http } from "./transport";
export function Login({ children }: { children: ReactNode }) {
  const [ready, set] = useState(desktop),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const { t, si, toggleLanguage } = useLanguage();
  // Dev server only: sign in with the local development token. Empty in production builds.
  const devToken = import.meta.env.DEV ? import.meta.env.VITE_DEV_TOKEN : "";
  const [auto, tryAuto] = useState(!desktop && !!devToken);
  useEffect(() => {
    if (!auto) return;
    http
      .login(devToken, "")
      .then(() => set(true))
      .catch((e) => fail("Automatic development sign-in failed: " + e))
      .finally(() => tryAuto(false));
  }, []);
  if (ready) return <>{children}</>;
  if (auto) return null;
  return (
    <main
      className="shell light signIn"
      style={{
        display: "grid",
        placeItems: "center",
        gridTemplateColumns: "1fr",
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          lock(true);
          try {
            const data = new FormData(form);
            await http.login(
              String(data.get("token")),
              String(data.get("otp") ?? ""),
            );
            form.reset();
            set(true);
          } catch (e) {
            fail(String(e));
          } finally {
            lock(false);
          }
        }}
      >
        <div>
          <div className="signInHead">
            <img src="/brand/mark.svg" width="52" height="52" alt="" />
            <button type="button" onClick={toggleLanguage}>
              {si ? "English" : "\u0dc3\u0dd2\u0d82\u0dc4\u0dbd"}
            </button>
          </div>
          <h1>SmartInnovate Network Vision</h1>
          <p>Sign in to the secure server with your access token.</p>
          <label>
            {t("Access token")}
            <input
              type="password"
              autoComplete="off"
              name="token"
              required
              minLength={32}
            />
          </label>
          <label>
            Authenticator code (if enabled)
            <input
              type="text"
              inputMode="numeric"
              name="otp"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
            />
          </label>
          <button className="primary" disabled={busy}>
            {t("Sign in")}
          </button>
          {error && <strong role="alert">{error}</strong>}
        </div>
      </form>
    </main>
  );
}

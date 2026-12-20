import { useLanguage } from "./locale";
import { useState, type ReactNode } from "react";
import { desktop, http } from "./transport";
export function Login({ children }: { children: ReactNode }) {
  const [ready, set] = useState(desktop),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const { t, si, toggleLanguage } = useLanguage();
  if (ready) return <>{children}</>;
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
          <img src="/brand/mark.svg" width="62" alt="" />
          <h1>SmartInnovate</h1>
          <button type="button" onClick={toggleLanguage}>
            {si ? "English" : "\u0dc3\u0dd2\u0d82\u0dc4\u0dbd"}
          </button>
          <p>Network Vision Enterprise · Secure server</p>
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

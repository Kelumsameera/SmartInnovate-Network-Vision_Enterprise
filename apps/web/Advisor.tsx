import { useState } from "react";
import type { Plan } from "./model";
import { bridge } from "./transport";
export function Advisor({ p }: { p: Plan }) {
  const [busy, lock] = useState(false),
    [result, set] = useState(""),
    [error, fail] = useState("");
  const missing = p.Devices.filter((d) => !d.IP).length,
    open = (p.Tickets ?? []).filter((t) => t.Status !== "Resolved").length;
  return (
    <>
      <h3>Recorded facts</h3>
      <section>
        {p.Devices.length} devices · {p.Cables.length} cable records · {open}{" "}
        unresolved tickets · {missing} devices without a recorded IP
      </section>
      <p>
        Only these counts and the selected model name go to the local Ollama
        endpoint. Use an installed offline model. No device commands are
        executed.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const name = String(new FormData(e.currentTarget).get("model"));
          lock(true);
          fail("");
          set("");
          try {
            set(
              await bridge.advisor.Advisor.Review(
                name,
                p.Devices.length,
                p.Cables.length,
                open,
                missing,
              ),
            );
          } catch (err) {
            fail(String(err));
          } finally {
            lock(false);
          }
        }}
      >
        <label>
          Installed local model
          <input required name="model" maxLength={129} />
        </label>
        <button className="primary" disabled={busy}>
          {busy ? "Reviewing…" : "Request local review"}
        </button>
      </form>
      {error && <strong>{error}</strong>}
      {result && (
        <section>
          <h3>Model suggestions · unverified</h3>
          <p style={{ whiteSpace: "pre-wrap" }}>{result}</p>
        </section>
      )}
    </>
  );
}

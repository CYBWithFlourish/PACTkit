"use client";

import { useState } from "react";
import { CodeBlock } from "./CodeBlock";

const gno = `import "gno.land/p/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/policy"
import "gno.land/r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/paykit"

spec := policy.AllSpec(
    policy.PauseSpec(),
    policy.AmountSpec("ugnot", 1, 1000000),
)
paykit.SetPolicy(cross(cur), "shop", spec.Canonical())
paykit.PayRegistry(cross(cur), "shop", nonce, 1000, "ugnot", receiver)`;

const sdk = `import { all, amountLimit, canonical, pauseGuard, payRegistryMsg, setPolicyMsg } from "@pactkit/sdk";

const spec = all(pauseGuard(), amountLimit("ugnot", 1, 1000000));
setPolicyMsg("shop", spec, { caller });
canonical(spec);
payRegistryMsg("shop", nonce, 1000, "ugnot", receiver, { caller });`;

export function InstallTabs() {
  const [tab, setTab] = useState<"gno" | "sdk">("gno");
  return (
    <div className="mt-4">
      <div className="flex gap-2 text-sm">
        <button
          type="button"
          onClick={() => setTab("gno")}
          className={`border px-3 py-1 ${tab === "gno" ? "border-emerald text-emerald" : "border-line text-white/60"}`}
        >
          Gno import
        </button>
        <button
          type="button"
          onClick={() => setTab("sdk")}
          className={`border px-3 py-1 ${tab === "sdk" ? "border-emerald text-emerald" : "border-line text-white/60"}`}
        >
          @pactkit/sdk
        </button>
      </div>
      {tab === "gno" ? <CodeBlock title="realm.gno" code={gno} /> : <CodeBlock title="app.ts" code={sdk} />}
    </div>
  );
}

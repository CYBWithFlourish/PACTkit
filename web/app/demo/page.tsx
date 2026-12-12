import type { Metadata } from "next";
import { Playground } from "@/components/Playground";

export const metadata: Metadata = { title: "Demo" };

export default function DemoPage() {
  return (
    <div className="py-10">
      <h1 className="text-3xl font-semibold">Playground</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70">
        Sandbox runs the duplicate key check and AmountLimit, PauseGuard, SpendingCap, and Allowlist
        rules in the browser. Live mode sends the same <code>@pactkit/sdk</code> messages through Adena
        to the realm path you set, on Onyx (<code>onyx-1</code>) or mainnet (<code>gnoland-1</code>).
        Every action shows the <code>gnokey</code> command and the SDK call.
      </p>
      <div className="mt-8">
        <Playground />
      </div>
    </div>
  );
}

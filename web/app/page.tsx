import Link from "next/link";
import { InstallTabs } from "@/components/InstallTabs";

const steps = [
  "cur.Previous().IsUserCall()",
  "unsafe.OriginSend() matches the expected denom and amount",
  "Reject a duplicate PaymentKey (nonce|amount|denom|receiver)",
  "Reject a paused registry, then policy.Evaluate (read only)",
  "policy.Commit records usage",
  "BankerTypeRealmSend to the receiver, or hold coins in custody",
  "Store a Receipt value",
  'chain.Emit("PaymentProcessed", ...)',
];

export default function HomePage() {
  return (
    <div className="py-12">
      <section className="grid items-center gap-10 md:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-emerald">Gno.land payment kit</p>
          <h1 className="mt-3 text-4xl font-semibold leading-tight">PACT Kit</h1>
          <p className="mt-4 max-w-xl text-white/75">
            A pure policy package decides if a payment is allowed. A payment realm checks the caller,
            the exact coins, and a duplicate key, then settles and stores a receipt.
          </p>
          <div className="mt-6 flex flex-wrap gap-3 text-sm">
            <Link href="/docs" className="bg-emerald px-4 py-2 font-medium text-obsidian">
              Read the docs
            </Link>
            <Link href="/demo" className="border border-line px-4 py-2 text-white hover:border-emerald">
              Open the demo
            </Link>
            <a
              href="https://github.com/CYBWithFlourish/PACTkit"
              className="border border-line px-4 py-2 text-white/80 hover:border-emerald"
            >
              GitHub
            </a>
          </div>
        </div>
        <img src="/logo.jpg" alt="PACT Kit logo" className="mx-auto w-full max-w-sm border border-line" />
      </section>

      <section className="mt-16 grid gap-4 md:grid-cols-2">
        <article className="border border-line bg-ink p-5">
          <h2 className="text-lg font-semibold">p/&lt;ns&gt;/pact/policy</h2>
          <p className="mt-2 text-sm leading-6 text-white/70">
            Pure package. <code>Policy.Evaluate</code> is read-only. <code>Commit</code> records usage
            only after every required rule accepts. <code>Spec.Compile</code> builds only the built-in rules.
          </p>
          <p className="mt-3 font-mono text-xs text-emerald">gno.land/p/&lt;ns&gt;/pact/policy</p>
        </article>
        <article className="border border-line bg-ink p-5">
          <h2 className="text-lg font-semibold">r/&lt;ns&gt;/pact/paykit</h2>
          <p className="mt-2 text-sm leading-6 text-white/70">
            Realm. <code>PayRegistry</code> verifies the user call and <code>OriginSend</code>, runs the
            stored spec, settles with <code>BankerTypeRealmSend</code>, and writes a receipt.
          </p>
          <p className="mt-3 font-mono text-xs text-emerald">gno.land/r/&lt;ns&gt;/pact/paykit</p>
        </article>
      </section>

      <section className="mt-16">
        <h2 className="text-xl font-semibold">Atomic payment pipeline</h2>
        <ol className="mt-4 space-y-2">
          {steps.map((step, i) => (
            <li key={step} className="flex gap-3 border border-line bg-ink px-4 py-3 text-sm">
              <span className="font-mono text-emerald">{i + 1}</span>
              <span className="text-white/80">{step}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16">
        <h2 className="text-xl font-semibold">Install</h2>
        <p className="mt-2 text-sm text-white/70">
          Call the realms from Gno, or build the same messages from <code>@pactkit/sdk</code>.
        </p>
        <InstallTabs />
      </section>
    </div>
  );
}

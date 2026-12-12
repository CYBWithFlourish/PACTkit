"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  AdenaSigner,
  MAINNET_CHAIN_ID,
  MAINNET_RPC,
  ONYX_CHAIN_ID,
  ONYX_RPC,
  PACTClient,
  newNonce,
  paykitPath,
  type AdenaContractRequest,
} from "@pactkit/sdk";
import { CodeBlock } from "@/components/CodeBlock";
import { applyPay, createRegistry, emptyState, savePolicy, setPaused, type SandboxState } from "@/lib/sandbox";
import { actionMessage, commandFor, formSpec, sdkSnippet, specText, type DemoAction, type DemoForm } from "@/lib/snippets";

const PAYER = "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5";
const RECEIVER = "g1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq";

type AdenaWallet = {
  AddEstablish?: (name: string) => Promise<{ status?: string; data?: { address?: string } }>;
  GetAccount?: () => Promise<{ data?: { address?: string } }>;
  DoContract: (request: AdenaContractRequest) => Promise<unknown>;
};

function readWallet(): AdenaWallet | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }
  return (window as unknown as { adena?: AdenaWallet }).adena;
}

const initial: DemoForm = {
  namespace: "g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l",
  pkgPath: paykitPath("g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l"),
  chainId: ONYX_CHAIN_ID,
  remote: ONYX_RPC,
  caller: PAYER,
  name: "shop",
  custody: false,
  paused: false,
  usePause: true,
  useAmount: true,
  min: "1",
  max: "1000",
  denom: "ugnot",
  useSpend: false,
  cap: "1500",
  bucket: "3600",
  window: "1",
  useAllow: false,
  allowParty: "payer",
  allowAddrs: PAYER,
  payer: PAYER,
  receiver: RECEIVER,
  nonce: "order-0001",
  amount: "500",
  sentAmount: "500",
};

export function Playground() {
  const [mode, setMode] = useState<"sandbox" | "live">("sandbox");
  const [form, setForm] = useState<DemoForm>(initial);
  const [action, setAction] = useState<DemoAction>("pay");
  const [state, setState] = useState<SandboxState>(emptyState);
  const [result, setResult] = useState("Sandbox is local. Nothing is sent.");
  const [ok, setOk] = useState<boolean | null>(null);
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);

  const preview = useMemo(() => {
    try {
      return { text: specText(form), error: "" };
    } catch (err) {
      return { text: "", error: err instanceof Error ? err.message : "bad spec" };
    }
  }, [form]);

  const snippet = useMemo(() => {
    try {
      return { code: sdkSnippet(action, form), cmd: commandFor(action, form), error: preview.error };
    } catch (err) {
      return { code: "", cmd: "", error: err instanceof Error ? err.message : "bad action" };
    }
  }, [action, form, preview.error]);

  function patch(partial: Partial<DemoForm>) {
    setForm((current) => ({ ...current, ...partial }));
  }

  function setNamespace(namespace: string) {
    patch({ namespace, pkgPath: paykitPath(namespace) });
  }

  function useNetwork(kind: "onyx" | "mainnet") {
    if (kind === "onyx") {
      patch({ remote: ONYX_RPC, chainId: ONYX_CHAIN_ID });
      return;
    }
    patch({ remote: MAINNET_RPC, chainId: MAINNET_CHAIN_ID });
  }

  function report(success: boolean, message: string) {
    setOk(success);
    setResult(message);
  }

  function onCreate() {
    setAction("create");
    try {
      setState((current) => createRegistry(current, form.name, form.custody));
      report(true, `created ${form.name}`);
    } catch (err) {
      report(false, err instanceof Error ? err.message : "create failed");
    }
  }

  function onPolicy() {
    setAction("policy");
    try {
      const spec = formSpec(form);
      setState((current) => savePolicy(current, form.name, spec));
      report(true, spec ? "policy stored" : "policy cleared");
    } catch (err) {
      report(false, err instanceof Error ? err.message : "policy failed");
    }
  }

  function onPause() {
    setAction("pause");
    try {
      setState((current) => setPaused(current, form.name, form.paused));
      report(true, form.paused ? "registry paused" : "registry unpaused");
    } catch (err) {
      report(false, err instanceof Error ? err.message : "pause failed");
    }
  }

  function onPay() {
    setAction("pay");
    try {
      const outcome = applyPay(state, {
        name: form.name,
        payer: form.payer,
        receiver: form.receiver,
        nonce: form.nonce,
        amount: BigInt(form.amount),
        denom: form.denom,
        sentAmount: BigInt(form.sentAmount),
        sentDenom: form.denom,
        now: Math.floor(Date.now() / 1000),
      });
      setState(outcome.state);
      report(outcome.ok, outcome.paymentKey ? `${outcome.message} ${outcome.paymentKey}` : outcome.message);
    } catch (err) {
      report(false, err instanceof Error ? err.message : "pay failed");
    }
  }

  async function connect() {
    const adena = readWallet();
    if (!adena?.AddEstablish && !adena?.GetAccount) {
      report(false, "Adena is not installed. Stay in sandbox, or install the wallet.");
      return;
    }
    setBusy(true);
    try {
      const established = adena.AddEstablish ? await adena.AddEstablish("PACT Kit") : undefined;
      const account = established?.data?.address ? established : adena.GetAccount ? await adena.GetAccount() : established;
      const next = account?.data?.address ?? "";
      if (!next) {
        report(false, "Adena did not return an address.");
        return;
      }
      setAddress(next);
      patch({ caller: next, payer: next });
      report(true, `connected ${next}`);
    } catch (err) {
      report(false, err instanceof Error ? err.message : "connect failed");
    } finally {
      setBusy(false);
    }
  }

  async function broadcast() {
    const adena = readWallet();
    if (!adena?.DoContract) {
      report(false, "Adena is not installed.");
      return;
    }
    setBusy(true);
    try {
      const msg = actionMessage(action, form);
      const signer = new AdenaSigner(adena);
      await signer.sign([msg]);
      if (action === "pay") {
        const client = new PACTClient({ rpc: form.remote, namespace: form.namespace, pkgPath: form.pkgPath });
        const paid = await client.hasReceipt(form.name, form.nonce, BigInt(form.amount), form.denom, form.receiver);
        report(true, paid ? "broadcast ok, HasReceipt true" : "broadcast ok, HasReceipt false");
      } else {
        report(true, "broadcast ok");
      }
    } catch (err) {
      report(false, err instanceof Error ? err.message : "broadcast failed");
    } finally {
      setBusy(false);
    }
  }

  const reg = state.registries[form.name];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="space-y-4">
        <div className="flex gap-2 text-sm">
          <button type="button" onClick={() => setMode("sandbox")} className={tab(mode === "sandbox")}>
            Sandbox
          </button>
          <button type="button" onClick={() => setMode("live")} className={tab(mode === "live")}>
            Live
          </button>
        </div>

        {mode === "live" ? (
          <fieldset className="space-y-3 border border-line p-4">
            <legend className="px-1 text-xs uppercase tracking-widest text-white/40">Network</legend>
            <div className="flex gap-2 text-sm">
              <button type="button" onClick={() => useNetwork("onyx")} className={tab(form.chainId === ONYX_CHAIN_ID)}>
                Onyx {ONYX_CHAIN_ID}
              </button>
              <button type="button" onClick={() => useNetwork("mainnet")} className={tab(form.chainId === MAINNET_CHAIN_ID)}>
                Mainnet {MAINNET_CHAIN_ID}
              </button>
              <button type="button" onClick={connect} disabled={busy} className="border border-emerald px-3 py-1 text-emerald">
                {address ? "Reconnect" : "Connect Adena"}
              </button>
            </div>
            <Label text="RPC">
              <input value={form.remote} onChange={(e) => patch({ remote: e.target.value })} className={field} />
            </Label>
            <Label text="Namespace">
              <input value={form.namespace} onChange={(e) => setNamespace(e.target.value)} className={field} />
            </Label>
            <Label text="Realm path">
              <input value={form.pkgPath} onChange={(e) => patch({ pkgPath: e.target.value })} className={field} />
            </Label>
            <p className="text-xs text-white/50">{address ? `caller ${address}` : "No wallet connected."}</p>
          </fieldset>
        ) : (
          <p className="text-sm text-white/60">
            Sandbox mirrors duplicate <code>PaymentKey</code> rejection and the amount, pause, spending cap,
            and allowlist checks. Coins do not move.
          </p>
        )}

        <fieldset className="space-y-3 border border-line p-4">
          <legend className="px-1 text-xs uppercase tracking-widest text-white/40">Registry</legend>
          <Label text="Name">
            <input value={form.name} onChange={(e) => patch({ name: e.target.value })} className={field} />
          </Label>
          <label className="flex items-center gap-2 text-sm text-white/80">
            <input type="checkbox" checked={form.custody} onChange={(e) => patch({ custody: e.target.checked })} />
            custody
          </label>
          <label className="flex items-center gap-2 text-sm text-white/80">
            <input type="checkbox" checked={form.paused} onChange={(e) => patch({ paused: e.target.checked })} />
            paused
          </label>
          <div className="flex flex-wrap gap-2 text-sm">
            <button type="button" onClick={onCreate} className={btn}>
              Create registry
            </button>
            <button type="button" onClick={onPause} className={btn}>
              Set paused
            </button>
          </div>
        </fieldset>

        <fieldset className="space-y-3 border border-line p-4">
          <legend className="px-1 text-xs uppercase tracking-widest text-white/40">Rules</legend>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.usePause} onChange={(e) => patch({ usePause: e.target.checked })} />
            PauseGuard
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.useAmount} onChange={(e) => patch({ useAmount: e.target.checked })} />
            AmountLimit
          </label>
          <div className="grid grid-cols-3 gap-2">
            <Label text="min"><input value={form.min} onChange={(e) => patch({ min: e.target.value })} className={field} /></Label>
            <Label text="max"><input value={form.max} onChange={(e) => patch({ max: e.target.value })} className={field} /></Label>
            <Label text="denom"><input value={form.denom} onChange={(e) => patch({ denom: e.target.value })} className={field} /></Label>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.useSpend} onChange={(e) => patch({ useSpend: e.target.checked })} />
            SpendingCap
          </label>
          <div className="grid grid-cols-3 gap-2">
            <Label text="cap"><input value={form.cap} onChange={(e) => patch({ cap: e.target.value })} className={field} /></Label>
            <Label text="bucket"><input value={form.bucket} onChange={(e) => patch({ bucket: e.target.value })} className={field} /></Label>
            <Label text="window"><input value={form.window} onChange={(e) => patch({ window: e.target.value })} className={field} /></Label>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.useAllow} onChange={(e) => patch({ useAllow: e.target.checked })} />
            Allowlist
          </label>
          <Label text="addresses">
            <input value={form.allowAddrs} onChange={(e) => patch({ allowAddrs: e.target.value })} className={field} />
          </Label>
          <button type="button" onClick={onPolicy} className={btn}>
            Save policy
          </button>
          {preview.error ? <p className="text-xs text-red-300">{preview.error}</p> : null}
          {preview.text ? <pre className="overflow-x-auto text-xs text-white/70">{preview.text}</pre> : null}
        </fieldset>

        <fieldset className="space-y-3 border border-line p-4">
          <legend className="px-1 text-xs uppercase tracking-widest text-white/40">Payment</legend>
          <Label text="payer">
            <input value={form.payer} onChange={(e) => patch({ payer: e.target.value })} className={field} />
          </Label>
          <Label text="receiver">
            <input value={form.receiver} onChange={(e) => patch({ receiver: e.target.value })} className={field} />
          </Label>
          <div className="grid grid-cols-2 gap-2">
            <Label text="nonce">
              <input value={form.nonce} onChange={(e) => patch({ nonce: e.target.value })} className={field} />
            </Label>
            <Label text="amount">
              <input value={form.amount} onChange={(e) => patch({ amount: e.target.value })} className={field} />
            </Label>
          </div>
          <Label text="attached send (exact-amount check)">
            <input value={form.sentAmount} onChange={(e) => patch({ sentAmount: e.target.value })} className={field} />
          </Label>
          <div className="flex flex-wrap gap-2 text-sm">
            <button type="button" onClick={() => patch({ nonce: newNonce() })} className={btn}>
              New nonce
            </button>
            {mode === "sandbox" ? (
              <button type="button" onClick={onPay} className="bg-emerald px-3 py-1 font-medium text-obsidian">
                Pay in sandbox
              </button>
            ) : (
              <button type="button" onClick={broadcast} disabled={busy} className="bg-emerald px-3 py-1 font-medium text-obsidian">
                {busy ? "Waiting" : `Broadcast ${action}`}
              </button>
            )}
          </div>
        </fieldset>
      </section>

      <section className="space-y-4">
        <div className={`border p-4 text-sm ${ok === false ? "border-red-400/50" : "border-line"}`}>
          <p className="text-xs uppercase tracking-widest text-white/40">Result</p>
          <p className="mt-2 font-mono text-white/90">{result}</p>
        </div>
        <div className="border border-line p-4 text-sm">
          <p className="text-xs uppercase tracking-widest text-white/40">Sandbox receipts ({reg?.receipts.length ?? 0})</p>
          <ul className="mt-2 space-y-1 font-mono text-xs text-white/70">
            {(reg?.receipts ?? []).map((rc) => (
              <li key={rc.paymentKey}>{rc.paymentKey}</li>
            ))}
            {!reg ? <li>No registry in sandbox yet.</li> : null}
          </ul>
        </div>
        {snippet.cmd ? <CodeBlock title="gnokey" code={snippet.cmd} /> : null}
        {snippet.code ? <CodeBlock title="@pactkit/sdk" code={snippet.code} /> : null}
      </section>
    </div>
  );
}

function Label({ text, children }: { text: string; children: ReactNode }) {
  return (
    <label className="block text-xs text-white/50">
      {text}
      <div className="mt-1">{children}</div>
    </label>
  );
}

const field = "w-full border border-line bg-obsidian px-2 py-1 text-sm text-white outline-none focus:border-emerald";
const btn = "border border-line px-3 py-1 text-white/80 hover:border-emerald";

function tab(active: boolean): string {
  return `border px-3 py-1 ${active ? "border-emerald text-emerald" : "border-line text-white/60"}`;
}

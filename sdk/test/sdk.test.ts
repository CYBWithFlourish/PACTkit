import assert from "node:assert/strict";
import { test } from "node:test";

import { AdenaSigner } from "../src/adena.ts";
import { gnokeyCall } from "../src/gnokey.ts";
import { parseQEval } from "../src/parse.ts";
import { buildPaymentKey, formatUgnot, newNonce } from "../src/payment.ts";
import {
  all,
  allowlist,
  amountLimit,
  any,
  canonical,
  not,
  pauseGuard,
  spendingCap,
  timeWindow,
} from "../src/policy.ts";
import { PACTClient } from "../src/rpc.ts";
import { payRegistryMsg, pruneMsg, setPolicyMsg } from "../src/tx.ts";

const ADDR = "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5";
const ADDR_B = "g1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq";

test("canonical spec matches paykit text", () => {
  const spec = all(
    pauseGuard(),
    amountLimit("ugnot", 1, 1000),
    allowlist("payer", [ADDR, ADDR_B], "buyers"),
    spendingCap("cap", "ugnot", "payer", 5000, 3600, 24),
  );
  assert.equal(
    canonical(spec),
    [
      "all",
      "  pause",
      "  amount denom=ugnot min=1 max=1000",
      `  allow name=buyers party=payer addrs=${ADDR},${ADDR_B}`,
      "  spend name=cap denom=ugnot party=payer cap=5000 bucket=3600 window=24",
      "end",
      "",
    ].join("\n"),
  );
  assert.equal(canonical(timeWindow(1000, 2000)), "window start=1000 end=2000\n");
  assert.equal(canonical(not(pauseGuard())), "not\n  pause\nend\n");
  assert.throws(() => any(), /children/);
  assert.throws(() => amountLimit("UGNOT", 1, 2), /denom/);
});

test("payment key and ugnot coin string", () => {
  const nonce = "order-0001";
  assert.equal(buildPaymentKey(nonce, 1000, "ugnot", ADDR), `${nonce}|1000|ugnot|${ADDR}`);
  assert.equal(formatUgnot(1000), "1000ugnot");
  assert.equal(formatUgnot(1000n), "1000ugnot");
  assert.throws(() => buildPaymentKey("short", 1, "ugnot", ADDR), /nonce/);
  assert.throws(() => formatUgnot(0), /positive/);
  const id = newNonce();
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.doesNotThrow(() => buildPaymentKey(id, 1, "ugnot", ADDR));
});

test("call messages and gnokey command", () => {
  const nonce = "order-0001";
  const pay = payRegistryMsg("shop", nonce, 1000, "ugnot", ADDR, { caller: ADDR_B });
  assert.equal(pay.type, "/vm.m_call");
  assert.equal(pay.value.caller, ADDR_B);
  assert.equal(pay.value.send, "1000ugnot");
  assert.equal(pay.value.pkg_path, "gno.land/r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/paykit");
  assert.equal(pay.value.func, "PayRegistry");
  assert.deepEqual(pay.value.args, ["shop", nonce, "1000", "ugnot", ADDR]);

  const policy = setPolicyMsg("shop", all(pauseGuard()), { caller: ADDR });
  assert.equal(policy.value.args[1], "all\n  pause\nend\n");
  assert.equal(policy.value.send, "");

  assert.throws(() => pruneMsg("shop", 0), /prune/);
  const cmd = gnokeyCall(pay, { chainId: "onyx-1", remote: "https://rpc.onyx.testnets.gno.land:443", keyName: "mykey" });
  assert.match(cmd, /gnokey maketx call/);
  assert.match(cmd, /-func PayRegistry/);
  assert.match(cmd, /-send 1000ugnot/);
  assert.match(cmd, /-gas-fee 1000000ugnot/);
  assert.match(cmd, /-gas-wanted 10000000/);
  assert.match(cmd, /-max-deposit 1000000ugnot/);
  assert.match(cmd, /-chainid onyx-1/);
  assert.match(cmd, /mykey$/);
});

test("qeval parser reads structs and bools", () => {
  const text = [
    `(struct{("shop" string),("${ADDR}" address),("" string),(false bool),(0 int64),(true bool),("a\\nb" string),(10 int64),(2 int64)} gno.land/r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/paykit.Registry)`,
    "(true bool)",
  ].join("\n");
  const [reg, ok] = parseQEval(text);
  assert.ok(reg && ok);
  assert.equal(ok.value, true);
  assert.ok(Array.isArray(reg.value));
  assert.equal(reg.value[0]?.value, "shop");
  assert.equal(reg.value[5]?.value, true);
  assert.equal(reg.value[6]?.value, "a\nb");
  assert.equal(parseQEval("(6633718981404 int64)")[0]?.value, 6633718981404n);
  assert.equal(parseQEval("(false bool)")[0]?.value, false);
});

test("rpc helpers decode abci_query", async () => {
  const registry = [
    `(struct{("shop" string),("${ADDR}" address),("" string),(true bool),(5 int64),(false bool),("pause\\n" string),(9 int64),(3 int64)} gno.land/r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/paykit.Registry)`,
    "(true bool)",
  ].join("\n");
  const calls: string[] = [];
  const fetchImpl: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body)) as { params: { path: string; data: string } };
    calls.push(body.params.path);
    const raw = body.params.path === "vm/qrender" ? "# PACT Kit\n" : body.params.path === "vm/qeval" && calls.length === 1 ? "(true bool)" : registry;
    return new Response(JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      result: { response: { ResponseBase: { Error: null, Data: btoa(raw), Log: "" } } },
    }));
  };
  const client = new PACTClient({ namespace: "g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l", rpc: "https://rpc.onyx.testnets.gno.land:443", fetch: fetchImpl });
  assert.equal(client.paykit, "gno.land/r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/paykit");
  const custom = new PACTClient({ rpc: "https://rpc.gno.land:443", pkgPath: "gno.land/r/g1example/pact/paykit" });
  assert.equal(custom.paykit, "gno.land/r/g1example/pact/paykit");
  assert.equal(await client.hasReceipt("shop", "order-0001", 1000, "ugnot", ADDR), true);
  const reg = await client.getRegistry("shop");
  assert.ok(reg);
  assert.equal(reg.name, "shop");
  assert.equal(reg.custody, true);
  assert.equal(reg.specText, "pause\n");
  assert.equal(reg.nextSeq, 3n);
  assert.equal(await client.render("registry/shop"), "# PACT Kit\n");
  assert.deepEqual(calls, ["vm/qeval", "vm/qeval", "vm/qrender"]);
});

test("adena signer forwards DoContract", async () => {
  let seen: unknown;
  const signer = new AdenaSigner({
    DoContract: async (req) => {
      seen = req;
      return { ok: true };
    },
  });
  const msg = payRegistryMsg("shop", "order-0001", 5, "ugnot", ADDR, { caller: ADDR });
  const out = await signer.sign([msg], { memo: "tea" });
  assert.deepEqual(out, { ok: true });
  const req = seen as { gasFee: number; memo: string; messages: unknown[] };
  assert.equal(req.gasFee, 1000000);
  assert.equal(req.memo, "tea");
  assert.equal(req.messages.length, 1);
  await assert.rejects(() => new AdenaSigner().sign([msg]), /not available/);
});

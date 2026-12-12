# @pactkit/sdk

TypeScript toolkit for [PACT Kit](../README.md) on Gno.land. No runtime dependencies. Node 22 or a TypeScript bundler.

The spec text, payment key, and coin string match `gno.land/p/<ns>/pact/policy` and `gno.land/r/<ns>/pact/paykit`.

## Install

From this repo:

```sh
cd sdk
npm install
npm test
```

The package entry is `sdk/src/index.ts`.

```ts
import { payRegistryMsg, PACTClient, ONYX_RPC } from "@pactkit/sdk";
```

## Paths

| Helper | Module |
| --- | --- |
| `policyPath(ns)` | `gno.land/p/<ns>/pact/policy` |
| `paykitPath(ns)` | `gno.land/r/<ns>/pact/paykit` |
| `demoStorePath(ns)` | `gno.land/r/<ns>/pact/demo_store` |

Default `ns` is `g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l`. `ONYX_RPC` is `https://rpc.onyx.testnets.gno.land:443`. `MAINNET_RPC` is `https://rpc.gno.land:443`.

## Policy spec

Builders emit `policy.Spec` ops: `allow`, `deny`, `amount`, `spend`, `rate`, `window`, `pause`, `all`, `any`, `not`. `canonical(spec)` is the text `SetPolicy` stores.

```ts
import { all, allowlist, amountLimit, canonical, pauseGuard, setPolicyMsg, spendingCap } from "@pactkit/sdk";

const spec = all(
  pauseGuard(),
  amountLimit("ugnot", 1, 1_000_000),
  allowlist("payer", ["g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5"]),
  spendingCap("cap", "ugnot", "payer", 5_000_000, 3600, 24),
);

const text = canonical(spec);
const msg = setPolicyMsg("shop", spec, { caller: "g1..." });
```

`text` looks like:

```
all
  pause
  amount denom=ugnot min=1 max=1000000
  allow party=payer addrs=g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5
  spend name=cap denom=ugnot party=payer cap=5000000 bucket=3600 window=24
end
```

## Pay

```ts
import { buildPaymentKey, formatUgnot, newNonce, payRegistryMsg, gnokeyCall, ONYX_RPC, ONYX_CHAIN_ID } from "@pactkit/sdk";

const nonce = newNonce();
const key = buildPaymentKey(nonce, 1000, "ugnot", receiver);
const msg = payRegistryMsg("shop", nonce, 1000, "ugnot", receiver, { caller });

formatUgnot(1000); // "1000ugnot"
msg.value.send;    // "1000ugnot"
msg.value.func;    // "PayRegistry"
msg.value.args;    // ["shop", nonce, "1000", "ugnot", receiver]

const cmd = gnokeyCall(msg, {
  chainId: ONYX_CHAIN_ID,
  remote: ONYX_RPC,
  keyName: "mykey",
});
```

`buildPaymentKey` returns `nonce|amount|denom|receiver`. Nonce must match `^[A-Za-z0-9_-]{8,64}$`. `newNonce()` is a UUIDv4, which fits that rule.

Other messages: `createRegistryMsg`, `clearPolicyMsg`, `setPausedMsg`, `payEphemeralMsg`, `withdrawMsg`, `pruneMsg`, `proposeAdminMsg`, `acceptAdminMsg`.

## Adena

`AdenaSigner` calls `DoContract` on the object you pass, or on `globalThis.adena`.

```ts
import { AdenaSigner, payRegistryMsg } from "@pactkit/sdk";

const signer = new AdenaSigner();
await signer.sign([
  payRegistryMsg("shop", nonce, 1000, "ugnot", receiver, { caller }),
], { gasFee: 1000000, gasWanted: 10000000 });
```

The request body is:

```ts
{
  messages: [{ type: "/vm.m_call", value: { caller, send, pkg_path, func, args } }],
  gasFee: 1000000,
  gasWanted: 10000000,
  memo: "",
}
```

`gasFee` is an integer count of ugnot, not the `1000000ugnot` string. The coin string is `value.send`.

## Read

```ts
import { MAINNET_RPC, ONYX_RPC, PACTClient } from "@pactkit/sdk";

const client = new PACTClient({ namespace: "g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l", rpc: ONYX_RPC });

const ok = await client.hasReceipt("shop", nonce, 1000, "ugnot", receiver);
const receipt = await client.getReceipt("shop", nonce, 1000, "ugnot", receiver);
const registry = await client.getRegistry("shop");
const page = await client.render("registry/shop");
const store = await client.render("", "demo");
```

Queries are JSON-RPC `abci_query`. `hasReceipt`, `getReceipt`, and `getRegistry` use `vm/qeval`. `render` uses `vm/qrender` with data `gno.land/r/<ns>/pact/paykit:<path>`. Swap `rpc` to `MAINNET_RPC` for `https://rpc.gno.land:443`.

`getReceipt` returns `null` when the second qeval result is false. An expired receipt is still returned; check `expiresHeight` (`0` means it does not expire).

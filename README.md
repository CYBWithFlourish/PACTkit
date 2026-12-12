# PACT Kit

Policy-Aware Commerce Toolkit for Gno.land. Three packages:

| Path | Module |
| --- | --- |
| `p/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/policy` | `gno.land/p/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/policy` |
| `r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/paykit` | `gno.land/r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/paykit` |
| `r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/demo_store` | `gno.land/r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/demo_store` |

`g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l` is the placeholder namespace. `scripts/set-ns.sh` rewrites it in `gnomod.toml` files and import paths. The checked-in value is stored in `.pact-ns`.

```
caller
  | PayRegistry(cross, name, nonce, amount, denom, receiver) + exact -send
  v
r/<ns>/pact/paykit
  | IsUserCall, OriginSend, duplicate PaymentKey, pause
  | policy.Evaluate (read only) then policy.Commit
  | banker SendCoins, or hold in custody
  | receipt + chain.Emit("PaymentProcessed", ...)
  v
r/<ns>/pact/demo_store.Claim
  | paykit.HasReceipt(...)
  | local policy rate limit, one claim per address per 86400s bucket
p/<ns>/pact/policy
  rules, combinators, Ledger, Spec.Compile
```

## Toolchain

```sh
curl -fsSL https://raw.githubusercontent.com/gnolang/gno/master/misc/install.sh | sh
export PATH="$HOME/.gno/bin:$PATH"
gno version
```

`gno test` and `gno lint` need a local checkout of `github.com/gnolang/gno` for the stdlib and `gno.land/p/...` examples. Point `GNOROOT` or `GNO_ROOT` at that checkout. `make test` uses `$HOME/gno` when that directory contains `gnovm`.

```sh
make test
make lint
make fmt
```

## Direct Gno import

```go
import "gno.land/p/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/policy"

spec := policy.AllSpec(
    policy.PauseSpec(),
    policy.AmountSpec("ugnot", 1, 1000000),
    policy.SpendSpec("cap", "ugnot", policy.PartyPayer, 5000000, 3600, 24),
)
pol, err := spec.Compile()
```

```go
import "gno.land/r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/paykit"

paykit.PayRegistry(cross(cur), "shop", "order-0001", 1000, "ugnot", receiver)
ok := paykit.HasReceipt("shop", "order-0001", 1000, "ugnot", receiver)
rc, found := paykit.GetReceipt("shop", "order-0001", 1000, "ugnot", receiver)
```

`PayRegistry` panics, and the transaction reverts, on every failure in [docs/SECURITY.md](docs/SECURITY.md). `HasReceipt` is false when the receipt is missing or expired. `GetReceipt` still returns an expired receipt with `found == true`. `rc.Live(height)` is the expiry check.

## TypeScript SDK

`sdk/` is `@pactkit/sdk`. It builds the same `policy.Spec` text, the same `PaymentKey`, Adena `/vm.m_call` messages, `gnokey` commands, and read-only `abci_query` calls. Details and install steps are in [sdk/README.md](sdk/README.md).

```sh
cd sdk && npm install && npm test
```

```ts
import {
  ONYX_RPC,
  PACTClient,
  all,
  amountLimit,
  canonical,
  formatUgnot,
  newNonce,
  pauseGuard,
  payRegistryMsg,
  setPolicyMsg,
} from "@pactkit/sdk";

const spec = canonical(all(pauseGuard(), amountLimit("ugnot", 1, 1000000)));
const nonce = newNonce();
const pay = payRegistryMsg("shop", nonce, 1000, "ugnot", receiver, { caller });
pay.value.send; // "1000ugnot", same string as formatUgnot(1000)

const client = new PACTClient({ namespace: "g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l", rpc: ONYX_RPC });
const paid = await client.hasReceipt("shop", nonce, 1000, "ugnot", receiver);
```

`setPolicyMsg("shop", spec)` sends that canonical text to `SetPolicy`. Use `MAINNET_RPC` (`https://rpc.gno.land:443`) for mainnet reads.

## Web

`web/` is a Next.js app: `/` overview, `/docs` reference, `/demo` sandbox and Adena playground. It imports `@pactkit/sdk`.

```sh
cd web && npm install && npm run dev
```

## Namespace

```sh
make ns NS=g1youraddresshere
# or
./scripts/set-ns.sh g1youraddresshere
```

Accepted namespaces: `^[a-z0-9_]{1,40}$` or `^g1[a-z0-9]{10,80}$`.

## Deploy and demo

```sh
cp .env.example .env
make deploy-testnet
make deploy-mainnet
./scripts/demo.sh
```

Deploy order is fixed: `policy`, wait until `KitVersion()` answers on `vm/qeval`, `paykit`, wait, `demo_store`, wait. See [docs/DEPLOY.md](docs/DEPLOY.md) and [docs/DEMO.md](docs/DEMO.md).

Onyx gnoweb (fill the namespace after `set-ns`):

`https://onyx.testnets.gno.land/r/<namespace>/pact/paykit`

Mainnet gnoweb:

`https://gno.land/r/<namespace>/pact/paykit`

RPC endpoints used by the scripts: Onyx `https://rpc.onyx.testnets.gno.land:443` (`onyx-1`), mainnet `https://rpc.gno.land:443` (`gnoland-1`).

## Docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/SECURITY.md](docs/SECURITY.md)
- [docs/DEPLOY.md](docs/DEPLOY.md)
- [docs/DEMO.md](docs/DEMO.md)

License: GPL-3.0-or-later (`LICENSE`).

# Deploy

Packages must be added in this order. Each one imports the previous one, and GPAS has to enable an import before the next `addpkg` can succeed.

1. `gno.land/p/<ns>/pact/policy`
2. `gno.land/r/<ns>/pact/paykit`
3. `gno.land/r/<ns>/pact/demo_store`

`<ns>` is the contents of `.pact-ns` after `scripts/set-ns.sh`.

## Networks

| Target | Chain ID | RPC | `make` target |
| --- | --- | --- | --- |
| Onyx testnet | `onyx-1` | `https://rpc.onyx.testnets.gno.land:443` | `make deploy-testnet` |
| Mainnet | `gnoland-1` | `https://rpc.gno.land:443` | `make deploy-mainnet` |

`scripts/deploy.sh testnet` and `scripts/deploy.sh mainnet` use those defaults unless `.env` sets `CHAIN_ID` and `REMOTE`.

If `https://rpc.onyx.testnets.gno.land:443` is degraded or catching up, these `onyx-1` endpoints have been verified:

- `https://gno.rpc.testnet.cumulo.me:443`
- `https://gnoland-testnet-rpc.itrocket.net:443`

Gnoweb pages, after the namespace is real:

- Onyx: `https://onyx.testnets.gno.land/r/<ns>/pact/paykit`
- Onyx store: `https://onyx.testnets.gno.land/r/<ns>/pact/demo_store`
- Mainnet: `https://gno.land/r/<ns>/pact/paykit`
- Mainnet store: `https://gno.land/r/<ns>/pact/demo_store`

## Flags

Every `gnokey maketx addpkg` passes flat fee flags. Defaults:

```
-gas-fee 100000ugnot
-gas-wanted 100000000
-max-deposit 200000ugnot
```

Measured on `onyx-1`: `policy` used about 69.5M gas, `paykit` about 46.9M gas, and `demo_store` about 19.0M gas. Both `onyx-1` and `gnoland-1` price gas at `1ugnot / 1000 gas`. `100000ugnot` is 0.1 GNOT and pays for the 100M gas limit. Three deploys stay well under 1 GNOT. `10000000` gas-wanted ran out of gas, and `1000000ugnot` per transaction overpaid by about 10x.

Override with `GAS_FEE`, `GAS_WANTED`, and `MAX_DEPOSIT`. `KEY_NAME` is required (the local `gnokey` key that owns the namespace).

```sh
cp .env.example .env
# edit KEY_NAME
./scripts/set-ns.sh g1youraddresshere
make deploy-testnet
```

Equivalent manual add for the policy package:

```sh
gnokey maketx addpkg \
  -pkgpath "gno.land/p/<ns>/pact/policy" \
  -pkgdir "p/<ns>/pact/policy" \
  -gas-fee 100000ugnot \
  -gas-wanted 100000000 \
  -max-deposit 200000ugnot \
  -chainid onyx-1 \
  -remote "https://rpc.onyx.testnets.gno.land:443" \
  <key>
```

Repeat for `r/<ns>/pact/paykit` and `r/<ns>/pact/demo_store` only after the previous package is enabled.

## GPAS wait

`scripts/deploy.sh` polls every 3 seconds, up to 60 times:

```sh
gnokey query vm/qeval \
  -data "gno.land/p/<ns>/pact/policy.KitVersion()" \
  -remote "https://rpc.onyx.testnets.gno.land:443"
```

`KitVersion()` returns the string `1` on policy, paykit, and demo_store. The next `addpkg` runs only after that query succeeds. A timeout means GPAS has not enabled the package yet (typecheck or the 10 second verify budget). There is no `init` in these packages; state setup is the explicit `demo_store.Setup` call after all three are enabled.

## After addpkg

```sh
gnokey maketx call \
  -pkgpath "gno.land/r/<ns>/pact/demo_store" \
  -func Setup \
  -args 1000000 \
  -gas-fee 100000ugnot \
  -gas-wanted 100000000 \
  -max-deposit 200000ugnot \
  -chainid onyx-1 \
  -remote "https://rpc.onyx.testnets.gno.land:443" \
  <key>
```

`1000000` is `expiryBlocks` for demo receipts. `0` means receipts do not expire.

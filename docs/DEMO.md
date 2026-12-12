# Demo

The reference store sells three items. Payment goes through paykit. The claim is a second call on demo_store.

| Item | Nonce example | Amount |
| --- | --- | --- |
| `tea` | `tea-order0001` | `1000000ugnot` |
| `bread` | `bread-order0001` | `2000000ugnot` |
| `stew` | `stew-order0001` | `5000000ugnot` |

The nonce must start with the item id and a hyphen, and the whole nonce must be 8 to 64 characters of `[A-Za-z0-9_-]`.

## Addresses

```sh
gnokey query vm/qeval \
  -data "gno.land/r/<ns>/pact/demo_store.StoreAddress()" \
  -remote "https://rpc.onyx.testnets.gno.land:443"
```

Use that string as `<store>` below. It is the only receiver the registry allowlist accepts.

`scripts/demo.sh` prints the same three calls. With `PACT_BROADCAST=1`, `KEY_NAME`, and `STORE_ADDR` set, it broadcasts them.

## 1. Setup (once)

```sh
gnokey maketx call \
  -pkgpath "gno.land/r/<ns>/pact/demo_store" \
  -func Setup \
  -args 1000000 \
  -gas-fee 1000000ugnot \
  -gas-wanted 10000000 \
  -max-deposit 1000000ugnot \
  -chainid onyx-1 \
  -remote "https://rpc.onyx.testnets.gno.land:443" \
  <key>
```

A second `Setup` panics `demo_store: already configured`.

## 2. Pay for tea

```sh
gnokey maketx call \
  -pkgpath "gno.land/r/<ns>/pact/paykit" \
  -func PayRegistry \
  -args demo_store \
  -args tea-order0001 \
  -args 1000000 \
  -args ugnot \
  -args <store> \
  -send 1000000ugnot \
  -gas-fee 1000000ugnot \
  -gas-wanted 10000000 \
  -max-deposit 1000000ugnot \
  -chainid onyx-1 \
  -remote "https://rpc.onyx.testnets.gno.land:443" \
  <key>
```

`-send` must be exactly `1000000ugnot`. The event is `PaymentProcessed`.

## 3. Claim

```sh
gnokey maketx call \
  -pkgpath "gno.land/r/<ns>/pact/demo_store" \
  -func Claim \
  -args tea \
  -args tea-order0001 \
  -gas-fee 1000000ugnot \
  -gas-wanted 10000000 \
  -max-deposit 1000000ugnot \
  -chainid onyx-1 \
  -remote "https://rpc.onyx.testnets.gno.land:443" \
  <key>
```

The event is `ItemClaimed`. The same address cannot claim a second item until the next 86400-second bucket (`demo_store: policy: rate limit exceeded`). Another address can claim `tea` only with its own receipt.

## 4. Read it back

```sh
gnokey query vm/qrender \
  -data "gno.land/r/<ns>/pact/demo_store:" \
  -remote "https://rpc.onyx.testnets.gno.land:443"

gnokey query vm/qeval \
  -data "gno.land/r/<ns>/pact/paykit.HasReceipt(\"demo_store\",\"tea-order0001\",1000000,\"ugnot\",\"<store>\")" \
  -remote "https://rpc.onyx.testnets.gno.land:443"
```

Mainnet uses `-chainid gnoland-1` and `-remote "https://rpc.gno.land:443"`. The same function names and arguments apply.

Onyx pages:

- `https://onyx.testnets.gno.land/r/<ns>/pact/paykit:registry/demo_store`
- `https://onyx.testnets.gno.land/r/<ns>/pact/demo_store:`

Mainnet pages:

- `https://gno.land/r/<ns>/pact/paykit:registry/demo_store`
- `https://gno.land/r/<ns>/pact/demo_store:`

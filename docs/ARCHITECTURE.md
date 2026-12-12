# Architecture

PACT Kit is three Gno packages. None of them defines `init`. Package state is the zero value of `avl.Tree` plus explicit `Setup` on the demo realm. That keeps GPAS (`gpao`) verification inside its 10 second budget.

## `gno.land/p/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/policy`

Pure package. No realm storage. The caller owns `*Ledger`.

```go
type Context struct {
    RegistryID string
    Payer      address
    Receiver   address
    Amount     int64
    Denom      string
    Nonce      string
    Now        time.Time
    Height     int64
    Paused     bool
}

type Policy interface {
    Name() string
    Evaluate(ctx Context, l *Ledger) error
}

type Recorder interface {
    Record(ctx Context, l *Ledger)
}

func Commit(p Policy, ctx Context, l *Ledger)
func IsCanonical(p Policy) bool
```

`Evaluate` only reads `l`. `Commit` calls `Evaluate` and, on success, `Record` when `p` implements `Recorder`. A failed `Evaluate` panics with `err.Error()` and does not record.

Built-ins, constructed only by the `New*` functions or by `Spec.Compile`:

| Constructor | Behavior |
| --- | --- |
| `NewAllowlist(name, party string, addrs []address) (Policy, error)` | Party must be listed. `party` is `payer`, `receiver`, or `either`. |
| `NewDenylist(name, party string, addrs []address) (Policy, error)` | Party must not be listed. |
| `NewAmountLimit(name, denom string, minAmt, maxAmt int64) (Policy, error)` | Inclusive per-payment bounds for one denom. |
| `NewSpendingCap(name, denom, party string, capAmt, bucketSec, window int64) (Policy, error)` | Sum of amounts over `window` fixed buckets of `bucketSec` seconds, including the current bucket. |
| `NewRateLimit(name, party string, maxN, bucketSec int64) (Policy, error)` | Transaction count in the current bucket only. |
| `NewTimeWindow(name string, start, end time.Time) (Policy, error)` | `Now` in `[start, end)`. A zero time drops that bound. |
| `NewPauseGuard() Policy` | Rejects `Context.Paused`. |
| `All(ps ...Policy) Policy` | Every child must accept. Records every recording child. |
| `Any(ps ...Policy) Policy` | First accepting child wins. Records only that child. |
| `Not(p Policy) Policy` | Accepts when `p` rejects. Does not record `p`. |

`party` for caps and rate limits is `payer`, `receiver`, or `registry`. List length is capped at `MaxListSize` (64). Each ledger key keeps at most `MaxBucketsPerKey` (32) buckets; older buckets are dropped on `Add`.

`Spec` is a data tree. `Compile` switches on `Op` and returns those concrete types. There is no function field.

```go
func Parse(src string) (Spec, error)       // JSON object or text
func ParseJSON(src string) (Spec, error)
func ParseText(src string) (Spec, error)
func (s Spec) Compile() (Policy, error)
func (s Spec) Canonical() string
func MustCompile(s Spec) Policy
```

Text form (what `Canonical` emits):

```
all
  pause
  amount denom=ugnot min=1 max=1000
  spend name=cap denom=ugnot party=payer cap=5000000 bucket=3600 window=24
end
```

JSON form:

```json
{"op":"all","children":[{"op":"pause"},{"op":"amount","denom":"ugnot","min":1,"max":1000}]}
```

Ops: `all`, `any`, `not`, `pause`, `allow`, `deny`, `amount`, `spend`, `rate`, `window`. Unknown ops fail `Compile` with `policy: unknown spec op`. Unknown JSON fields fail `ParseJSON`.

`Ledger` methods used by rules and by callers:

```go
func NewLedger() *Ledger
func (l *Ledger) Add(key string, bucket, spent, count int64) error
func (l *Ledger) Sum(key string, from, to int64) (spent, count int64, err error)
func (l *Ledger) SpentAt(key string, bucket int64) int64
func (l *Ledger) CountAt(key string, bucket int64) int64
func (l *Ledger) Buckets(key string) int
```

A nil `*Ledger` reads as zero. `Add` on nil returns `policy: nil ledger`.

## `gno.land/r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/paykit`

Realm. Storage is five unexported `avl.Tree` values: registries, receipts, receipt order, ledgers, and custody balances. Getters return struct copies. Nothing returns `*avl.Tree` or `*policy.Ledger`.

```go
func CreateRegistry(cur realm, name string, custody bool, expiryBlocks int64)
func ProposeAdmin(cur realm, name string, next address)
func AcceptAdmin(cur realm, name string)
func SetPolicy(cur realm, name, specText string)
func ClearPolicy(cur realm, name string)
func SetPaused(cur realm, name string, paused bool)

func PayRegistry(cur realm, name, nonce string, expectedAmount int64, denom string, receiver address)
func PayEphemeral(cur realm, nonce string, expectedAmount int64, denom string, receiver address)
func Withdraw(cur realm, name, denom string, amount int64, to address)
func Prune(cur realm, name string, maxN int) int

func HasReceipt(name, nonce string, amount int64, denom string, receiver address) bool
func GetReceipt(name, nonce string, amount int64, denom string, receiver address) (Receipt, bool)
func GetRegistry(name string) (Registry, bool)
func Receipts(name string, offset, limit int) []Receipt
func CustodyOf(name, denom string) int64
func Render(path string) string
```

`PayRegistry` order:

1. `cur.Previous().IsUserCall()`
2. `unsafe.OriginSend()` equals `expectedAmount` of `denom` and no other denom
3. reject a duplicate `PaymentKey`
4. reject `Registry.Paused`, then `policy.Evaluate` when a spec is stored
5. `policy.Commit`
6. `banker.NewBanker(banker.BankerTypeRealmSend, cur).SendCoins` to `receiver`, or add the amount to custody
7. store `Receipt`
8. `chain.Emit("PaymentProcessed", "registry", name, "nonce", nonce, "payer", ..., "receiver", ..., "amount", ..., "denom", denom, "custody", "true"|"false")`

`PaymentKey` is `nonce|amount|denom|receiver`. Nonce length is 8 to 64, charset `[A-Za-z0-9_-]`. Registry names match `^[a-z][a-z0-9_-]{0,31}$`.

`SetPolicy` parses and compiles before it stores `Spec.Canonical()`. The realm never calls a `Policy` value that came from the transaction arguments.

Receipts with `ExpiryBlocks == 0` do not expire. Otherwise `ExpiresHeight = payHeight + ExpiryBlocks`, and `Live` is `height <= ExpiresHeight`. `Prune` deletes at most `maxN` expired receipts (1 to 50) and scans at most 200 index rows. It does not send coins.

`PayEphemeral` does steps 1, 2, 6, and 8 with `registry` set to `ephemeral`. No receipt, no policy, no duplicate memory.

`Render` paths:

- `` (empty): registry table, `CreateRegistry` txlink, gnokey command
- `registry/<name>`: fields, canonical policy, `PayRegistry` txlink, recent receipts
- `registry/<name>/receipts?offset=&limit=`: page of receipts, limit capped at 20

## `gno.land/r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/demo_store`

Imports `policy` and `paykit`.

```go
func Setup(cur realm, expiryBlocks int64)
func Claim(cur realm, itemID, nonce string)
func Items() []Item
func FindItem(id string) (Item, bool)
func Claimed(itemID string, buyer address) bool
func GetClaim(itemID string, buyer address) (ClaimRecord, bool)
func StoreAddress() string
func Ready() bool
func Render(path string) string
```

Catalog:

| ID | Name | Price (ugnot) |
| --- | --- | --- |
| `tea` | Tavern tea | 1000000 |
| `bread` | Brown bread | 2000000 |
| `stew` | Hearth stew | 5000000 |

`Setup` calls `paykit.CreateRegistry(cross(cur), "demo_store", false, expiryBlocks)`. The paykit admin is this realm, because `Previous()` inside paykit is `demo_store`. It then `SetPolicy` with pause, amount `1000000..5000000` ugnot, allowlist of the store address as receiver, and a payer rate limit of 20 payments per 3600 seconds.

`Claim` requires a user call, a nonce prefixed with `itemID + "-"`, `paykit.HasReceipt(registry, nonce, item.Price, item.Denom, storeAddress)`, and `Receipt.Payer == caller`. It then runs `policy.All(exact amount, rate limit 1 per 86400s per payer)` on a ledger stored in this realm.

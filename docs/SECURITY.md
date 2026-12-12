# Security

Payments and admin writes panic. The transaction reverts. Strings below are the panic text.

## Paykit payment entry

`PayRegistry` and `PayEphemeral` require `cur.Previous().IsUserCall()`. `IsUser()` is not used. A `maketx run` ephemeral realm is rejected with `paykit: user call required` before `OriginSend` is read.

The coin check is exact:

- `unsafe.OriginSend().AmountOf(denom) == expectedAmount`
- every positive coin in the envelope uses that denom
- `expectedAmount > 0`

Anything else panics with `paykit: exact amount required`.

Settlement uses `banker.NewBanker(banker.BankerTypeRealmSend, cur)` and `SendCoins(cur.Address(), to, coins)`. The banker is built from the live `cur` of this realm. It is not stored.

## Duplicate payments

`PaymentKey(nonce, amount, denom, receiver)` must be unique per registry. The second `PayRegistry` with the same key panics `paykit: duplicate payment` before policy `Commit` and before `SendCoins`.

`PayEphemeral` does not store a key. A second ephemeral call is a second payment and needs its own `-send`.

`Prune` deletes expired receipt rows. A later `PayRegistry` with the same key is a new payment and must attach coins again. Prune does not refund and does not change `CustodyOf`.

## Policy execution

`SetPolicy` accepts a string. `policy.Parse` then `Spec.Compile` run before the text is stored. `Compile` only constructs `allowlist`, `denylist`, `amountLimit`, `spendingCap`, `rateLimit`, `timeWindow`, `pauseGuard`, `allPolicy`, `anyPolicy`, and `notPolicy`. `IsCanonical` is true for those values and false for any other `Policy`.

`Evaluate` does not call `Ledger.Add`. `Commit` records only after `Evaluate` returns nil. `Any` records the first accepting child. `Not` does not record its child. `All` records only when every child accepts.

If `Evaluate` fails, paykit panics with `paykit: ` plus the policy error:

| Error | When |
| --- | --- |
| `policy: paused` | `PauseGuard` and `Context.Paused` |
| `policy: allowlist miss` | selected party is not listed |
| `policy: denylist hit` | selected party is listed |
| `policy: denom mismatch` | payment denom is not the rule denom |
| `policy: amount below min` | `Amount < min` |
| `policy: amount above max` | `Amount > max` |
| `policy: amount must be positive` | spending cap saw `Amount < 1` |
| `policy: spending cap exceeded` | window sum would pass the cap |
| `policy: rate limit exceeded` | bucket count is already `max` |
| `policy: outside time window` | `Now` is outside `[start, end)` |
| `policy: int64 overflow` | a counter or sum would exceed `math.MaxInt64` |
| `policy: unknown spec op` | `Compile` saw an op that is not a built-in |

`PayRegistry` also panics `paykit: registry paused` from the registry flag before it runs the spec. Clearing the spec does not clear that flag.

Address lists are copied at construction. Cap is 64 (`policy: address list exceeds cap`). Duplicates are `policy: duplicate address`.

## Admin

`CreateRegistry` sets `Admin` to `cur.Previous().Address()`. Later admin calls compare that address to `cur.Previous().Address()`. They do not read `OriginCaller`.

`ProposeAdmin` then `AcceptAdmin` is the only admin change. `AcceptAdmin` requires the caller to be `PendingAdmin`. A wrong caller panics `paykit: admin only`.

`Withdraw` is admin-only, custody registries only (`paykit: not a custody registry`), and cannot exceed `CustodyOf` (`paykit: insufficient custody`). One registry cannot spend another registry's custody balance. The balance is subtracted and then `SendCoins` runs. A panic reverts both on chain.

## What getters return

`GetRegistry`, `GetReceipt`, `Receipts`, and `GetClaim` return values. Mutating the returned struct does not change realm state. `Render` does not return trees. User-derived cells go through `sanitize.TableCell` or `sanitize.InlineText`. Links go through `md.Link` (which calls `sanitize.URL`). Command blocks go through `md.CodeBlock`.

## Demo store

`Claim` requires `IsUserCall` (`demo_store: user call required`).

The nonce must be `itemID + "-" +` at least 8 charset characters (`demo_store: bad nonce`). `HasReceipt` must be true for the item price, denom `ugnot`, and `StoreAddress()` (`demo_store: receipt not found`). `Receipt.Payer` must be the caller (`demo_store: receipt payer mismatch`). A second claim of the same item by the same address is `demo_store: already claimed`.

The claim policy is built in this realm with `NewAmountLimit` and `NewRateLimit`, not from user input. The rate limit is 1 claim per payer per 86400-second bucket (`demo_store: policy: rate limit exceeded`). The paykit registry policy additionally rejects amounts outside `1000000..5000000` ugnot and receivers other than the store.

## Identity values that are not stored

`realm` values are frame-local. Registries, receipts, and claims store `address`. Spec text is a string. The banker value used for `SendCoins` is local to the call.

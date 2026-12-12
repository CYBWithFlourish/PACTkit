import type { Metadata } from "next";
import { CodeBlock } from "@/components/CodeBlock";

export const metadata: Metadata = { title: "Policy engine" };

export default function PolicyPage() {
  return (
    <>
      <h1>Policy engine</h1>
      <p>
        Module <code>gno.land/p/&lt;ns&gt;/pact/policy</code>. No realm storage. The caller owns{" "}
        <code>*Ledger</code>. <code>Evaluate</code> must not write it. <code>Commit</code> calls{" "}
        <code>Evaluate</code> and then <code>Record</code> when the value implements <code>Recorder</code>.
      </p>

      <h2>Context, Policy, Commit</h2>
      <CodeBlock
        title="policy.gno"
        code={`type Context struct {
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

func Commit(p Policy, ctx Context, l *Ledger)
func IsCanonical(p Policy) bool`}
      />

      <h2>Ledger</h2>
      <CodeBlock
        title="ledger.gno"
        code={`func NewLedger() *Ledger
func (l *Ledger) Add(key string, bucket, spent, count int64) error
func (l *Ledger) Sum(key string, from, to int64) (spent, count int64, err error)
func (l *Ledger) SpentAt(key string, bucket int64) int64
func (l *Ledger) CountAt(key string, bucket int64) int64`}
      />
      <p>
        A nil ledger reads as zero. <code>Add</code> on nil returns <code>policy: nil ledger</code>. Each
        key keeps at most <code>MaxBucketsPerKey</code> (32) buckets.
      </p>

      <h2>Combinators</h2>
      <CodeBlock
        title="rules.gno"
        code={`func All(ps ...Policy) Policy
func Any(ps ...Policy) Policy
func Not(p Policy) Policy`}
      />
      <ul>
        <li>
          <code>All</code> requires every child. It records every recording child only after all accept.
        </li>
        <li>
          <code>Any</code> accepts the first child that accepts, and records only that child.
        </li>
        <li>
          <code>Not</code> accepts when the inner policy rejects. It does not record the inner policy.
        </li>
      </ul>

      <h2>Built-in rules</h2>
      <CodeBlock
        title="constructors"
        code={`func NewAllowlist(name, party string, addrs []address) (Policy, error)
func NewDenylist(name, party string, addrs []address) (Policy, error)
func NewAmountLimit(name, denom string, minAmt, maxAmt int64) (Policy, error)
func NewSpendingCap(name, denom, party string, capAmt, bucketSec, window int64) (Policy, error)
func NewRateLimit(name, party string, maxN, bucketSec int64) (Policy, error)
func NewTimeWindow(name string, start, end time.Time) (Policy, error)
func NewPauseGuard() Policy`}
      />
      <table>
        <thead>
          <tr>
            <th>Rule</th>
            <th>Rejects with</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Allowlist</td>
            <td>policy: allowlist miss</td>
          </tr>
          <tr>
            <td>Denylist</td>
            <td>policy: denylist hit</td>
          </tr>
          <tr>
            <td>AmountLimit</td>
            <td>policy: amount below min / amount above max / denom mismatch</td>
          </tr>
          <tr>
            <td>SpendingCap</td>
            <td>policy: spending cap exceeded</td>
          </tr>
          <tr>
            <td>RateLimit</td>
            <td>policy: rate limit exceeded</td>
          </tr>
          <tr>
            <td>TimeWindow</td>
            <td>policy: outside time window ([start, end))</td>
          </tr>
          <tr>
            <td>PauseGuard</td>
            <td>policy: paused</td>
          </tr>
        </tbody>
      </table>
      <p>
        List party is <code>payer</code>, <code>receiver</code>, or <code>either</code>. Cap and rate party
        is <code>payer</code>, <code>receiver</code>, or <code>registry</code>. Lists are capped at 64
        addresses.
      </p>

      <h2>Spec</h2>
      <p>
        <code>Spec.Compile</code> switches on <code>Op</code> and returns only those concrete types.{" "}
        <code>Canonical</code> is the text <code>paykit.SetPolicy</code> stores.
      </p>
      <CodeBlock
        title="spec text"
        code={`all
  pause
  amount denom=ugnot min=1 max=1000000
  spend name=cap denom=ugnot party=payer cap=5000000 bucket=3600 window=24
end`}
      />
      <CodeBlock
        title="typescript"
        code={`import { all, amountLimit, canonical, pauseGuard, spendingCap } from "@pactkit/sdk";

const text = canonical(all(
  pauseGuard(),
  amountLimit("ugnot", 1, 1000000),
  spendingCap("cap", "ugnot", "payer", 5000000, 3600, 24),
));`}
      />
      <p>
        Ops: <code>all</code>, <code>any</code>, <code>not</code>, <code>pause</code>, <code>allow</code>,{" "}
        <code>deny</code>, <code>amount</code>, <code>spend</code>, <code>rate</code>, <code>window</code>.
        An unknown op fails with <code>policy: unknown spec op</code>.
      </p>
    </>
  );
}

import type { Metadata } from "next";
import { CodeBlock } from "@/components/CodeBlock";

export const metadata: Metadata = { title: "Security" };

export default function SecurityPage() {
  return (
    <>
      <h1>Security</h1>
      <p>Payment and admin failures panic. The transaction reverts.</p>

      <h2>IsUserCall and OriginSend</h2>
      <p>
        <code>PayRegistry</code> and <code>PayEphemeral</code> require <code>cur.Previous().IsUserCall()</code>.
        They do not use <code>IsUser()</code>. A <code>maketx run</code> frame is rejected with{" "}
        <code>paykit: user call required</code> before <code>OriginSend</code> is read.
      </p>
      <CodeBlock
        title="check"
        code={`sent := unsafe.OriginSend()
if sent.AmountOf(denom) != expectedAmount {
    panic("paykit: exact amount required")
}`}
      />
      <p>
        Any other positive denom in the envelope also panics <code>paykit: exact amount required</code>.
        Settlement uses <code>banker.NewBanker(banker.BankerTypeRealmSend, cur)</code> and{" "}
        <code>SendCoins(cur.Address(), to, coins)</code>. The banker is not stored.
      </p>

      <h2>Canonical Spec.Compile</h2>
      <p>
        <code>SetPolicy</code> accepts a string, not a <code>Policy</code> value. <code>Parse</code> then{" "}
        <code>Compile</code> run before the text is stored. <code>Compile</code> only constructs{" "}
        <code>allowlist</code>, <code>denylist</code>, <code>amountLimit</code>, <code>spendingCap</code>,{" "}
        <code>rateLimit</code>, <code>timeWindow</code>, <code>pauseGuard</code>, <code>allPolicy</code>,{" "}
        <code>anyPolicy</code>, and <code>notPolicy</code>. <code>IsCanonical</code> is false for any other
        implementation.
      </p>
      <p>
        <code>Evaluate</code> does not call <code>Ledger.Add</code>. A failed evaluate does not record.{" "}
        <code>All</code> records only when every child accepts.
      </p>

      <h2>Value snapshots</h2>
      <p>
        <code>GetRegistry</code>, <code>GetReceipt</code>, <code>Receipts</code>, and the demo{" "}
        <code>GetClaim</code> return values. Changing a returned struct does not change realm state.
      </p>

      <h2>Sanitized Render</h2>
      <p>
        User-derived table cells go through <code>sanitize.TableCell</code>. Headings use{" "}
        <code>sanitize.InlineText</code>. Links use <code>md.Link</code>. Command blocks use{" "}
        <code>md.CodeBlock</code>.
      </p>

      <h2>Admin and custody</h2>
      <ul>
        <li>Admin checks compare <code>cur.Previous().Address()</code> with the stored admin address.</li>
        <li>
          <code>ProposeAdmin</code> then <code>AcceptAdmin</code> is the only admin change.
        </li>
        <li>
          Custody balances are per registry and denom. One registry cannot withdraw another registry&apos;s
          coins.
        </li>
        <li>
          <code>Prune</code> deletes expired receipt rows. It does not refund. A later payment with the same
          key must attach coins again.
        </li>
      </ul>
    </>
  );
}

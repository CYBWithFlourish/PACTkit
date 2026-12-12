import type { Metadata } from "next";
import { CodeBlock } from "@/components/CodeBlock";

export const metadata: Metadata = { title: "Payment kit" };

export default function PaykitPage() {
  return (
    <>
      <h1>Payment kit</h1>
      <p>
        Module <code>gno.land/r/&lt;ns&gt;/pact/paykit</code>. Getters return struct copies. The realm does
        not return <code>*avl.Tree</code> or <code>*policy.Ledger</code>.
      </p>

      <h2>Registry admin</h2>
      <CodeBlock
        title="admin.gno"
        code={`func CreateRegistry(cur realm, name string, custody bool, expiryBlocks int64)
func ProposeAdmin(cur realm, name string, next address)
func AcceptAdmin(cur realm, name string)
func SetPaused(cur realm, name string, paused bool)
func SetPolicy(cur realm, name, specText string)
func ClearPolicy(cur realm, name string)`}
      />
      <p>
        <code>CreateRegistry</code> sets <code>Admin</code> to <code>cur.Previous().Address()</code>.{" "}
        <code>SetPolicy</code> runs <code>policy.Parse</code> and <code>Spec.Compile</code> before it stores{" "}
        <code>Canonical()</code>. Registry names match <code>^[a-z][a-z0-9_-]{"{0,31}"}$</code>.
      </p>

      <h2>PayRegistry</h2>
      <CodeBlock
        title="pay.gno"
        code={`func PayRegistry(cur realm, name, nonce string, expectedAmount int64, denom string, receiver address)`}
      />
      <p>Call it with <code>cross(cur)</code> and <code>-send</code> equal to <code>expectedAmount</code> plus <code>denom</code>.</p>
      <CodeBlock
        title="gnokey"
        code={`gnokey maketx call \\
  -pkgpath gno.land/r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/paykit \\
  -func PayRegistry \\
  -args shop \\
  -args order-0001 \\
  -args 1000 \\
  -args ugnot \\
  -args g1... \\
  -send 1000ugnot \\
  -gas-fee 1000000ugnot \\
  -gas-wanted 10000000 \\
  -max-deposit 1000000ugnot \\
  -chainid onyx-1 \\
  -remote https://rpc.onyx.testnets.gno.land:443 \\
  mykey`}
      />
      <p>
        <code>PaymentKey</code> is <code>nonce|amount|denom|receiver</code>. Nonce length is 8 to 64,
        charset <code>[A-Za-z0-9_-]</code>.
      </p>

      <h2>PayEphemeral</h2>
      <CodeBlock
        title="pay.gno"
        code={`func PayEphemeral(cur realm, nonce string, expectedAmount int64, denom string, receiver address)`}
      />
      <p>
        Same user-call and exact-send checks, then <code>SendCoins</code> and{" "}
        <code>PaymentProcessed</code> with registry <code>ephemeral</code>. No receipt and no duplicate
        memory. A second call is a new payment.
      </p>

      <h2>Withdraw and Prune</h2>
      <CodeBlock
        title="pay.gno"
        code={`func Withdraw(cur realm, name, denom string, amount int64, to address)
func Prune(cur realm, name string, maxN int) int`}
      />
      <p>
        <code>Withdraw</code> is admin-only and only for custody registries. <code>Prune</code> deletes at
        most <code>maxN</code> expired receipts (1 to 50) and does not move coins.{" "}
        <code>expiryBlocks == 0</code> means receipts do not expire.
      </p>

      <h2>Reads</h2>
      <CodeBlock
        title="pay.gno"
        code={`func HasReceipt(name, nonce string, amount int64, denom string, receiver address) bool
func GetReceipt(name, nonce string, amount int64, denom string, receiver address) (Receipt, bool)
func GetRegistry(name string) (Registry, bool)
func Render(path string) string`}
      />
      <p>
        <code>HasReceipt</code> is false when the key is missing or expired. <code>GetReceipt</code> still
        returns an expired receipt with <code>found == true</code>. <code>Receipt.Live(height)</code> is{" "}
        <code>height &lt;= ExpiresHeight</code>, or true when <code>ExpiresHeight</code> is 0.
      </p>
      <p>
        Render paths: <code>""</code>, <code>registry/&lt;name&gt;</code>,{" "}
        <code>registry/&lt;name&gt;/receipts?offset=&amp;limit=</code>.
      </p>
      <CodeBlock
        title="typescript"
        code={`import { ONYX_RPC, PACTClient } from "@pactkit/sdk";

const client = new PACTClient({ namespace: "g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l", rpc: ONYX_RPC });
const ok = await client.hasReceipt("shop", nonce, 1000, "ugnot", receiver);
const receipt = await client.getReceipt("shop", nonce, 1000, "ugnot", receiver);
const page = await client.render("registry/shop");`}
      />
    </>
  );
}

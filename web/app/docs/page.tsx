import type { Metadata } from "next";
import { CodeBlock } from "@/components/CodeBlock";

export const metadata: Metadata = { title: "Getting started" };

export default function GettingStartedPage() {
  return (
    <>
      <h1>Getting started</h1>
      <p>
        PACT Kit is two modules plus an optional demo realm. The namespace is{" "}
        <code>g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l</code>. <code>scripts/set-ns.sh</code> rewrites it.
      </p>

      <h2>Packages</h2>
      <table>
        <thead>
          <tr>
            <th>Path</th>
            <th>Module</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>p/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/policy</td>
            <td>gno.land/p/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/policy</td>
          </tr>
          <tr>
            <td>r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/paykit</td>
            <td>gno.land/r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/paykit</td>
          </tr>
          <tr>
            <td>r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/demo_store</td>
            <td>gno.land/r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/demo_store</td>
          </tr>
        </tbody>
      </table>

      <h2>Gno toolchain</h2>
      <CodeBlock
        title="shell"
        code={`curl -fsSL https://raw.githubusercontent.com/gnolang/gno/master/misc/install.sh | sh
export PATH="$HOME/.gno/bin:$PATH"
gno version
make test`}
      />
      <p>
        <code>make test</code> needs a local checkout of <code>github.com/gnolang/gno</code> in{" "}
        <code>$HOME/gno</code> or <code>GNO_ROOT</code>.
      </p>

      <h2>Direct import</h2>
      <CodeBlock
        title="caller.gno"
        code={`import "gno.land/p/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/policy"
import "gno.land/r/g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l/pact/paykit"

func Buy(cur realm, nonce string) {
    paykit.PayRegistry(cross(cur), "shop", nonce, 1000, "ugnot", receiver)
    if !paykit.HasReceipt("shop", nonce, 1000, "ugnot", receiver) {
        panic("missing receipt")
    }
}`}
      />

      <h2>@pactkit/sdk</h2>
      <CodeBlock
        title="shell"
        code={`cd sdk
npm install
npm test`}
      />
      <CodeBlock
        title="pay.ts"
        code={`import { formatUgnot, newNonce, payRegistryMsg } from "@pactkit/sdk";

const nonce = newNonce();
const msg = payRegistryMsg("shop", nonce, 1000, "ugnot", receiver, { caller });
msg.value.send === formatUgnot(1000); // "1000ugnot"`}
      />
      <p>
        The web app in <code>web/</code> imports this package. <code>npm run dev</code> serves{" "}
        <code>/</code>, <code>/docs</code>, and <code>/demo</code>.
      </p>
    </>
  );
}

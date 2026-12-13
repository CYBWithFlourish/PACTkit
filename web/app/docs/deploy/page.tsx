import type { Metadata } from "next";
import { CodeBlock } from "@/components/CodeBlock";

export const metadata: Metadata = { title: "Deployment" };

export default function DeployPage() {
  return (
    <>
      <h1>Deployment</h1>
      <p>
        Add packages in import order. GPAS has to enable each one before the next <code>addpkg</code>.
        None of the packages defines <code>init</code>, so verification stays inside the 10 second budget.
      </p>
      <ol className="list-decimal pl-5">
        <li>gno.land/p/&lt;ns&gt;/pact/policy</li>
        <li>gno.land/r/&lt;ns&gt;/pact/paykit</li>
        <li>gno.land/r/&lt;ns&gt;/pact/demo_store</li>
      </ol>

      <h2>Networks</h2>
      <table>
        <thead>
          <tr>
            <th>Network</th>
            <th>Chain ID</th>
            <th>RPC</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Onyx testnet</td>
            <td>onyx-1</td>
            <td>https://rpc.onyx.testnets.gno.land:443</td>
          </tr>
          <tr>
            <td>Mainnet</td>
            <td>gnoland-1</td>
            <td>https://rpc.gno.land:443</td>
          </tr>
        </tbody>
      </table>
      <p>
        Gnoweb: <code>https://onyx.testnets.gno.land/r/&lt;ns&gt;/pact/paykit</code> and{" "}
        <code>https://gno.land/r/&lt;ns&gt;/pact/paykit</code>. If{" "}
        <code>https://rpc.onyx.testnets.gno.land:443</code> is degraded or catching up, these{" "}
        <code>onyx-1</code> endpoints have been verified:{" "}
        <code>https://gno.rpc.testnet.cumulo.me:443</code> and{" "}
        <code>https://gnoland-testnet-rpc.itrocket.net:443</code>.
      </p>

      <h2>Commands</h2>
      <CodeBlock
        title="shell"
        code={`cp .env.example .env
./scripts/set-ns.sh g1youraddresshere
make deploy-testnet
make deploy-mainnet`}
      />
      <p>
        Every <code>addpkg</code> passes <code>-gas-fee</code>, <code>-gas-wanted</code>, and{" "}
        <code>-max-deposit</code>. Defaults are <code>100000ugnot</code> (0.1 GNOT), <code>100000000</code>{" "}
        (100M gas), and <code>200000ugnot</code> (0.2 GNOT). Both <code>onyx-1</code> and <code>gnoland-1</code>{" "}
        price gas at <code>1ugnot / 1000 gas</code>. On Onyx, <code>policy</code> used about 69.5M gas,{" "}
        <code>paykit</code> about 46.9M, and <code>demo_store</code> about 19.0M.
      </p>
      <CodeBlock
        title="addpkg"
        code={`gnokey maketx addpkg \\
  -pkgpath "gno.land/p/<ns>/pact/policy" \\
  -pkgdir "p/<ns>/pact/policy" \\
  -gas-fee 100000ugnot \\
  -gas-wanted 100000000 \\
  -max-deposit 200000ugnot \\
  -chainid onyx-1 \\
  -remote "https://rpc.onyx.testnets.gno.land:443" \\
  <key>`}
      />

      <h2>GPAS wait</h2>
      <p>
        <code>scripts/deploy.sh</code> polls <code>vm/qeval</code> until <code>KitVersion()</code> returns{" "}
        <code>1</code>.
      </p>
      <CodeBlock
        title="qeval"
        code={`gnokey query vm/qeval \\
  -data "gno.land/p/<ns>/pact/policy.KitVersion()" \\
  -remote "https://rpc.onyx.testnets.gno.land:443"`}
      />
      <p>
        After all three packages are enabled, call <code>demo_store.Setup</code> once. Mainnet uses{" "}
        <code>-chainid gnoland-1</code> and <code>-remote https://rpc.gno.land:443</code>.
      </p>
    </>
  );
}

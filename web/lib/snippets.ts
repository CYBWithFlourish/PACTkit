import {
  all,
  allowlist,
  amountLimit,
  canonical,
  createRegistryMsg,
  gnokeyCall,
  pauseGuard,
  payRegistryMsg,
  setPausedMsg,
  setPolicyMsg,
  spendingCap,
  type GnokeyOpts,
  type PolicySpec,
} from "@pactkit/sdk";

export interface DemoForm {
  namespace: string;
  pkgPath: string;
  chainId: string;
  remote: string;
  caller: string;
  name: string;
  custody: boolean;
  paused: boolean;
  usePause: boolean;
  useAmount: boolean;
  min: string;
  max: string;
  denom: string;
  useSpend: boolean;
  cap: string;
  bucket: string;
  window: string;
  useAllow: boolean;
  allowParty: "payer" | "receiver" | "either";
  allowAddrs: string;
  payer: string;
  receiver: string;
  nonce: string;
  amount: string;
  sentAmount: string;
}

export type DemoAction = "create" | "policy" | "pause" | "pay";

export function splitAddrs(raw: string): string[] {
  return raw
    .split(/[,\s]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function formSpec(form: DemoForm): PolicySpec | null {
  const rules: PolicySpec[] = [];
  if (form.usePause) {
    rules.push(pauseGuard());
  }
  if (form.useAmount) {
    rules.push(amountLimit(form.denom, BigInt(form.min), BigInt(form.max)));
  }
  if (form.useAllow) {
    rules.push(allowlist(form.allowParty, splitAddrs(form.allowAddrs)));
  }
  if (form.useSpend) {
    rules.push(spendingCap("cap", form.denom, "payer", BigInt(form.cap), BigInt(form.bucket), BigInt(form.window)));
  }
  if (rules.length === 0) {
    return null;
  }
  return all(...rules);
}

function opts(form: DemoForm) {
  return { caller: form.caller, namespace: form.namespace, pkgPath: form.pkgPath };
}

function gnokeyOpts(form: DemoForm): GnokeyOpts {
  return {
    chainId: form.chainId,
    remote: form.remote,
    keyName: "<key>",
  };
}

export function actionMessage(action: DemoAction, form: DemoForm) {
  if (action === "create") {
    return createRegistryMsg(form.name, form.custody, 100000, opts(form));
  }
  if (action === "policy") {
    const spec = formSpec(form);
    if (!spec) {
      throw new Error("paykit: bad spec");
    }
    return setPolicyMsg(form.name, spec, opts(form));
  }
  if (action === "pause") {
    return setPausedMsg(form.name, form.paused, opts(form));
  }
  return payRegistryMsg(form.name, form.nonce, BigInt(form.amount), form.denom, form.receiver, opts(form));
}

export function commandFor(action: DemoAction, form: DemoForm): string {
  return gnokeyCall(actionMessage(action, form), gnokeyOpts(form));
}

export function sdkSnippet(action: DemoAction, form: DemoForm): string {
  if (action === "create") {
    return `import { createRegistryMsg } from "@pactkit/sdk";

createRegistryMsg(${JSON.stringify(form.name)}, ${form.custody}, 100000, {
  caller,
  pkgPath: ${JSON.stringify(form.pkgPath)},
});`;
  }
  if (action === "pause") {
    return `import { setPausedMsg } from "@pactkit/sdk";

setPausedMsg(${JSON.stringify(form.name)}, ${form.paused}, {
  caller,
  pkgPath: ${JSON.stringify(form.pkgPath)},
});`;
  }
  if (action === "policy") {
    const lines = [`import { all, setPolicyMsg${form.usePause ? ", pauseGuard" : ""}${form.useAmount ? ", amountLimit" : ""}${form.useAllow ? ", allowlist" : ""}${form.useSpend ? ", spendingCap" : ""} } from "@pactkit/sdk";`, "", "const spec = all("];
    if (form.usePause) {
      lines.push("  pauseGuard(),");
    }
    if (form.useAmount) {
      lines.push(`  amountLimit(${JSON.stringify(form.denom)}, ${form.min}, ${form.max}),`);
    }
    if (form.useAllow) {
      lines.push(`  allowlist(${JSON.stringify(form.allowParty)}, ${JSON.stringify(splitAddrs(form.allowAddrs))}),`);
    }
    if (form.useSpend) {
      lines.push(`  spendingCap("cap", ${JSON.stringify(form.denom)}, "payer", ${form.cap}, ${form.bucket}, ${form.window}),`);
    }
    lines.push(");", "", `setPolicyMsg(${JSON.stringify(form.name)}, spec, { caller, pkgPath: ${JSON.stringify(form.pkgPath)} });`);
    return lines.join("\n");
  }
  return `import { formatUgnot, payRegistryMsg } from "@pactkit/sdk";

payRegistryMsg(${JSON.stringify(form.name)}, ${JSON.stringify(form.nonce)}, ${form.amount}, ${JSON.stringify(form.denom)}, ${JSON.stringify(form.receiver)}, {
  caller,
  pkgPath: ${JSON.stringify(form.pkgPath)},
});
// send: formatUgnot(${form.amount}) === "${form.amount}${form.denom}" when denom is ugnot`;
}

export function specText(form: DemoForm): string {
  const spec = formSpec(form);
  return spec ? canonical(spec) : "";
}

import type { CallMsg } from "./tx.ts";

export interface AdenaContractRequest {
  messages: CallMsg[];
  gasFee: number;
  gasWanted: number;
  memo: string;
}

export interface AdenaProvider {
  DoContract(request: AdenaContractRequest): Promise<unknown>;
}

export interface AdenaSignOpts {
  gasFee?: number;
  gasWanted?: number;
  memo?: string;
}

interface AdenaGlobal {
  adena?: AdenaProvider;
}

function globalAdena(): AdenaProvider | undefined {
  if (typeof globalThis === "undefined") {
    return undefined;
  }
  return (globalThis as AdenaGlobal).adena;
}

/** Thin wrapper around `window.adena.DoContract`. */
export class AdenaSigner {
  private readonly provider: AdenaProvider | undefined;

  constructor(provider?: AdenaProvider) {
    this.provider = provider;
  }

  private resolve(): AdenaProvider {
    const provider = this.provider ?? globalAdena();
    if (!provider) {
      throw new Error("adena provider is not available");
    }
    return provider;
  }

  request(messages: readonly CallMsg[], opts: AdenaSignOpts = {}): AdenaContractRequest {
    return {
      messages: [...messages],
      gasFee: opts.gasFee ?? 1000000,
      gasWanted: opts.gasWanted ?? 10000000,
      memo: opts.memo ?? "",
    };
  }

  async sign(messages: readonly CallMsg[], opts?: AdenaSignOpts): Promise<unknown> {
    return this.resolve().DoContract(this.request(messages, opts));
  }
}

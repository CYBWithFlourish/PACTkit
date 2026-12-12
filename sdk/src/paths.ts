export const DEFAULT_NAMESPACE = "g1j0gmyw5lfum8766mugujdkkl49ctl8wlghsp3l";

export const ONYX_RPC = "https://rpc.onyx.testnets.gno.land:443";
export const MAINNET_RPC = "https://rpc.gno.land:443";

export const ONYX_CHAIN_ID = "onyx-1";
export const MAINNET_CHAIN_ID = "gnoland-1";

export function policyPath(namespace = DEFAULT_NAMESPACE): string {
  return `gno.land/p/${namespace}/pact/policy`;
}

export function paykitPath(namespace = DEFAULT_NAMESPACE): string {
  return `gno.land/r/${namespace}/pact/paykit`;
}

export function demoStorePath(namespace = DEFAULT_NAMESPACE): string {
  return `gno.land/r/${namespace}/pact/demo_store`;
}

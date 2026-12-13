import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@pactkit/sdk"],
  // The SDK lives next to this app. Turbopack only resolves files inside its
  // root, so the root has to be the repository, not web/.
  turbopack: {
    root: path.join(__dirname, ".."),
  },
};

export default nextConfig;

import { withSerwist } from "@serwist/turbopack";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Stop `next dev` from writing its own blocks into AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default withSerwist(nextConfig);

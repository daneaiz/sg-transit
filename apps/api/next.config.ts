import type { NextConfig } from "next";
import { withWorkflow } from "workflow/next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@transport/shared"],
};

// For workflows/, which keep going between requests.
export default withWorkflow(nextConfig);

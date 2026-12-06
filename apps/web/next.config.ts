import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname, "../../"),
  transpilePackages: ["@repo/validation", "@repo/domain", "@repo/db", "@repo/api"],
  serverExternalPackages: ["pg"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;

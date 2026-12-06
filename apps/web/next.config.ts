import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname, "../../"),
  transpilePackages: ["@repo/validation", "@repo/domain"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;

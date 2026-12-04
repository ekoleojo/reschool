import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.NEXT_STANDALONE === "true" ? { output: "standalone" } : {}),
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;

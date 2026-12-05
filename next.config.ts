import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.STANDALONE_BUILD === "true"
    ? { output: "standalone" as const }
    : {}),
  serverExternalPackages: ["pg", "@prisma/adapter-pg", "@prisma/client"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

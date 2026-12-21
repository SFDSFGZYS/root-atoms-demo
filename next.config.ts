import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // MVP 不使用 Cache Components，避免动态 API 和 Cookie 被错误静态化。
  cacheComponents: false,
  partialPrefetching: false,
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

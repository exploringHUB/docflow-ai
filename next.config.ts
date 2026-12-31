import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keeps Next's floating dev badge out of screen recordings. Errors still show.
  devIndicators: false,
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

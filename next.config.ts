import type { NextConfig } from "next";

// Serve precompressed synthetic CSVs through their original download URLs.
// Annual archives are actual .gz downloads and must remain untouched.
const csvPaths = [
  "/experience/:month(202[34]-[0-9]{2}).csv",
  "/experience/history/:bucket([0-9]{1,3}).csv",
];
const nextConfig: NextConfig = {
  async headers() {
    return csvPaths.map(source => ({
      source,
      headers: [
        ...(source === csvPaths[0] ? [
          { key: "Content-Disposition", value: 'attachment; filename=":month.csv"' },
        ] : []),
        { key: "Content-Encoding", value: "gzip" },
        { key: "Content-Type", value: "text/csv; charset=utf-8" },
      ],
    }));
  },
  async rewrites() {
    return [
      { source: csvPaths[0], destination: "/experience/:month.csv.gz" },
      { source: csvPaths[1], destination: "/experience/history/:bucket.csv.gz" },
    ];
  },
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

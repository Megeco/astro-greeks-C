import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  outputFileTracingIncludes: {'/api/*': ['./data/macro-history.json','./data/astro-signatures.json','./data/nifty-sync.json','./data/india-vix.json','./data/forecast-ledger.json']},
  serverExternalPackages: ["@swisseph/node", "@swisseph/core"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};
export default config;

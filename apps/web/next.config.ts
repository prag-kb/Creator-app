import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide Next.js's "N" development badge. Compile / runtime errors still pop up in development.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  // The browser calls /api/* on the web origin (first-party cookie); Next forwards it to the Express API.
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${process.env.API_URL ?? "http://localhost:4000"}/api/:path*`,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      // Figma SVG exports (in /public) import as React components through SVGR.
      "*.svg": {
        loaders: [
          {
            loader: "@svgr/webpack",
            options: {
              // Single-colour Figma fills follow the text colour; multi-colour icons (Google G) are untouched.
              replaceAttrValues: { "#353241": "currentColor", "#5F5F69": "currentColor", black: "currentColor" },
              svgProps: { "aria-hidden": "true", focusable: "false" },
              svgoConfig: {
                plugins: [
                  { name: "preset-default", params: { overrides: { removeViewBox: false } } },
                  // Figma's clipPath ids (clip0_1_1545…) get a per-file prefix so two icons can't clash.
                  "prefixIds",
                ],
              },
            },
          },
        ],
        as: "*.js",
      },
    },
  },
};

export default nextConfig;

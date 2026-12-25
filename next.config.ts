import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the Node-only PDF parser and its native DOMMatrix/canvas polyfills
  // outside the Next.js server bundler. Browser PDF viewing is unaffected.
  serverExternalPackages: ["pdfjs-dist", "@napi-rs/canvas"],
  outputFileTracingIncludes: {
    "/api/projects/*/attack-matrix": ["./data/attack/enterprise-*.json.gz", "./data/attack/enterprise-*.json.sha256"],
    "/api/projects/*/attack-export": ["./data/attack/enterprise-*.json.gz", "./data/attack/enterprise-*.json.sha256"],
    "/projects/*/attack-export": ["./data/attack/enterprise-*.json.gz", "./data/attack/enterprise-*.json.sha256"],
    "/projects/*/*/*": ["./data/attack/defensive-20.1.json.gz", "./data/attack/enterprise-*.json.gz", "./data/attack/enterprise-*.json.sha256"],
    "/projects/*": ["./data/attack/enterprise-*.json.gz", "./data/attack/enterprise-*.json.sha256"],
    "/api/projects/*/attack-techniques/*": ["./data/attack/enterprise-*.json.gz", "./data/attack/enterprise-*.json.sha256"],
    "/api/projects/*/attack-catalog": ["./data/attack/enterprise-*.json.gz", "./data/attack/enterprise-*.json.sha256"],
    "/projects/*/sources/*": ["./data/attack/enterprise-*.json.gz", "./data/attack/enterprise-*.json.sha256"],
    "/projects/*/fusion": ["./data/attack/enterprise-*.json.gz", "./data/attack/enterprise-*.json.sha256"],
    // Include bundled report fonts and the local CİTEM cover logo in serverless exports.
    "/api/projects/*/reports/*/export/*": [
      "./src/lib/reports/assets/*.ttf",
      "./src/lib/reports/assets/citem-cover-logo.png",
    ],
    // Use a wildcard for the dynamic [id] segment. Picomatch treats bare
    // brackets as a character class, so an unescaped literal "[id]" fails
    // to match the route key and Next.js silently omits traced native files.
    "/api/projects/*/ai/processing": [
      "./node_modules/pdfjs-dist/legacy/build/**/*",
      "./node_modules/pdfjs-dist/standard_fonts/**/*",
      "./node_modules/pdfjs-dist/cmaps/**/*",
      "./node_modules/pdfjs-dist/wasm/**/*",
      "./node_modules/@napi-rs/canvas/**/*",
      "./node_modules/@napi-rs/canvas-linux-x64-gnu/**/*",
      "./node_modules/@napi-rs/canvas-linux-arm64-gnu/**/*",
      "./node_modules/@napi-rs/canvas-linux-x64-musl/**/*",
      "./node_modules/@napi-rs/canvas-linux-arm64-musl/**/*",
    ],
  },
};

export default nextConfig;

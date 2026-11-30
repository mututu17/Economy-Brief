import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["rss-parser", "nodemailer"],
  turbopack: { root: process.cwd() },
};

export default nextConfig;

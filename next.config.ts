import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// Gives `next dev` access to Cloudflare bindings and context.
if (process.env.NODE_ENV === "development") initOpenNextCloudflareForDev();

const config: NextConfig = { reactStrictMode: true };
export default config;

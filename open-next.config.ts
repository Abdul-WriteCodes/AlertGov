import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// OpenNext calls this to build the Next.js app, so `npm run build` can run the full Cloudflare build.
export default {
  ...defineCloudflareConfig({}),
  buildCommand: "npm run build:next",
};

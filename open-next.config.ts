import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

/**
 * OpenNext configuration for deploying this Next.js app to Cloudflare Workers.
 *
 * The site is almost entirely prerendered (~1,789 pages), so the prerendered
 * output is served straight from Workers static assets. That needs no KV, R2
 * or D1 bindings, which keeps the deployment to a single Worker.
 *
 * Trade-off: on-demand ISR revalidation is not persisted between requests —
 * pages stay as built until the next deploy. To enable real revalidation
 * later, swap this for the R2 or KV incremental cache and add the binding:
 * https://opennext.js.org/cloudflare/caching
 */
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});

# Cloudflare Pages deployment

The production origin is https://pdf.stackdux.com. Static output follows the [Next.js static export guide](https://nextjs.org/docs/app/guides/static-exports). No Pages Function, runtime API, server database, account service or secret is required.

1. Use a Pages project named duxpdf. Connect the source repository after it is published. Choose the static build with the repository root, Node 22.14 or a newer compatible release, build command `npm run build`, and output directory `out`. Use npm ci for reproducibility. Alternatively direct-upload the complete built tree including underscore-prefixed files with `npx wrangler pages deploy out --project-name duxpdf` from an authorized Cloudflare session.
2. Check that the [Pages asset limits](https://developers.cloudflare.com/pages/platform/limits/) pass. The post-build task rejects more than 20,000 files or an individual file larger than 25 MiB. PDF.js, qpdf and Tesseract assets are served independently, including the compressed language packs. Serve trained data as raw gzip files without adding a misleading Content-Encoding.
3. In Pages, add **pdf.stackdux.com** through Custom domains. Confirm the managed DNS record or create the CNAME from pdf to the project's pages.dev hostname at the DNS provider. Wait for certificate activation. See [Cloudflare custom domain instructions](https://developers.cloudflare.com/pages/configuration/custom-domains/).
4. Verify HTTPS, both language roots, 404 behavior and direct refreshes of tool routes. Check `/runtime/qpdf.wasm` has application/wasm, `/runtime/pdf.worker.min.mjs` a JavaScript MIME type, and `/sw.js` no-cache. Confirm security headers from public/_headers. Modules use single-threaded WASM and require no shared-memory isolation.
5. Test a local synthetic file including OCR in both languages, protection and a downloaded PDF. Check network activity, offline repeat visits and update notices. Avoid HTML injection, external analytics, automatic script rewriting and third-party CDN optimizers.
6. To roll back, restore the last validated Pages deployment. Refresh the application after saving work and clear cached resources if needed.

CI validates the static tree and uploads it as a workflow artifact. Publication and DNS changes are separate, authorized release actions.

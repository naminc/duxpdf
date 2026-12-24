# Deploy DuxPDF on Vercel

DuxPDF uses the [Next.js static export](https://nextjs.org/docs/app/guides/static-exports). The browser processes documents locally. The app needs no server functions, database, secrets or environment variables.

## Project settings

1. Import [naminc/duxpdf](https://github.com/naminc/duxpdf) into Vercel, or open the existing project connected to that repository.
2. Use the repository root, production branch `main` and Node.js 22.x.
3. Keep the settings in [vercel.json](../vercel.json). The **Other** preset (`framework: null`) serves the completed static export. Vercel runs `npm ci` and `npm run build`, then publishes `out/`. See the [Vercel configuration reference](https://vercel.com/docs/project-configuration/vercel-json).
4. Check the preview before promoting it. For production, add `pdf.stackdux.com` under **Settings → Domains** and use the DNS record shown by Vercel. Verify HTTPS once [domain setup](https://vercel.com/docs/domains/working-with-domains/add-a-domain) is complete.

Use the full build command. It prepares the PDF and OCR engines before Next.js builds and generates `out/sw.js` afterwards. Keep the exported route files intact so that client navigation can load the correct page data.

## Verify a deployment

- Open `/` and `/vi/`, follow a tool link, then refresh that tool directly. A missing page should return HTTP 404.
- Inspect the document security headers and cache rules against [vercel.json](../vercel.json). Check that `/sw.js` has `Cache-Control: no-cache`, `/runtime/qpdf.wasm` has `Content-Type: application/wasm` and `/runtime/pdf.worker.min.mjs` has a JavaScript MIME type.
- Run OCR in English and Vietnamese on a sample PDF. Test password protection and reopen a downloaded result. Check that no document contents leave the browser.
- Reload a previously visited page offline after the service worker has activated.

For a local check, run `npm run build` and `npm start`, then open [localhost:3196](http://127.0.0.1:3196/). GitHub Actions validates the static output separately from Vercel deployments.

If a production release fails, restore the last working deployment in Vercel. Save any open work before refreshing the app.

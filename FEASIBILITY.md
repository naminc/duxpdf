# Implementation plan and engine selection

Start with the static bilingual shell, registry, document loader and virtual reader. Exercise rendering before enabling page operations. Verify exported page geometry, text and raster output before layering editing, optimization and advanced processors. Gate public links on browser tests. Finish with security, offline, performance and deployment checks.

The target folder was empty. Local StackDux uses a Lucide mark, Geist and a product-specific accent. DuxShot and DuxImage provide light/dark variables, static language routes and a precedent for local workers. DuxBooth's paper palette belongs to its camera experience. Use the supplied red concept, StackDux project links, DuxImage's MIT button and static preview conventions.

|Capability|Local choice and license|Constraints and release gate|
|---|---|---|
|Reader, text, thumbnails, raster export|PDF.js Apache-2.0, worker with legacy compatibility build|Modern canvas and module workers. Check text selection and rendering. PDFium WASM adds a second native decoder and third-party notices without replacing the selection layer. Defer.|
|Page composition, transforms and forms|pdf-lib MIT in worker|Inspect fields before copying. Rewriting can break signatures, links and document-level navigation.|
|Compression, passwords, repair|qpdf Apache-2.0 via ISC WASM wrapper|Test local encrypt/decrypt and reject bad password. Best effort repair only. Raster compression needs a separate explicit mode.|
|Editor and signatures|Canvas overlays and pdf-lib|Visual only. No native text replacement or certificate signing.|
|Unicode and Markdown|OFL fonts, fontkit MIT, escaped Markdown and browser printing|No remote images or active HTML. Check Vietnamese.|
|OCR|Tesseract.js Apache-2.0 and local eng/vie trained data|Check real recognition. Hold invisible text layer until position and extraction verified.|
|Permanent raster removal|Fresh canvas pixels and new document|Require independent text, image, object and metadata inspection.|
|Workflows, comparison and storage|Zod MIT, Dexie Apache-2.0, local pixels and text|Use allowlisted steps and opt-in persistence.|
|Office conversions|No selected engine|OOXML readers do not reproduce Office layout. Native office suites require a service or substantial WASM and licensing work. Hide all six directions.|
|Archive|JSZip under MIT|Memory-bound. Queue renders and check allocation.|

Target recent Chromium, Firefox and WebKit. Require File, Blob, Web Workers, typed arrays and Canvas. WASM is needed only for selected engines. Use ordinary DOM canvas when offscreen rendering is unavailable. No cross-origin isolation for single-threaded modules. Check the final static assets against the [Pages limits](https://developers.cloudflare.com/pages/platform/limits/) and the [Next static export guide](https://nextjs.org/docs/app/guides/static-exports).

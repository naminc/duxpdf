# Browser compatibility and QA scope

DuxPDF targets modern browsers with JavaScript, object URLs, Canvas 2D, dynamic imports, workers, ResizeObserver, IntersectionObserver and secure-context Web APIs. Test over HTTPS or loopback. Storage and offline operations can be restricted in private browsing. The website does not run directly from a file URL.

|Environment|Coverage|
|---|---|
|Playwright Chromium 161 on Windows|Desktop suite, narrow 390 px viewport, offline simulation, additional accessibility and independent output inspection|
|Playwright Firefox 162 on Windows|Desktop suite and narrow viewport. No offline simulation|
|Playwright WebKit 27.2 on Windows|Desktop suite and narrow viewport. No offline simulation|
|Installed Chrome, Edge, Safari and Firefox release channels|Expected to work on recent versions. Not separately certified|
|Physical iOS and Android devices|Untested. Touch, print, large-file memory and installation behavior need device QA|

## What the checks cover

- Browser scenarios use original generated PDFs with text, mixed page sizes, vector content and AcroForms. More fixtures are generated during testing, including images, OCR input, protected PDFs, invalid headers and broken cross-reference offsets. The network check records outgoing page requests and rejects unexpected origins, methods and fixture names. It does not establish security against a compromised browser.
- Chromium offline testing first installs the worker, visits Reader and Rotate online, opens a file and processes it. It then disables networking and repeats these actions. This does not establish universal offline operation. Unvisited tools, OCR models, fonts, native resources and route HTML can require an online visit. Application updates and clearing site data invalidate caches.
- Printing to PDF depends on the system print dialog. JPEG, WebP, AVIF and HEIC depend on browser codecs. Clipboard APIs may require a secure context and user interaction. If IndexedDB is blocked or full, keep a downloaded copy. Fullscreen behavior varies on mobile.
- During a local Chromium static preview run, a synthetic 150-page, 38,273-byte PDF reached its first reader canvas in 986 ms after file selection. Seven canvases had been created at that point. This one measurement includes browser automation overhead and does not predict performance on scans or other devices.
- Automated accessibility scans covered the mobile English landing page and the desktop redaction editor with one selected region. Manual screen-reader testing and broader audits are still needed. The document canvas does not establish accessible PDF output.
- Independent QA uses pypdf and PyMuPDF on synthetic files. Third-party certificate-signed documents, complex portfolios, XFA, large production scans, manually corrupted object streams and rare font or transparency features are not in the automated fixture set.

Use `npm run test:e2e` after the build and consult the scripts listed in README for repeatable checks.

# Third-party licenses

`node scripts/assets.mjs` collects installed production dependency versions and available license files into `public/notices.txt`. This generated file is linked by the site footer. Rebuild it after changing dependencies. The lockfile pins the reviewed packages. The notice generator includes dependencies which may be tree-shaken out of the browser application.

|Component|License and distribution|
|---|---|
|Next.js, React, Zustand, dnd-kit, Zod, react-markdown, remark-gfm, rehype-highlight, Tailwind CSS|MIT. See installed package notices.|
|Lucide React|ISC with the inherited Feather MIT notice.|
|DuxImage shadcn-style button, class helper and static preview server|MIT, copyright 2026 Ngo Dinh Nam. See [the included license](../public/duximage-license.txt).|
|Geist variable, Noto Sans and Noto Serif|SIL Open Font License 1.1. Noto TTFs from [noto-fonts](https://github.com/notofonts/noto-fonts), [license](../public/fonts/OFL.txt). Geist is packaged by Fontsource.|
|pdf-lib and @pdf-lib/fontkit|MIT. PDF generation, embedding and forms.|
|Mozilla PDF.js|Apache-2.0. The distributed cmaps, iccs, standard font and WASM directories include their own component notices under /runtime/. The text selection styling adapts PDF.js viewer CSS.|
|qpdf and browser wrapper|[qpdf Apache-2.0](../public/licenses/qpdf.txt), [wrapper ISC](../public/licenses/qpdf-wrapper.txt). Review the [upstream build](https://github.com/neslinesli93/qpdf-wasm/blob/master/Dockerfile) at upgrades. Includes [zlib](../public/licenses/zlib.txt), [JPEG component licenses](../public/licenses/jpeg-turbo.txt) and [IJG notice](../public/licenses/jpeg-ijg.txt). This software is based in part on the work of the Independent JPEG Group.|
|Tesseract.js and tesseract.js-core|Apache-2.0. The eng and vie npm data wrappers are MIT. The [trained data license](../public/licenses/tessdata.txt) is included.|
|Dexie|Apache-2.0. Local projects only.|
|JSZip|The MIT option of the MIT or GPL dual license is used.|
|diff|BSD-3-Clause.|
|Playwright, Vitest, esbuild, Sharp|Development, build and QA tooling. Optional independent QA uses separately installed pypdf and PyMuPDF. No Python PDF engine is distributed in the website.|

The browser bundles do not contain a server Office suite, paid conversion SDK, hosted analytics, OCR API or certificate service. Upstream binary provenance and transitive license compliance should be reviewed again before a public release.

# Known limitations and roadmap

## Document fidelity

- Page composition copies selected pages and preserves vectors where supported. Outlines, destinations, tags, embedded documents, interactive annotations and accessibility structures may not carry across. Standard forms are blocked in copy operations when detected. Fill and flatten a copy first. Resize embeds centered page content and can omit annotation appearances.
- Rotating changes the PDF page rotation. Crop changes only the visible crop box, using percentage margins shared by the chosen range. No automatic whitespace detection. Keep a copy of the uncropped file.
- Reader selection and search depend on usable text maps. Search highlights matching text runs, not guaranteed cross-run matches. Complex layout, vertical text, columns and scans may require manual correction. The print control opens the browser's PDF viewer. Rendering can vary with font availability, unusual color spaces, oversized embedded images or browser canvas limits.
- Text-to-PDF embeds Noto Sans or Noto Serif. It supports Vietnamese, Latin text, pagination, alignment, headers and footers. No font uploads or universal glyph coverage. Markdown uses the browser print dialog. Select Save as PDF, inspect page breaks and turn off browser print headers if necessary. Local image references live only in the current draft.
- Image export uses formats actually encodable by the browser. AVIF and HEIC input depend on native decoding. Alpha is retained in Image to PDF at 100% quality. Compressed JPEG output has no alpha.
- The editor adds flattened visual layers. It does not replace original text, create threaded comments or preserve editable annotation objects in the exported PDF. Use strokes or imported images for signatures. A visual signature is not cryptographic signing, identity validation or PAdES. Existing signatures may be invalidated.
- Fill PDF handles supported text fields, single-select dropdowns, checkboxes and radio groups. XFA, password fields, signatures, calculation scripts and unusual widgets are not supported. Compare originals before relying on flattened data.

## Advanced tools

- Lossless compression optimizes structure. Recommended compression also tries qpdf image optimization where supported. Maximum and Custom flatten whole pages to JPEG with explicit disclosure. Size can increase. The size comparison is measured after export.
- Repair is a best-effort qpdf rewrite with limited diagnostics. If that fails, the app looks for a misplaced final startxref pointer in the last 4 MiB, then retries qpdf against a temporary corrected copy. It cannot reconstruct missing content or recover every invalid PDF. Password operations depend on the engine's encryption support. There is no recovery of forgotten passwords.
- Raster redaction permanently discards editable structure across all pages and retains pixels outside selected regions. It is important to inspect results, including repeated or faint content. There is no native structural redaction, automated PII detection or independent security certification.
- English and Vietnamese OCR output editable TXT. Automatic deskew, handwriting accuracy and a selectable OCR layer in the original PDF are outside the verified capabilities. No searchable-PDF action is shown.
- Comparison works on individual rendered page pairs and extracted words. It can miss fine differences. It does not interpret meaning or provide legal review. No standalone diff report.
- A workflow supports merge first, page extraction, default numbering, text watermark, structural compression and metadata clearing. Without merge, inputs run in a batch. One local preset and JSON interchange are available. Errors preserve the configuration for correction and rerun. There is no resume from a partial step.
- Projects save named groups of input documents on demand. They do not auto-save in-flight edits or maintain automatic document history. Reopen a saved project after interruption. Stored copies and signatures are unencrypted.
- Two concurrent preview renders are allowed. Page shells and reorder controls remain mounted. ZIPs, OCR, large images and full-document rewrites can still exhaust device memory. Some decode or initialization calls finish before cancellation can take effect. No blanket offline or accessible-output guarantee.

## Priorities before wider release

1. Run physical iOS, Android and low-memory tests with mixed rotations, missing fonts, real-world scans, unusually large cross-reference tables, third-party signed files and rare forms. Expand end-to-end localization and accessibility coverage.
2. Add full viewport windowing for very long documents, safer image preflight, streaming archives, stored edit-state migrations and optional crash recovery.
3. Verify OCR word boxes, text selection and Unicode extraction independently before enabling a searchable PDF mode. Evaluate deskew, automatic crop suggestions and vector annotations.
4. Evaluate local Office import and export only with a compatible layout engine, representative licensed fixtures and cross-suite validation. Keep unavailable tools out of navigation. Revisit native editing and certificate workflows separately.
5. Audit the shipped WASM builds, evaluate stronger static CSP using hashes, verify custom-domain hosting and test upgrade and rollback on a staging origin.

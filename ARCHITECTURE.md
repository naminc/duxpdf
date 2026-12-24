# Architecture

## Static interface

The App Router catch-all generates English and Vietnamese routes from `src/lib/tools.ts`. The registry owns tool IDs, labels, categories, icons and aliases. The route generates canonical, alternate and social metadata plus structured data. A small typed phrase selector uses English followed by Vietnamese. The build has no translation server, runtime middleware or remote font provider.

Geist and CSS variables implement the visual conventions shared with StackDux. The equivalent DuxImage shadcn-style Button and utility were adapted under MIT. Motion uses short CSS transitions honoring reduced motion. Sorting uses dnd-kit pointer and keyboard sensors. Dynamic imports isolate heavy document features.

## Document lifecycle

1. Workspace owns the active File list, PDF.js handles, page references, annotation history, settings and one output. A source ID remains stable through reordering. Duplicate pages get separate instance IDs. Source page numbers start at one.
2. The loader checks the PDF marker in the first 1,024 bytes. PDF.js parses in a separate worker and validates the first page. Input for repair and unlock is handed directly to qpdf after checking the marker. Images require a supported signature and a successful local decode.
3. PageView observes visibility and runs through a two-slot render queue. Unmounting or scrolling away cancels work, clears the bitmap and detaches the text layer. Canvas dimensions are checked before allocation. The reader mounts placeholders for all pages, so extremely long documents still have DOM overhead.
4. The processing router dispatches to pdf-lib, qpdf, PDF.js, Canvas or Tesseract. Standalone workers are bundled with esbuild and receive structured-cloned Blobs. A worker is terminated on completion or cancellation. Copies are still required for native virtual filesystems, page embedding and archives.
5. Overlays use normalized coordinates in the visible, rotated crop box. Preview and export share Canvas painting. The PDF worker translates and rotates transparent PNGs into the source page's coordinate system. Raster redaction receives only rebuilt images and dimensions. It creates a fresh PDF, checks its structure, then reopens it with PDF.js.
6. Export validation opens the generated PDF, checks pages and inspects applicable fields or encryption. Split checks each document before packaging. Chaining transfers ownership of the result to the next tool without another picker. Removed documents and obsolete object URLs are released.

## Storage and upgrades

Only explicit project saving writes source files to Dexie. Database version 2 separates the indexed project summary and thumbnail from raw file bytes. The upgrade keeps existing version 1 File arrays readable. The external version 1 project schema accepts PDF data URLs only. Schema validation precedes decoding and ordinary document validation follows it. Future changes require an explicit Dexie upgrade and an interchange migration. Saved workflow presets, appearance and optionally a signature use separate localStorage keys. No passwords are serialized. Service worker caches contain application responses only.

## Extend

Implement a processor with typed options and explicit error and cancellation behavior, test it in isolation, then register the localized route. Include worker compilation and required static notices in the asset script. Exercise the exported site with CSP enabled before enabling navigation.

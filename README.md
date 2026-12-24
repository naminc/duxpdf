# DuxPDF

[![Version](https://img.shields.io/github/package-json/v/naminc/duxpdf?branch=main&style=flat-square&label=Version&logo=git&logoColor=white&color=e42529)](package.json)
[![Validate](https://img.shields.io/github/actions/workflow/status/naminc/duxpdf/ci.yml?branch=main&style=flat-square&label=Validate&logo=github&logoColor=white)](https://github.com/naminc/duxpdf/actions/workflows/ci.yml)
[![Node.js ≥22.13](https://img.shields.io/badge/Node.js-%E2%89%A522.13-43853d?style=flat-square&logo=nodedotjs&logoColor=white)](package.json)
[![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white)](tsconfig.json)
[![Website built with Next.js 16](https://img.shields.io/badge/Website-Next.js%2016-111111?style=flat-square&logo=nextdotjs&logoColor=white)](https://pdf.stackdux.com)

**Every PDF tool you need. Completely free.**

## About

DuxPDF is a free, open-source PDF workspace by StackDux. Merge, split, compress, edit and sign PDFs, fill forms or extract text from scans in English and Vietnamese. Processing runs in your browser, so your documents stay on your device.

[Website](https://pdf.stackdux.com) · [Tiếng Việt](https://pdf.stackdux.com/vi/) · [MIT License](LICENSE)

## Run locally

Use Node 22.13 or later and npm. Development uses Next.js App Router with webpack.

```sh
npm ci
npm run dev
```

Visit [localhost:3000](http://localhost:3000/) or [/vi/](http://localhost:3000/vi/). Re-run `node scripts/assets.mjs` after changing the standalone worker sources during development.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
npm start
```

Run `python scripts/package.py` after the build to create `DuxPDF-source.zip` and `DuxPDF-static.zip` in `artifacts/`.

## Deploy on Vercel

Import `naminc/duxpdf` into Vercel with `main` as the production branch. [vercel.json](vercel.json) runs `npm ci` and `npm run build`, then serves the Next.js static export from `out/`. See the [deployment guide](docs/DEPLOYMENT.md) for domain setup and preview checks.

The production preview at [127.0.0.1:3196](http://127.0.0.1:3196/) serves the static `out/` tree with the configured security headers. E2E starts its own preview if necessary. With a preview running, `node scripts/inspect.mjs` exercises mobile layout, accessibility, a synthetic 150-page PDF and raster redaction, leaving screenshots and a PDF in ignored `tmp/`.

For additional verification, run `node scripts/site-check.mjs` after building. With the static preview running, run `node scripts/conversions.mjs` to exercise image aliases, rasterized scan OCR and damaged cross-reference recovery. Run `node scripts/forms-check.mjs` and `node scripts/inspect.mjs` before `python scripts/verify.py` for optional independent file inspection with pypdf and PyMuPDF. These QA dependencies are separate from the app.

## Work with a document

- **Workspace** opens PDF files in a private session. Choose a destination under Continue with. Manage local projects offers explicit, unencrypted storage and JSON interchange. Close the tab to discard unsaved edits.
- **Merge and organize** use file and page drag handles. Click thumbnails for a selection, then duplicate, delete, rotate or extract. Use Space, arrow keys and Space for keyboard sorting.
- **Split** accepts ordered ranges such as `1,4-6` and separate groups such as `1-2;3,5`. Multiple outputs download together as ZIP.
- **Edit and sign** place visual overlays. Select a mark to adjust its size, rotation and opacity. Verify the resulting PDF before sharing. Use dedicated raster redaction when the original content must be discarded.
- **Workflows** merge first for a combined result. Omit Merge to run every input separately. Review the confirmation before running.
- **Offline use** depends on assets already loaded and cached. See [browser coverage](docs/BROWSERS.md).

## Tóm tắt tiếng Việt

Mở [giao diện tiếng Việt](http://localhost:3000/vi/), chọn công cụ rồi kéo thả tệp. Có thể chọn trang bằng hình thu nhỏ hoặc nhập khoảng trang. Kiểm tra bản xem trước và tải kết quả xuống. Chọn **Tiếp tục với** để xử lý tiếp. Tệp không được gửi đến máy chủ. Chỉ dùng **Lưu dự án** trên thiết bị tin cậy vì bản lưu không mã hóa. Chữ ký hình ảnh không có chứng thư số. Cắt trang chỉ ẩn nội dung. Chế độ che nội dung tạo PDF ảnh mới và mất lớp chữ. Hãy giữ bản gốc.

## Project notes

[Architecture](docs/ARCHITECTURE.md) · [Feasibility](docs/FEASIBILITY.md) · [Security](docs/SECURITY.md) · [Deployment](docs/DEPLOYMENT.md) · [Limitations and roadmap](docs/LIMITATIONS.md) · [Licenses](docs/THIRD_PARTY_LICENSES.md) · [Contributing](docs/CONTRIBUTING.md)

Made with care by StackDux.

Built by [naminc](https://naminc.dev/).

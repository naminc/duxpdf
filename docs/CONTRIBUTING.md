# Contributing

Use Node 22.13+ and npm ci. Follow the commands in README. Use strict TypeScript, preserve English and Vietnamese labels, and prefer one shared processing path for preview and export.

For a change that rewrites a PDF, include a generated fixture and assertions about the reopened file. Cover failures, cancellation and memory cleanup. Confirm the supported structures and note any changes in LIMITATIONS.md. Test keyboard and narrow-screen behavior. Do not commit private documents, passwords, generated worker bundles or preview output.

Format source with `npx prettier --write src scripts tests`. Run type checking, lint, Vitest, static build and the three Playwright projects. Check the dependency license and inspect exported asset size before changing a processing engine. Never add a remote file service or analytics without first redesigning the privacy model.

"""Bundle only the release tree and reproducible source inputs for handoff."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
dest = root / "artifacts"
dest.mkdir(exist_ok=True)
source_items = [
    ".github/workflows", ".gitignore", ".node-version", "src", "scripts", "tests",
    "public/manifest.webmanifest", "public/icon.svg", "vercel.json", "docs",
    "public/fonts", "public/licenses", "public/duximage-license.txt",
    "package.json", "package-lock.json", "tsconfig.json", "components.json",
    "next.config.ts", "postcss.config.mjs", "eslint.config.mjs", "playwright.config.ts",
    "vitest.config.mts", "LICENSE",
]
source_items.extend(path.name for path in root.glob("*.md"))
for name, base, paths in [
    ("DuxPDF-static.zip", root / "out", [root / "out"]),
    ("DuxPDF-source.zip", root, [root / item for item in source_items]),
]:
    target = dest / name
    with ZipFile(target, "w", compression=ZIP_DEFLATED, compresslevel=4) as output:
        for path in paths:
            assert path.exists(), path
            for file in sorted(path.rglob("*")) if path.is_dir() else [path]:
                if file.is_file() and "__pycache__" not in file.parts:
                    output.write(file, file.relative_to(base))
    with ZipFile(target) as archive:
        assert not archive.testzip()
        files = set(archive.namelist())
        if base == root:
            assert {"package-lock.json", "src/engine/pdf.worker.ts", ".github/workflows/ci.yml",
                    "vercel.json", "docs/DEPLOYMENT.md"} <= files
        else:
            assert {"index.html", "vi/index.html", "sw.js", "runtime/qpdf.wasm"} <= files
        print(name, len(files), target.stat().st_size, "bytes")

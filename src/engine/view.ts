import { guard, type Source } from "./model";
import type { PDFDocumentProxy } from "pdfjs-dist";
const path = "/runtime/pdf.min.mjs";
export async function library() {
  const pdf: typeof import("pdfjs-dist") = await import(
    /*webpackIgnore:true*/ path
  );
  pdf.GlobalWorkerOptions.workerSrc = "/runtime/pdf.worker.min.mjs";
  return pdf;
}
export async function load(file: Blob, password?: string) {
  const header = new TextDecoder().decode(
    await file.slice(0, 1024).arrayBuffer(),
  );
  if (!header.includes("%PDF-")) throw Error("invalid");
  const pdf = await library();
  const base = location.origin + "/runtime/";
  const task = pdf.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    password,
    cMapUrl: base + "cmaps/",
    cMapPacked: true,
    standardFontDataUrl: base + "standard_fonts/",
    iccUrl: base + "iccs/",
    wasmUrl: base + "wasm/",
    enableXfa: false,
    maxImageSize: 32000000,
    verbosity: 0,
  });
  try {
    const doc = await task.promise;
    if (!doc.numPages) throw Error("invalid");
    await doc.getPage(1);
    return doc;
  } catch (e) {
    await task.destroy();
    throw e;
  }
}
export function release(s: Source) {
  if (s.url) URL.revokeObjectURL(s.url);
  void s.doc?.loadingTask.destroy();
}
let running = 0;
const queue: (() => void)[] = [];
export async function slot<T>(task: () => Promise<T>) {
  if (running >= 2) await new Promise<void>((r) => queue.push(r));
  else running++;
  try {
    return await task();
  } finally {
    const next = queue.shift();
    if (next) next();
    else running--;
  }
}
export async function render(
  doc: PDFDocumentProxy,
  n: number,
  scale: number,
  alpha = false,
  angle = 0,
  signal?: AbortSignal,
) {
  const p = await doc.getPage(n),
    viewport = p.getViewport({ scale, rotation: (p.rotate + angle) % 360 });
  guard(viewport.width, viewport.height);
  const c = document.createElement("canvas");
  c.width = Math.ceil(viewport.width);
  c.height = Math.ceil(viewport.height);
  const task = p.render({
    canvas: c,
    viewport,
    background: alpha ? "rgba(0,0,0,0)" : "white",
  });
  const abort = () => task.cancel();
  signal?.addEventListener("abort", abort);
  try {
    await task.promise;
    return c;
  } finally {
    signal?.removeEventListener("abort", abort);
    p.cleanup();
  }
}
export function blob(c: HTMLCanvasElement, format = "png", quality = 90) {
  return new Promise<Blob>((resolve, reject) =>
    c.toBlob(
      (b) =>
        b && b.type === "image/" + format ? resolve(b) : reject(Error("image")),
      "image/" + format,
      quality / 100,
    ),
  );
}
export async function readText(doc: PDFDocumentProxy, n: number) {
  const p = await doc.getPage(n);
  return (await p.getTextContent()).items
    .map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : "") : ""))
    .join("")
    .trim();
}

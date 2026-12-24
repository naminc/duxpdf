import {
  defaults,
  type Source,
  type Page,
  type Options,
  type Field,
  type Step,
  type Mark,
  groups,
  range,
  safe,
  guard,
} from "./model";
import type { Op, T } from "@/lib/tools";
import { run, type Layer } from "./job";
import { load, readText, render, blob } from "./view";
import { paint, stamp, imageFile } from "./paint";
export const engines = {
  composition: [
    "merge-pdf",
    "organize-pdf",
    "split-pdf",
    "rotate-pdf",
    "resize-pdf",
    "crop-pdf",
    "text-to-pdf",
    "fill-pdf",
    "remove-metadata",
  ],
  qpdf: ["protect-pdf", "unlock-pdf", "compress-pdf", "repair-pdf"],
  raster: ["image-to-pdf", "pdf-to-image", "redact-pdf"],
  overlay: [
    "page-numbers",
    "watermark-pdf",
    "edit-pdf",
    "sign-pdf",
    "annotate-pdf",
  ],
  text: ["pdf-to-text", "ocr-pdf"],
} as const;
export type Request = {
  op: Op;
  o: Options;
  sources: Source[];
  pages: Page[];
  marks: Mark[];
  fields: Field[];
  steps: Step[];
  name: string;
  t: T;
  signal: AbortSignal;
  report: (status: string) => void;
};
export async function pack(files: File[], name: string, signal: AbortSignal) {
  if (!files.length) throw Error("empty");
  if (files.length === 1) return files[0];
  const Zip = (await import("jszip")).default,
    zip = new Zip();
  for (const f of files) zip.file(f.name, f);
  const b = await zip.generateAsync({ type: "blob", streamFiles: true }, () =>
    signal.throwIfAborted(),
  );
  return new File([b], safe(name) + ".zip", { type: "application/zip" });
}
async function workflow(r: Request) {
  const { steps, sources, signal, t, report } = r,
    merge = steps[0]?.op === "merge",
    outputs: File[] = [];
  for (const [k, batch] of (merge
    ? [sources]
    : sources.map((s) => [s])
  ).entries()) {
    let list = batch,
      doc: Source["doc"],
      out: File | undefined;
    try {
      for (const [i, s] of steps.entries()) {
        const op = (
          {
            merge: "merge-pdf",
            pages: "split-pdf",
            watermark: "watermark-pdf",
            number: "page-numbers",
            compress: "compress-pdf",
            metadata: "remove-metadata",
          } as const
        )[s.op];
        const o = {
          ...defaults,
          content: s.op === "watermark" ? s.value : "",
          range: s.op === "pages" ? s.value : "",
          fontSize: s.op === "watermark" ? 50 : 12,
          position: s.op === "watermark" ? "middle center" : "bottom center",
        };
        const pages = list.flatMap((f) =>
          range("", f.doc!.numPages).map((n) => ({
            n,
            src: f.id,
            id: String(n),
            angle: 0,
          })),
        );
        const prefix =
          t("Step |Bước ") +
          (i + 1) +
          " / " +
          steps.length +
          " · " +
          (k + 1) +
          " · ";
        report(prefix);
        out = await processFile({
          ...r,
          op,
          o,
          sources: list,
          pages,
          name: r.name + "-" + (k + 1),
          report: (msg) => report(prefix + msg),
        });
        await doc?.loadingTask.destroy();
        doc = await load(out);
        list = [{ file: out, doc, id: "next" }];
      }
      if (out) outputs.push(out);
    } finally {
      await doc?.loadingTask.destroy();
    }
  }
  return pack(outputs, r.name, signal);
}
export async function processFile(r: Request): Promise<File> {
  const { op, o, sources, pages, marks, fields, signal, report, t } = r;
  signal.throwIfAborted();
  const name = safe(r.name),
    doc = sources[0]?.doc,
    count = doc?.numPages || 0,
    files = sources.map(({ id, file }) => ({ id, file }));
  const progress = (i: number, total: number) => {
    signal.throwIfAborted();
    report(t("Processing |Đang xử lý ") + i + " / " + total);
  };
  const asPDF = (b: Blob, suffix = "") =>
    new File([b], name + suffix + ".pdf", { type: "application/pdf" });
  const job = { op, o, files },
    runJob = (extra: Partial<import("./job").Job> = {}) =>
      run({ ...job, ...extra }, signal, report);
  if (op === "workflows") return workflow(r);
  if (op === "repair-pdf") {
    try {
      return asPDF(await runJob());
    } catch (e) {
      signal.throwIfAborted();
      if (!(e instanceof Error) || e.message !== "repair") throw e;
      const { restorePointer } = await import("./repair");
      const fixed = await restorePointer(files[0].file);
      return asPDF(await runJob({ files: [{ ...files[0], file: fixed }] }));
    }
  }
  if (op === "merge-pdf" || op === "organize-pdf") {
    if (!pages.length) throw Error("empty");
    return asPDF(await runJob({ pages }));
  }
  if (op === "split-pdf") {
    const sets = groups(o.mode, o.range, count, o.count),
      outs: File[] = [];
    for (const [i, set] of sets.entries()) {
      progress(i + 1, sets.length);
      if (!set.length) throw Error("range");
      const b = await runJob({ pages: set.map((n) => pages[n - 1]) });
      const check = await load(b);
      try {
        if (check.numPages !== set.length) throw Error("engine");
      } finally {
        await check.loadingTask.destroy();
      }
      outs.push(asPDF(b, sets.length === 1 ? "" : "-" + (i + 1)));
    }
    return pack(outs, name, signal);
  }
  if (op === "image-to-pdf") {
    const layers: Layer[] = [];
    for (const [i, p] of pages.entries()) {
      progress(i + 1, pages.length);
      const c = await imageFile(files.find((f) => f.id === p.src)!.file);
      try {
        layers.push({
          n: i + 1,
          file: await blob(c, o.quality === 100 ? "png" : "jpeg", o.quality),
          width: c.width,
          height: c.height,
        });
      } finally {
        c.width = c.height = 0;
      }
    }
    return asPDF(await runJob({ layers }));
  }
  const selected = range(o.range, count);
  if (op === "unlock-pdf") {
    try {
      const existing = await load(files[0].file);
      await existing.loadingTask.destroy();
      throw Error("unlocked");
    } catch (e) {
      if (!(e instanceof Error) || e.name !== "PasswordException") throw e;
    }
  }
  if (op === "pdf-to-text" || op === "ocr-pdf") {
    const data: { page: number; text: string }[] = [];
    let worker: import("tesseract.js").Worker | undefined;
    const stop = () => {
      void worker?.terminate();
    };
    try {
      if (op === "ocr-pdf") {
        const { createWorker } = await import("tesseract.js"),
          base = location.origin + "/runtime";
        report(t("Loading language model…|Đang tải mô hình ngôn ngữ…"));
        worker = await createWorker(o.lang, 1, {
          workerPath: base + "/ocr.js",
          corePath: base + "/tesseract-core-lstm.wasm.js",
          langPath: base,
          workerBlobURL: false,
          cacheMethod: "none",
          logger: (m) => {
            if (!signal.aborted && m.status === "recognizing text")
              report(
                "OCR · " +
                  (data.length + 1) +
                  " / " +
                  selected.length +
                  " · " +
                  Math.round(m.progress * 100) +
                  "%",
              );
          },
          errorHandler: () => {},
        });
        signal.addEventListener("abort", stop);
      }
      for (const [i, n] of selected.entries()) {
        progress(i + 1, selected.length);
        let text = "";
        if (worker) {
          const c = await render(doc!, n, o.dpi / 72, false, 0, signal);
          try {
            const ctx = c.getContext("2d")!,
              img = ctx.getImageData(0, 0, c.width, c.height),
              a = img.data;
            for (let j = 0; j < a.length; j += 4) {
              const gray = 0.299 * a[j] + 0.587 * a[j + 1] + 0.114 * a[j + 2];
              for (let k = 0; k < 3; k++)
                a[j + k] =
                  (((o.gray ? gray : a[j + k]) - 128) * o.contrast) / 100 + 128;
            }
            ctx.putImageData(img, 0, 0);
            const recognition = worker.recognize(c);
            const cancelled = new Promise<never>((_, reject) =>
              signal.addEventListener(
                "abort",
                () => reject(new DOMException("Cancelled", "AbortError")),
                { once: true },
              ),
            );
            text = (await Promise.race([recognition, cancelled])).data.text;
          } finally {
            c.width = c.height = 0;
          }
        } else text = await readText(doc!, n);
        data.push({ page: n, text });
      }
    } finally {
      signal.removeEventListener("abort", stop);
      stop();
    }
    if (!data.some((d) => d.text.trim())) throw Error("text");
    const fmt = op === "ocr-pdf" ? "txt" : o.format,
      content =
        fmt === "json"
          ? JSON.stringify(data, null, 2)
          : data
              .map(
                (d) =>
                  (fmt === "md"
                    ? "## " + t("Page |Trang ") + d.page + "\n\n"
                    : "") + d.text,
              )
              .join("\n\n");
    return new File([content], name + "." + fmt, {
      type: fmt === "json" ? "application/json" : "text/plain",
    });
  }
  const raster =
      op === "compress-pdf" && ["maximum", "custom"].includes(o.preset),
    redact = op === "redact-pdf",
    water = op === "watermark-pdf" || op === "page-numbers";
  if (
    op === "pdf-to-image" ||
    raster ||
    redact ||
    water ||
    ["edit-pdf", "annotate-pdf", "sign-pdf"].includes(op)
  ) {
    const outs: File[] = [],
      layers: Layer[] = [];
    if (!water && !raster && op !== "pdf-to-image" && !marks.length)
      throw Error("empty");
    if (
      water &&
      !o.stamp &&
      !(op === "page-numbers" ? o.template : o.content).trim()
    )
      throw Error("empty");
    if (raster && sources[0].forms) throw Error("forms");
    const ns = [
      ...new Set(
        water || op === "pdf-to-image"
          ? selected
          : redact || raster
            ? range("", count)
            : marks.map((m) => m.n),
      ),
    ];
    for (const [i, n] of ns.entries()) {
      progress(i + 1, ns.length);
      const page = await doc!.getPage(n),
        { width, height } = page.getViewport({ scale: 1 });
      const flat = redact || raster || op === "pdf-to-image",
        s = flat ? o.dpi / 72 : 2;
      guard(width * s, height * s);
      const c = flat
        ? await render(
            doc!,
            n,
            s,
            o.transparent && o.format !== "jpeg",
            0,
            signal,
          )
        : document.createElement("canvas");
      try {
        if (!flat) {
          c.width = Math.round(width * s);
          c.height = Math.round(height * s);
        }
        if (op === "pdf-to-image") {
          const b = await blob(c, o.format, o.quality);
          outs.push(
            new File(
              [b],
              name + "-" + n + "." + (o.format === "jpeg" ? "jpg" : o.format),
              { type: b.type },
            ),
          );
          continue;
        }
        await paint(
          c.getContext("2d")!,
          water
            ? stamp(op, o, n, count, width, height)
            : marks.filter((m) => m.n === n),
          redact,
        );
        layers.push({
          n,
          file: await blob(c, raster ? "jpeg" : "png", o.quality),
          width,
          height,
        });
      } finally {
        c.width = c.height = 0;
      }
    }
    if (outs.length) return pack(outs, name, signal);
    const b = await runJob({
      op: raster ? "raster" : op,
      layers,
      files: raster || redact ? [] : files,
    });
    if (redact) {
      const check = await load(b);
      try {
        if (
          check.numPages !== count ||
          (await check.getAttachments()) ||
          (await check.getFieldObjects())
        )
          throw Error("engine");
        for (const n of ns)
          if (
            (await readText(check, n)) ||
            (await (await check.getPage(n)).getAnnotations()).length
          )
            throw Error("engine");
      } finally {
        await check.loadingTask.destroy();
      }
    }
    return asPDF(b);
  }
  return asPDF(await runJob({ fields }));
}

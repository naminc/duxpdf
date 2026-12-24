import {
  PDFDocument,
  PDFName,
  PDFDict,
  PDFRawStream,
  PDFCheckBox,
  PDFTextField,
  PDFDropdown,
  PDFRadioGroup,
  degrees,
  rgb,
} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { dimensions, range, rotate, type Options, type Page } from "./model";
import type { Job, Layer } from "./job";
const open = async (file: Blob) =>
  PDFDocument.load(await file.arrayBuffer(), {
    updateMetadata: false,
    throwOnInvalidObject: true,
  });
async function font(d: PDFDocument, o: Options) {
  d.registerFontkit(fontkit);
  const name = o.family === "NotoSerif" ? "NotoSerif" : "NotoSans";
  const bytes = await (
    await fetch("/fonts/" + name + "-" + name + "-Regular.ttf")
  ).arrayBuffer();
  return d.embedFont(bytes, { subset: true });
}
async function typeset(d: PDFDocument, o: Options) {
  const [w, h] = dimensions(o),
    f = await font(d, o),
    m = (o.margin * 72) / 25.4,
    sz = o.fontSize,
    step = sz * o.spacing;
  if (
    !o.content.trim() ||
    sz < 5 ||
    step < 5 ||
    w - 2 * m < sz * 2 ||
    h - 2 * m < step * 4
  )
    throw Error("dimensions");
  const lines: string[] = [];
  for (const para of o.content
    .normalize()
    .replace(/\r/g, "")
    .replace(/\t/g, "    ")
    .split("\n")) {
    let line = "",
      len = 0;
    for (const word of para.split(/(\s+)/)) {
      const width = f.widthOfTextAtSize(word, sz);
      if (len + width > w - 2 * m && line) {
        lines.push(line.trimEnd());
        line = "";
        len = 0;
      }
      if (width <= w - 2 * m) {
        if (line || word.trim()) {
          line += word;
          len += width;
        }
      } else
        for (const ch of word) {
          const cw = f.widthOfTextAtSize(ch, sz);
          if (len + cw > w - 2 * m) {
            lines.push(line);
            line = "";
            len = 0;
          }
          line += ch;
          len += cw;
        }
    }
    lines.push(line);
  }
  const rows =
    Math.floor((h - 2 * m) / step) - (o.header ? 1 : 0) - (o.footer ? 1 : 0);
  for (let i = 0; i < lines.length; i += rows) {
    const p = d.addPage([w, h]);
    const draw = (str: string, y: number) => {
      const len = f.widthOfTextAtSize(str, sz);
      p.drawText(str, {
        font: f,
        size: sz,
        x:
          o.align === "center"
            ? (w - len) / 2
            : o.align === "right"
              ? w - len - m
              : m,
        y,
      });
    };
    if (o.header) draw(o.header, h - m - sz);
    lines
      .slice(i, i + rows)
      .forEach((line, j) =>
        draw(line, h - m - sz - step * (j + (o.header ? 1 : 0))),
      );
    if (o.footer)
      draw(o.footer.replaceAll("{n}", String(d.getPageCount())), m + sz * 0.25);
  }
}
function strip(d: PDFDocument) {
  const info = d.context.trailerInfo.Info;
  if (info && "objectNumber" in info)
    d.context.delete(info as import("pdf-lib").PDFRef);
  delete d.context.trailerInfo.Info;
  for (const [, obj] of d.context.enumerateIndirectObjects())
    if (obj instanceof PDFDict) {
      const ref = obj.get(PDFName.of("Metadata"));
      if (ref) {
        obj.delete(PDFName.of("Metadata"));
        if ("objectNumber" in ref)
          d.context.delete(ref as import("pdf-lib").PDFRef);
      }
    }
}
async function combine(d: PDFDocument, files: Job["files"], pages: Page[]) {
  const sources = new Map<string, PDFDocument>();
  for (const { id, file } of files) {
    const source = await open(file);
    if (
      source.catalog
        .lookupMaybe(PDFName.of("AcroForm"), PDFDict)
        ?.has(PDFName.of("XFA")) ||
      source.getForm().getFields().length
    )
      throw Error("forms");
    sources.set(id, source);
  }
  for (let i = 0; i < pages.length;) {
    const first = pages[i];
    if (!first.src) {
      d.addPage();
      i++;
      continue;
    }
    const src = sources.get(first.src)!;
    let j = i + 1;
    while (j < pages.length && pages[j].src === first.src) j++;
    const chunk = pages.slice(i, j),
      copied = await d.copyPages(
        src,
        chunk.map((p) => p.n - 1),
      );
    copied.forEach((p, k) => {
      p.setRotation(degrees(rotate(p.getRotation().angle, chunk[k].angle)));
      d.addPage(p);
    });
    i = j;
    postMessage({ progress: i + " / " + pages.length });
  }
}
async function paint(d: PDFDocument, layers: Layer[], op: string, o: Options) {
  const raster = op === "raster" || op === "redact-pdf",
    photos = op === "image-to-pdf";
  for (const [i, l] of layers.entries()) {
    const bytes = await l.file.arrayBuffer(),
      image =
        l.file.type === "image/jpeg"
          ? await d.embedJpg(bytes)
          : await d.embedPng(bytes);
    if (raster) {
      d.addPage([l.width, l.height]).drawImage(image, {
        x: 0,
        y: 0,
        width: l.width,
        height: l.height,
      });
    } else if (photos) {
      const [w, h] = dimensions(o),
        cols = o.per === 4 ? 2 : 1,
        rows = o.per / cols,
        idx = i % o.per,
        m = (o.margin * 72) / 25.4;
      const p = idx ? d.getPage(d.getPageCount() - 1) : d.addPage([w, h]);
      if (!idx) {
        const [r, g, b] = [1, 3, 5].map(
          (k) => parseInt(o.bg.slice(k, k + 2), 16) / 255,
        );
        p.drawRectangle({
          x: 0,
          y: 0,
          width: w,
          height: h,
          color: rgb(r, g, b),
        });
      }
      const cw = (w - 2 * m) / cols,
        ch = (h - 2 * m) / rows,
        f = Math.min(cw / image.width, ch / image.height);
      const width = o.fit === "stretch" ? cw : image.width * f,
        height = o.fit === "stretch" ? ch : image.height * f;
      p.drawImage(image, {
        x: m + (idx % cols) * cw + (cw - width) / 2,
        y: h - m - (Math.floor(idx / cols) + 1) * ch + (ch - height) / 2,
        width,
        height,
      });
    } else {
      const p = d.getPage(l.n - 1),
        b = p.getCropBox(),
        a = rotate(p.getRotation().angle, 0),
        swap = a % 180;
      p.drawImage(image, {
        x: b.x + ([90, 180].includes(a) ? b.width : 0),
        y: b.y + ([180, 270].includes(a) ? b.height : 0),
        width: swap ? b.height : b.width,
        height: swap ? b.width : b.height,
        rotate: degrees(a),
      });
    }
    postMessage({ progress: i + 1 + " / " + layers.length });
  }
}
// Only the catalog, page tree, rebuilt pages and their image/content streams
// may survive a raster redaction. Reject unexpected indirect objects.
async function validateRaster(bytes: Uint8Array, expected: number) {
  const pdf = await PDFDocument.load(bytes, {
    updateMetadata: false,
    throwOnInvalidObject: true,
  });
  if (pdf.context.trailerInfo.Info || pdf.getPageCount() !== expected)
    throw Error("engine");
  let images = 0,
    contents = 0;
  for (const [, value] of pdf.context.enumerateIndirectObjects()) {
    if (value instanceof PDFRawStream) {
      const subtype = value.dict.get(PDFName.of("Subtype"));
      if (subtype === PDFName.of("Image")) {
        if (
          value.dict.has(PDFName.of("SMask")) ||
          value.dict.has(PDFName.of("Metadata"))
        )
          throw Error("engine");
        images++;
      } else if (!subtype) contents++;
      else throw Error("engine");
    } else if (
      !(value instanceof PDFDict) ||
      !["/Pages", "/Page", "/Catalog"].includes(
        String(value.get(PDFName.of("Type"))),
      )
    )
      throw Error("engine");
  }
  if (images !== expected || contents !== expected) throw Error("engine");
}
async function execute({ op, o, files, pages, layers, fields }: Job) {
  const fresh =
    !!pages ||
    [
      "image-to-pdf",
      "text-to-pdf",
      "redact-pdf",
      "raster",
      "resize-pdf",
    ].includes(op);
  const d = fresh
    ? await PDFDocument.create({ updateMetadata: false })
    : await open(files[0].file);
  if (pages) await combine(d, files, pages);
  else if (op === "text-to-pdf") await typeset(d, o);
  else if (op === "remove-metadata") strip(d);
  else if (op === "fill-pdf") {
    if (
      d.catalog
        .lookupMaybe(PDFName.of("AcroForm"), PDFDict)
        ?.has(PDFName.of("XFA"))
    )
      throw Error("xfa");
    const form = d.getForm();
    if (form.hasXFA()) throw Error("xfa");
    for (const field of fields || []) {
      if (field.readonly) continue;
      const f = form.getField(field.name);
      if (f instanceof PDFTextField && f.getText() !== field.value)
        f.setText(String(field.value));
      else if (f instanceof PDFCheckBox) {
        if (field.value) f.check();
        else f.uncheck();
      } else if (
        (f instanceof PDFDropdown || f instanceof PDFRadioGroup) &&
        field.value
      )
        f.select(String(field.value));
    }
    form.updateFieldAppearances(await font(d, o));
    if (o.flatten) {
      // pdf-lib can remove a widget object but leave its reference in Annots.
      // Remember widget entries before flattening so unrelated notes and links survive.
      const widgets = d.getPages().map((page) => {
        const entries = page.node.Annots()?.asArray() ?? [];
        return new Set(
          entries.filter((entry) => {
            const dictionary = d.context.lookup(entry);
            return (
              dictionary instanceof PDFDict &&
              dictionary.get(PDFName.of("Subtype")) === PDFName.of("Widget")
            );
          }),
        );
      });
      form.flatten({ updateFieldAppearances: false });
      d.getPages().forEach((page, index) => {
        const entries = page.node.Annots();
        if (!entries) return;
        for (let i = entries.size() - 1; i >= 0; i--) {
          if (widgets[index].has(entries.get(i))) entries.remove(i);
        }
        if (!entries.size()) page.node.delete(PDFName.of("Annots"));
      });
      d.catalog.delete(PDFName.of("AcroForm"));
    }
  } else if (op === "resize-pdf") {
    const src = await open(files[0].file),
      [w, h] = dimensions(o),
      m = (o.margin * 72) / 25.4;
    if (
      src.catalog
        .lookupMaybe(PDFName.of("AcroForm"), PDFDict)
        ?.has(PDFName.of("XFA")) ||
      src.getForm().getFields().length
    )
      throw Error("forms");
    for (const original of src.getPages()) {
      const p = d.addPage([w, h]);
      if (!original.node.Contents()) continue;
      const b = original.getCropBox(),
        a = rotate(original.getRotation().angle, 0);
      const img = await d.embedPage(original, {
        left: b.x,
        bottom: b.y,
        right: b.x + b.width,
        top: b.y + b.height,
      });
      const iw = a % 180 ? img.height : img.width,
        ih = a % 180 ? img.width : img.height,
        k = Math.min((w - 2 * m) / iw, (h - 2 * m) / ih);
      p.drawPage(img, {
        x: (w - iw * k) / 2 + ([180, 270].includes(a) ? iw * k : 0),
        y: (h - ih * k) / 2 + ([90, 180].includes(a) ? ih * k : 0),
        xScale: k,
        yScale: k,
        rotate: degrees(-a),
      });
    }
  } else if (op === "crop-pdf") {
    if (
      o.left + o.right >= 100 ||
      o.top + o.bottom >= 100 ||
      Math.min(o.top, o.bottom, o.left, o.right) < 0
    )
      throw Error("dimensions");
    for (const n of new Set(range(o.range, d.getPageCount()))) {
      const p = d.getPage(n - 1),
        b = p.getCropBox(),
        i = rotate(p.getRotation().angle, 0) / 90,
        vals = [o.left, o.top, o.right, o.bottom].map((v) => v / 100);
      const [l, t, r, bot] = vals.map((_, j) => vals[(j + i) % 4]);
      p.setCropBox(
        b.x + l * b.width,
        b.y + bot * b.height,
        b.width * (1 - l - r),
        b.height * (1 - t - bot),
      );
    }
  } else if (op === "rotate-pdf") {
    for (const p of files.length ? range(o.range, d.getPageCount()) : []) {
      const pg = d.getPage(p - 1);
      pg.setRotation(degrees(rotate(pg.getRotation().angle, o.angle)));
    }
  } else if (layers) await paint(d, layers, op, o);
  else throw Error("engine");
  if (!d.getPageCount()) throw Error("empty");
  const bytes = await d.save({
    updateFieldAppearances: false,
    addDefaultPage: false,
  });
  if (op === "redact-pdf") await validateRaster(bytes, d.getPageCount());
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}
self.onmessage = async (e: MessageEvent<Job>) => {
  try {
    postMessage({ file: await execute(e.data) });
  } catch (err) {
    postMessage({
      error:
        err instanceof Error &&
        ["forms", "xfa", "empty", "range", "dimensions"].includes(err.message)
          ? err.message
          : "engine",
    });
  }
};

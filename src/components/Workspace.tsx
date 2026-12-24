import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { arrayMove } from "@dnd-kit/sortable";
import {
  FileUp,
  ShieldCheck,
  Plus,
  X,
  RotateCw,
  LoaderCircle,
} from "lucide-react";
import { tr, resolveTool, href, type Op } from "@/lib/tools";
import {
  type Source,
  size,
  page,
  type Page,
  defaults,
  type Mark,
  type Options,
  type Field,
  type Step,
  workflow,
  rotate,
  safe,
} from "@/engine/model";
import { load, release } from "@/engine/view";
import { run } from "@/engine/job";
import { message } from "@/lib/errors";
import { imageFile } from "@/engine/paint";
import Reader from "./Reader";
import { Button } from "./ui/button";
import { Sort } from "./Sort";
import Settings from "./Settings";
import Result, { NextTool } from "./Result";
import Pages from "./Pages";
const Editor = dynamic(() => import("./Editor"));
const Compare = dynamic(() => import("./Compare"));
const Markdown = dynamic(() => import("./Markdown"));
const Local = dynamic(() => import("./Advanced").then((m) => m.Local), {
  ssr: false,
});
const Builder = dynamic(() => import("./Advanced").then((m) => m.Builder));
function settings(op: Op, slug: string): Options {
  return {
    ...defaults,
    format:
      op === "pdf-to-text" ? "txt" : slug === "pdf-to-jpg" ? "jpeg" : "png",
    angle: op === "rotate-pdf" ? 90 : -35,
    ...(op === "watermark-pdf"
      ? { fontSize: 48, position: "middle center", content: "DRAFT" }
      : {}),
    ...(op === "image-to-pdf" ? { quality: 100 } : {}),
  };
}
function listPages(sources: Source[]) {
  return sources.flatMap((s) =>
    Array.from({ length: s.doc?.numPages || 1 }, (_, i) => page(s.id, i + 1)),
  );
}
export default function Workspace({
  initial,
  vi,
  slug,
}: {
  initial: Op;
  vi: boolean;
  slug: string;
}) {
  const t = tr(vi),
    [op, change] = useState(initial),
    [, name, desc, Icon, color] = resolveTool(op)!;
  const [sources, setSources] = useState<Source[]>([]),
    [error, fail] = useState(""),
    [busy, status] = useState(""),
    [drag, hover] = useState(false),
    [ready, enable] = useState(false),
    [processing, working] = useState(false);
  const files = useRef<HTMLInputElement>(null),
    active = useRef<Source[]>([]),
    controller = useRef<AbortController | null>(null),
    result = useRef<Source | null>(null);
  const [o, options] = useState(() => settings(initial, slug)),
    [pages, update] = useState<Page[]>([]),
    [selected, select] = useState<string[]>([]),
    [marks, draw] = useState<Mark[]>([]),
    [fields, adjust] = useState<Field[]>([]),
    [steps, configure] = useState<Step[]>([
      { op: "merge" },
      { op: "number" },
      { op: "compress" },
    ]),
    [filename, rename] = useState("document"),
    [output, display] = useState<Source | null>(null),
    [meta, details] = useState(""),
    [revision, revise] = useState(0);
  const set = (v: Partial<Options>) => options((x) => ({ ...x, ...v }));
  const multi = [
    "merge-pdf",
    "workspace",
    "organize-pdf",
    "compare-pdf",
    "workflows",
    "image-to-pdf",
  ].includes(op);
  const images = op === "image-to-pdf",
    writing = op === "text-to-pdf" || op === "markdown-to-pdf",
    editing = ["edit-pdf", "sign-pdf", "redact-pdf", "annotate-pdf"].includes(
      op,
    ),
    compose = op === "merge-pdf" || op === "organize-pdf";
  const first = sources[0],
    total = sources.reduce((a, s) => a + s.file.size, 0);
  useEffect(() => {
    queueMicrotask(() => enable(true));
    return () => {
      controller.current?.abort();
      active.current.forEach(release);
      if (result.current) release(result.current);
    };
  }, []);
  function replace(list: Source[], p = listPages(list)) {
    active.current.filter((s) => !list.includes(s)).forEach(release);
    active.current = list;
    setSources(list);
    update(p);
    select([]);
    revise((k) => k + 1);
  }
  function clearResult() {
    if (result.current) release(result.current);
    result.current = null;
    display(null);
  }
  function reset() {
    clearResult();
    replace([]);
    options(settings(op, slug));
    draw([]);
    adjust([]);
    details("");
    fail("");
    rename("document");
  }
  async function prepare(list: Source[], target: Op) {
    if (target === "fill-pdf")
      adjust(await (await import("@/engine/forms")).inspect(list[0].file));
    if (target === "remove-metadata") {
      const doc = list[0].doc!,
        { info, metadata } = await doc.getMetadata(),
        attachments = await doc.getAttachments(),
        layers = await doc.getOptionalContentConfig();
      const values = Object.entries(info)
        .filter(([k]) =>
          [
            "Title",
            "Author",
            "Creator",
            "Producer",
            "Subject",
            "Keywords",
            "CreationDate",
            "ModDate",
          ].includes(k),
        )
        .map(([k, v]) => k + " · " + String(v));
      details(
        [
          ...values,
          "XMP · " + (metadata ? "✓" : "—"),
          t("Attachments|Đính kèm") + " · " + (attachments?.size || 0),
          t("Layers|Lớp") + " · " + Array.from(layers).length,
        ].join("\n"),
      );
    }
  }
  async function go(target: Op, list: Source[]) {
    try {
      await prepare(list, target);
      if (result.current && list.includes(result.current)) {
        result.current = null;
        display(null);
      }
      change(target);
      replace(list);
      draw([]);
      options(settings(target, ""));
      fail("");
      rename(
        safe(
          list[0].file.name.replace(/\.pdf$/i, "") + "-" + target.split("-")[0],
        ),
      );
    } catch (e) {
      fail(message(e, t));
    }
  }
  async function add(list: File[]) {
    if (!list.length || busy || output || writing || (!multi && sources.length))
      return;
    fail("");
    status(t("Checking files…|Đang kiểm tra…"));
    const added: Source[] = [];
    try {
      if (!multi && list.length > 1) throw Error("single");
      if (op === "compare-pdf" && sources.length + list.length > 2)
        throw Error("pair");
      for (let file of list) {
        const id = crypto.randomUUID();
        if (
          file.size > 256 * 1024 * 1024 &&
          !confirm(
            t(
              "This file may exhaust browser memory. Continue?|Tệp lớn có thể làm đầy bộ nhớ. Tiếp tục?",
            ),
          )
        )
          throw Error("memory");
        if (images) {
          const c = await imageFile(file);
          c.width = c.height = 0;
          added.push({ file, id, url: URL.createObjectURL(file) });
          continue;
        }
        if (!(await file.slice(0, 1024).text()).includes("%PDF-"))
          throw Error("invalid");
        if (op === "unlock-pdf" || op === "repair-pdf") {
          added.push({ file, id });
          continue;
        }
        let doc;
        try {
          doc = await load(file);
        } catch (e) {
          if (!(e instanceof Error) || e.name !== "PasswordException") throw e;
          const password = prompt(
            t(
              "Encrypted PDF. Enter the password to open a temporary decrypted copy.|PDF mã hóa. Nhập mật khẩu để mở bản sao tạm thời.",
            ),
          );
          if (!password) throw Error("locked");
          const b = await run(
            {
              op: "unlock-pdf",
              files: [{ id, file }],
              o: { ...defaults, password },
            },
            new AbortController().signal,
          );
          file = new File([b], file.name, { type: "application/pdf" });
          doc = await load(file);
        }
        const source: Source = {
          file,
          id,
          doc,
          url: URL.createObjectURL(file),
        };
        added.push(source);
        source.forms = !!(await doc.getFieldObjects())?.size;
      }
      await prepare(added, op);
      if (!sources.length)
        rename(
          safe(list[0].name.replace(/\.[^.]+$/, "") + "-" + op.split("-")[0]),
        );
      replace([...sources, ...added], [...pages, ...listPages(added)]);
    } catch (e) {
      added.forEach(release);
      fail(message(e, t));
    } finally {
      status("");
    }
  }
  useEffect(() => {
    function paste(e: ClipboardEvent) {
      if (e.clipboardData?.files.length)
        void add(Array.from(e.clipboardData.files));
    }
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  });
  async function execute(extract = false) {
    const ctrl = new AbortController(),
      signal = ctrl.signal;
    controller.current = ctrl;
    working(true);
    fail("");
    status(t("Preparing…|Đang chuẩn bị…"));
    let verified: Source["doc"];
    try {
      if (
        op === "protect-pdf" &&
        (!o.password ||
          o.confirm !== o.password ||
          new TextEncoder().encode(o.password).length > 127)
      )
        throw Error("confirm");
      if (op === "unlock-pdf" && !o.password) throw Error("password");
      if (
        op === "workflows" &&
        !workflow.safeParse({ steps, version: 1 }).success
      )
        throw Error("workflow");
      if (
        (["redact-pdf", "workflows", "unlock-pdf"].includes(op) || o.flatten) &&
        !confirm(
          t(
            "Confirm these changes in a new file. Only proceed if you are authorized. The original stays unchanged.|Xác nhận thay đổi trong tệp mới nếu bạn có quyền. Tệp gốc không đổi.",
          ),
        )
      )
        return;
      const chosen = extract
        ? pages.filter((p) => selected.includes(p.id))
        : pages;
      const { processFile } = await import("@/engine/process");
      const file = await processFile({
        op,
        o,
        sources,
        pages: chosen,
        marks,
        fields,
        steps,
        name: filename,
        t,
        signal,
        report: (s) => {
          if (!signal.aborted) status(s);
        },
      });
      signal.throwIfAborted();
      if (!file.size) throw Error("empty");
      if (op === "fill-pdf") {
        const { inspect } = await import("@/engine/forms");
        if (o.flatten) {
          try {
            await inspect(file);
            throw Error("engine");
          } catch (e) {
            if (!(e instanceof Error) || e.message !== "noform") throw e;
          }
        } else {
          const completed = await inspect(file);
          if (
            fields.length !== completed.length ||
            fields.some(
              (field) =>
                !completed.some(
                  (item) =>
                    item.name === field.name && item.value === field.value,
                ),
            )
          )
            throw Error("engine");
        }
      }
      if (file.type === "application/pdf") {
        status(t("Validating PDF…|Đang kiểm tra PDF…"));
        if (op === "protect-pdf") {
          let locked = false;
          try {
            const test = await load(file);
            await test.loadingTask.destroy();
          } catch (e) {
            locked = e instanceof Error && e.name === "PasswordException";
          }
          if (!locked) throw Error("engine");
        }
        verified = await load(
          file,
          op === "protect-pdf" ? o.password : undefined,
        );
        if (compose && verified.numPages !== chosen.length)
          throw Error("engine");
        await verified.getPage(verified.numPages);
        if (op === "protect-pdf" || op === "unlock-pdf")
          set({ password: "", confirm: "" });
      }
      signal.throwIfAborted();
      const s = {
        file,
        id: crypto.randomUUID(),
        doc: verified,
        url: URL.createObjectURL(file),
        forms: !!(await verified?.getFieldObjects())?.size,
      };
      result.current = s;
      display(s);
      window.scrollTo(0, 0);
    } catch (e) {
      await verified?.loadingTask.destroy();
      if (!signal.aborted) fail(message(e, t));
    } finally {
      controller.current = null;
      working(false);
      status("");
    }
  }
  const common = { op, t, o, set, fail };
  const upload = (
    <input
      hidden
      ref={files}
      type="file"
      multiple={multi}
      accept={
        images
          ? "image/jpeg,image/png,image/bmp,image/webp,image/avif,image/heic"
          : ".pdf,application/pdf"
      }
      disabled={!ready || !!busy}
      onChange={(e) => {
        void add(Array.from(e.target.files || []));
        e.target.value = "";
      }}
    />
  );
  const start = !sources.length && !writing;
  const content =
    first?.doc && op === "reader" ? <Reader s={first} t={t} /> : null;
  return (
    <div
      className="workspace"
      data-ready={ready}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          hover(true);
        }
      }}
      onDragLeave={() => hover(false)}
      onDrop={(e) => {
        e.preventDefault();
        hover(false);
        void add(Array.from(e.dataTransfer.files));
      }}
    >
      <div className={"title " + (!start ? "compact" : "")}>
        <Icon size={36} color={color} />
        <h1>{t(name)}</h1>
        <p>{t(desc)}</p>
      </div>
      {upload}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {busy && (
        <div className="progress row" role="status">
          <LoaderCircle size={20} className="animate-spin" />
          {busy}
          {processing && (
            <button className="btn" onClick={() => controller.current?.abort()}>
              {t("Cancel|Hủy")}
            </button>
          )}
        </div>
      )}
      {output ? (
        <Result
          output={output}
          total={total}
          t={t}
          op={op}
          go={(target) => go(target, [output])}
          original={first}
          back={clearResult}
          reset={reset}
        />
      ) : (
        <div inert={!ready || !!busy}>
          {start && (
            <section className={"drop " + (drag ? "over" : "")}>
              <FileUp size={38} strokeWidth={1.5} />
              <Button
                disabled={!ready || !!busy}
                onClick={() => files.current?.click()}
              >
                {images
                  ? t("Choose images|Chọn ảnh")
                  : multi
                    ? t("Choose PDF files|Chọn tệp PDF")
                    : t("Choose PDF file|Chọn tệp PDF")}
              </Button>
              <p>{t("or drag and drop here|hoặc kéo thả vào đây")}</p>
              <small>{images ? "JPEG · PNG · BMP · WebP · AVIF" : "PDF"}</small>
            </section>
          )}
          {op === "workspace" && (
            <Local t={t} fail={fail} add={add} sources={sources} />
          )}
          {!start && (
            <>
              <div className="row wrap bar">
                <strong>{first?.file.name}</strong>
                {sources.length > 1 ? " + " + (sources.length - 1) : ""}
                {total > 0 && size(total)}
                {multi && (
                  <button onClick={() => files.current?.click()}>
                    <Plus />
                    {t("Add files|Thêm tệp")}
                  </button>
                )}
                <button onClick={reset}>{t("Start over|Làm lại")}</button>
                {first?.doc && (
                  <NextTool
                    t={t}
                    s={first}
                    go={(target) => go(target, sources)}
                    many={sources.length > 1}
                  />
                )}
              </div>
              {multi && (
                <Sort
                  cls="files"
                  ids={sources.map((s) => s.id)}
                  label={t("Move file|Di chuyển tệp")}
                  move={(a, b) => {
                    const list = arrayMove(sources, a, b);
                    replace(list, [
                      ...list.flatMap((s) =>
                        pages.filter((p) => p.src === s.id),
                      ),
                      ...pages.filter((p) => !p.src),
                    ]);
                  }}
                >
                  {(i) => {
                    const s = sources[i];
                    return (
                      <>
                        <span>
                          {s.file.name} · {size(s.file.size)}
                        </span>
                        {compose && (
                          <button
                            title={t("Rotate file|Xoay tệp")}
                            onClick={() =>
                              update(
                                pages.map((p) =>
                                  p.src === s.id
                                    ? { ...p, angle: rotate(p.angle) }
                                    : p,
                                ),
                              )
                            }
                          >
                            <RotateCw size={16} />
                          </button>
                        )}
                        <button
                          title={t("Remove file|Gỡ tệp")}
                          onClick={() =>
                            sources.length === 1
                              ? reset()
                              : replace(
                                  sources.filter((f) => f !== s),
                                  pages.filter((p) => p.src !== s.id),
                                )
                          }
                        >
                          <X size={16} />
                        </button>
                      </>
                    );
                  }}
                </Sort>
              )}
              {content}
              {op === "compare-pdf" && (
                <Compare t={t} sources={sources} key={revision} />
              )}
              {op === "markdown-to-pdf" && <Markdown {...common} />}

              {!["reader", "compare-pdf", "markdown-to-pdf"].includes(op) && (
                <div className={"layout " + (op === "workspace" ? "solo" : "")}>
                  <div className="desk">
                    {op === "text-to-pdf" ? (
                      <textarea
                        aria-label={t("Text|Văn bản")}
                        rows={22}
                        placeholder={t(
                          "Start typing or paste your text…|Nhập hoặc dán văn bản…",
                        )}
                        value={o.content}
                        onChange={(e) => set({ content: e.target.value })}
                      />
                    ) : editing ? (
                      <Editor {...common} s={first} marks={marks} draw={draw} />
                    ) : op === "workflows" ? (
                      <Builder {...{ t, steps, configure, fail }} />
                    ) : !first?.doc && !images ? (
                      <div className="empty">
                        <Icon color={color} size={48} />
                        {first?.file.name}
                      </div>
                    ) : (
                      <Pages
                        key={revision}
                        {...{
                          sources,
                          pages,
                          update,
                          op,
                          t,
                          o,
                          set,
                          selected,
                          select,
                        }}
                      />
                    )}
                  </div>
                  {op !== "workspace" && (
                    <form
                      className="panel settings"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void execute();
                      }}
                    >
                      <h2>{t("Export settings|Cài đặt xuất")}</h2>
                      {meta && <pre>{meta}</pre>}
                      <Settings {...common} fields={fields} adjust={adjust} />
                      <label>
                        {t("Output name|Tên tệp xuất")}
                        <input
                          required
                          value={filename}
                          onChange={(e) => rename(e.target.value)}
                        />
                      </label>
                      <Button disabled={!!busy} type="submit">
                        {t(name)}
                      </Button>
                      {compose && !!selected.length && (
                        <button
                          className="btn"
                          type="button"
                          onClick={() => execute(true)}
                        >
                          {t("Extract selected|Trích xuất trang chọn")} (
                          {selected.length})
                        </button>
                      )}
                      <small>
                        {t(
                          "Modifying a PDF can invalidate existing digital signatures.|Thay đổi PDF có thể vô hiệu chữ ký số hiện có.",
                        )}
                      </small>
                    </form>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
      <div className="privacy row">
        <ShieldCheck size={17} />
        {t(
          "Your documents never leave your device.|Tài liệu luôn ở trên thiết bị của bạn.",
        )}
      </div>
      {start && (
        <div className="related">
          <Link href={href(vi, "docs")}>{t("How it works|Hướng dẫn")}</Link> ·{" "}
          <Link href={href(vi, "tools")}>{t("All tools|Tất cả công cụ")}</Link>
        </div>
      )}
    </div>
  );
}

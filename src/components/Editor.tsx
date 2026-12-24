import { useEffect, useRef, useState } from "react";
import { Undo2, Redo2, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import type { Mark, Source } from "@/engine/model";
import { dataImage, paint } from "@/engine/paint";
import type { Controls } from "./Settings";
import PageView from "./PageView";
const kinds: Record<string, string> = {
  select: "Select|Chọn",
  text: "Text|Văn bản",
  pen: "Draw|Vẽ",
  signature: "Type signature|Nhập chữ ký",
  highlight: "Highlight|Tô sáng",
  underline: "Underline|Gạch dưới",
  strike: "Strike|Gạch ngang",
  rect: "Rectangle|Chữ nhật",
  circle: "Ellipse|Elip",
  line: "Line|Đường",
  arrow: "Arrow|Mũi tên",
  note: "Note|Ghi chú",
  image: "Image|Ảnh",
  redact: "Redact|Che",
};
const bound = (x: number, max = 1) => Math.min(max, Math.max(0, x));
type Props = Controls & { s: Source; marks: Mark[]; draw: (m: Mark[]) => void };
export default function Editor({ op, t, s, marks, draw, fail }: Props) {
  const doc = s.doc!,
    redact = op === "redact-pdf",
    sign = op === "sign-pdf";
  const [n, page] = useState(1),
    [kind, tool] = useState(
      redact
        ? "redact"
        : sign
          ? "signature"
          : op === "annotate-pdf"
            ? "highlight"
            : "text",
    );
  const [selected, select] = useState(""),
    [past, history] = useState<Mark[][]>([]),
    [future, redo] = useState<Mark[][]>([]),
    [text, type] = useState(""),
    [url, image] = useState(""),
    [color, ink] = useState("#182c49"),
    [line, stroke] = useState(2),
    [font, family] = useState(sign ? "cursive" : "Arial"),
    [opacity, alpha] = useState(100),
    [fill, bg] = useState(""),
    [angle, turn] = useState(0),
    [width, resize] = useState(580),
    [zoom, scale] = useState(1);
  const canvas = useRef<HTMLCanvasElement>(null),
    stage = useRef<HTMLDivElement>(null),
    action = useRef<{ x: number; y: number; base: Mark; mode: string }>(null);
  const current = marks.find((m) => m.id === selected && m.n === n),
    visible = marks.filter((m) => m.n === n);
  function remember() {
    history([...past.slice(-29), marks]);
    redo([]);
  }
  function replace(m: Mark) {
    draw([...marks.filter((x) => x.id !== m.id), m]);
  }
  function edit(values: Partial<Mark>) {
    if (current) {
      remember();
      replace({ ...current, ...values });
    }
  }
  function pick(m: Mark) {
    select(m.id);
    type(m.text);
    family(m.font);
    ink(m.color);
    alpha(m.opacity);
    turn(m.angle);
    stroke(m.line);
    bg(m.fill);
  }
  function remove() {
    if (!current) return;
    remember();
    draw(marks.filter((m) => m !== current));
    select("");
  }
  useEffect(() => {
    const ro = new ResizeObserver(([entry]) =>
      resize(Math.max(170, Math.min(760, entry.contentRect.width - 16))),
    );
    ro.observe(stage.current!);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    let active = true;
    doc.getPage(n).then(async (p) => {
      const v = p.getViewport({ scale: 1 }),
        k = 1600 / Math.max(v.height, v.width);
      const c = document.createElement("canvas");
      c.width = v.width * k;
      c.height = v.height * k;
      await paint(
        c.getContext("2d")!,
        marks.filter((m) => m.n === n),
        redact,
      );
      if (active && canvas.current) {
        const target = canvas.current;
        target.width = c.width;
        target.height = c.height;
        target.getContext("2d")!.drawImage(c, 0, 0);
      }
      c.width = c.height = 0;
    });
    return () => {
      active = false;
    };
  }, [doc, n, marks, redact]);
  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return [
      bound((e.clientX - r.left) / r.width),
      bound((e.clientY - r.top) / r.height),
    ];
  }
  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!e.isPrimary) return;
    const [x, y] = point(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    const hit = [...visible]
      .reverse()
      .find((m) => x >= m.x && x <= m.x + m.w && y >= m.y && y <= m.y + m.h);
    if (kind === "select") {
      if (!hit) {
        select("");
        return;
      }
      remember();
      pick(hit);
      action.current = { x, y, base: hit, mode: "move" };
      return;
    }
    if (
      (kind === "image" && !url) ||
      (["text", "note", "signature"].includes(kind) && !text.trim())
    ) {
      fail(
        t("Enter text or choose an image first.|Nhập chữ hoặc chọn ảnh trước."),
      );
      return;
    }
    fail("");
    remember();
    const w = kind === "pen" ? 1 : kind === "signature" ? 0.36 : 0.24,
      h =
        kind === "pen"
          ? 1
          : kind === "highlight"
            ? 0.028
            : kind === "image"
              ? 0.15
              : 0.058;
    const m: Mark = {
      id: crypto.randomUUID(),
      kind,
      n,
      text,
      font,
      color: kind === "highlight" ? "#ffdf24" : color,
      fill,
      line,
      opacity: kind === "highlight" ? 38 : opacity,
      angle: 0,
      x: Math.min(x, 1 - w),
      y: Math.min(y, 1 - h),
      w,
      h,
      image: kind === "image" ? url : undefined,
      points: kind === "pen" ? [[x, y]] : undefined,
    };
    action.current = { x, y, base: m, mode: "create" };
    select(m.id);
    replace(m);
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    const a = action.current;
    if (!a || !e.isPrimary) return;
    const [x, y] = point(e),
      m = a.base;
    if (a.mode === "move")
      replace({
        ...m,
        x: bound(m.x + x - a.x, 1 - m.w),
        y: bound(m.y + y - a.y, 1 - m.h),
      });
    else if (m.points) {
      const points = [...m.points, [x, y]];
      a.base = { ...m, points };
      replace(a.base);
    } else if (Math.abs(x - a.x) + Math.abs(y - a.y) > 0.008)
      replace({
        ...m,
        x: Math.min(a.x, x),
        y: Math.min(a.y, y),
        w: Math.max(0.002, Math.abs(x - a.x)),
        h: Math.max(0.002, Math.abs(y - a.y)),
      });
  }
  function up() {
    const a = action.current;
    action.current = null;
    if (!a) return;
    if (a.base.points && a.mode === "create") {
      const points = a.base.points,
        x = Math.min(...points.map((p) => p[0])),
        y = Math.min(...points.map((p) => p[1])),
        w = Math.max(0.003, ...points.map((p) => p[0] - x)),
        h = Math.max(0.003, ...points.map((p) => p[1] - y));
      replace({
        ...a.base,
        x,
        y,
        w,
        h,
        points: points.map((p) => [(p[0] - x) / w, (p[1] - y) / h]),
      });
    }
  }
  const props = current?.kind || kind;
  const [stored, saved] = useState(false);
  useEffect(() => {
    if (sign)
      try {
        const has = !!localStorage.getItem("dux-signature");
        queueMicrotask(() => saved(has));
      } catch {}
  }, [sign]);
  async function saveSignature() {
    if (
      !current ||
      !confirm(
        t(
          "Save this visual signature unencrypted in this browser? Anyone using this profile can reuse it.|Lưu chữ ký hình ảnh không mã hóa trên trình duyệt? Người dùng chung hồ sơ có thể sử dụng.",
        ),
      )
    )
      return;
    const c = document.createElement("canvas");
    c.width = 720;
    c.height = 300;
    try {
      await paint(c.getContext("2d")!, [
        { ...current, x: 0.025, y: 0.05, w: 0.95, h: 0.9, angle: 0 },
      ]);
      localStorage.setItem("dux-signature", c.toDataURL());
      saved(true);
    } catch {
      fail(t("Unable to save signature.|Không lưu được chữ ký."));
    } finally {
      c.width = c.height = 0;
    }
  }
  const buttons = redact
    ? ["select", "redact"]
    : sign
      ? ["select", "signature", "pen", "image", "text"]
      : Object.keys(kinds).filter((k) => k !== "redact");
  return (
    <section
      className="editor"
      tabIndex={0}
      onKeyDown={(e) => {
        if (
          e.key === "Delete" &&
          !(e.target as HTMLElement).matches("input,textarea")
        )
          remove();
      }}
    >
      <p>
        {redact
          ? t(
              "Permanent raster export. Every page is rebuilt as a PNG. Text, attachments, forms, layers and links are discarded. Drag over each sensitive region, then review the entire result.|Xuất ảnh vĩnh viễn. Mọi trang được dựng lại từ PNG, bỏ văn bản, tệp đính kèm, biểu mẫu, lớp và liên kết. Kéo để che rồi kiểm tra toàn bộ kết quả.",
            )
          : sign
            ? t(
                "Visual signature only. No certificate or identity verification. Type a name or initials, draw, or choose a transparent PNG.|Chỉ là chữ ký hình ảnh, không chứng thư hay xác thực danh tính. Nhập tên, vẽ hoặc chọn PNG trong suốt.",
              )
            : t(
                "Add overlays. The original text remains unchanged and recoverable. Drag on the page to place a mark.|Thêm lớp chú thích. Văn bản gốc vẫn còn và có thể khôi phục. Kéo trên trang để đặt.",
              )}
      </p>
      <div className="bar row wrap">
        {buttons.map((k) => (
          <button
            key={k}
            className={kind === k ? "active" : ""}
            onClick={() => {
              tool(k);
              select("");
              turn(0);
              if (k === "signature") family("cursive");
            }}
          >
            {t(kinds[k])}
          </button>
        ))}
        <button
          title={t("Undo|Hoàn tác")}
          disabled={!past.length}
          onClick={() => {
            redo([marks, ...future]);
            draw(past.at(-1)!);
            history(past.slice(0, -1));
            select("");
          }}
        >
          <Undo2 />
        </button>
        <button
          title={t("Redo|Làm lại")}
          disabled={!future.length}
          onClick={() => {
            history([...past, marks]);
            draw(future[0]);
            redo(future.slice(1));
            select("");
          }}
        >
          <Redo2 />
        </button>
        <button title={t("Delete|Xóa")} disabled={!current} onClick={remove}>
          <Trash2 />
        </button>
      </div>
      {sign && (
        <div className="bar row wrap">
          {current && (
            <button onClick={saveSignature}>
              {t("Save signature on device|Lưu chữ ký trên thiết bị")}
            </button>
          )}
          {stored && (
            <>
              <button
                onClick={() => {
                  const data = localStorage.getItem("dux-signature");
                  if (data?.startsWith("data:image/png;base64,")) {
                    image(data);
                    tool("image");
                    select("");
                  }
                }}
              >
                {t("Use saved signature|Dùng chữ ký đã lưu")}
              </button>
              <button
                onClick={() => {
                  if (
                    confirm(t("Delete saved signature?|Xóa chữ ký đã lưu?"))
                  ) {
                    localStorage.removeItem("dux-signature");
                    saved(false);
                  }
                }}
              >
                {t("Forget signature|Xóa chữ ký")}
              </button>
            </>
          )}
        </div>
      )}
      <div className="editBody">
        <aside>
          {Array.from({ length: doc.numPages }, (_, i) => (
            <button
              key={i}
              className={i + 1 === n ? "focusPage" : ""}
              onClick={() => {
                page(i + 1);
                select("");
              }}
            >
              <PageView doc={doc} n={i + 1} width={68} />
              {i + 1}
            </button>
          ))}
        </aside>
        <div className="editStage" tabIndex={0} ref={stage}>
          <PageView doc={doc} n={n} width={width * zoom}>
            <canvas
              ref={canvas}
              aria-label={t("Drawing area|Vùng vẽ")}
              className="overlay draw"
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
            />
            {current && (
              <i
                style={{
                  position: "absolute",
                  pointerEvents: "none",
                  outline: "1px dashed #4484ef",
                  left: current.x * 100 + "%",
                  top: current.y * 100 + "%",
                  width: current.w * 100 + "%",
                  height: current.h * 100 + "%",
                  transform: "rotate(" + current.angle + "deg)",
                }}
              />
            )}
          </PageView>
        </div>
        <div className="properties panel">
          <strong>{t(kinds[props])}</strong>
          {["text", "note", "signature"].includes(props) && (
            <>
              <textarea
                placeholder={t("Enter text|Nhập chữ")}
                value={text}
                onChange={(e) => {
                  type(e.target.value);
                  edit({ text: e.target.value });
                }}
              />
              <select
                aria-label="Font"
                value={font}
                onChange={(e) => {
                  family(e.target.value);
                  edit({ font: e.target.value });
                }}
              >
                {["Arial", "Georgia", "cursive", "monospace"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              {sign && (
                <button
                  className="btn"
                  onClick={() => {
                    const value = new Date().toLocaleDateString();
                    type(value);
                    edit({ text: value });
                  }}
                >
                  {t("Today|Hôm nay")}
                </button>
              )}
            </>
          )}
          {props === "image" && (
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f)
                  try {
                    const value = await dataImage(f);
                    image(value);
                    edit({ image: value });
                  } catch {
                    fail(t("Invalid image|Ảnh lỗi"));
                  }
              }}
            />
          )}
          {!redact && (
            <>
              {props !== "image" && (
                <label>
                  {t("Color|Màu")}
                  <input
                    type="color"
                    value={current?.color || color}
                    onChange={(e) => {
                      ink(e.target.value);
                      edit({ color: e.target.value });
                    }}
                  />
                </label>
              )}
              {["rect", "circle"].includes(props) && (
                <label>
                  {t("Fill|Tô màu")}
                  <input
                    type="color"
                    value={fill || "#ffffff"}
                    onChange={(e) => {
                      bg(e.target.value);
                      edit({ fill: e.target.value });
                    }}
                  />
                </label>
              )}
              {[
                "pen",
                "circle",
                "rect",
                "line",
                "arrow",
                "underline",
                "strike",
              ].includes(props) && (
                <label>
                  {t("Stroke|Nét")}
                  <input
                    type="range"
                    min={1}
                    max={18}
                    value={line}
                    onChange={(e) => {
                      stroke(+e.target.value);
                      edit({ line: +e.target.value });
                    }}
                  />
                </label>
              )}
              <label>
                {t("Opacity|Độ đậm")}
                <input
                  type="range"
                  min={1}
                  max={100}
                  value={current?.opacity ?? opacity}
                  onChange={(e) => {
                    alpha(+e.target.value);
                    edit({ opacity: +e.target.value });
                  }}
                />
              </label>
              {current && (
                <label>
                  {t("Rotation|Góc xoay")} {angle}°
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={angle}
                    onChange={(e) => {
                      turn(+e.target.value);
                      edit({ angle: +e.target.value });
                    }}
                  />
                </label>
              )}
            </>
          )}
          {current &&
            (["x", "y", "w", "h"] as const).map((key, i) => (
              <label key={key}>
                {t(["X", "Y", "Width|Rộng", "Height|Cao"][i])}
                <input
                  type="range"
                  step=".001"
                  min={i < 2 ? 0 : 0.002}
                  max={1 - current[(["w", "h", "x", "y"] as const)[i]]}
                  value={current[key]}
                  onChange={(e) => edit({ [key]: +e.target.value })}
                />
              </label>
            ))}
          {kind !== "select" && (
            <small>
              {t(
                "Click or drag on the page to place.|Bấm hoặc kéo trên trang để đặt.",
              )}
            </small>
          )}
        </div>
      </div>
      <div className="row bar wrap">
        <button title="←" disabled={n === 1} onClick={() => page(n - 1)}>
          <ChevronLeft />
        </button>
        {n} / {doc.numPages}
        <button
          title="→"
          disabled={n === doc.numPages}
          onClick={() => page(n + 1)}
        >
          <ChevronRight />
        </button>
        <button onClick={() => scale(Math.max(0.5, zoom - 0.25))}>−</button>
        {zoom * 100}%
        <button onClick={() => scale(Math.min(3, zoom + 0.25))}>+</button> ·{" "}
        {visible.length} {t("marks|dấu")}
      </div>
    </section>
  );
}

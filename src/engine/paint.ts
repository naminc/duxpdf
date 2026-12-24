import { type Mark, type Options, roman, guard } from "./model";
export async function imageFile(file: Blob) {
  const bytes = new Uint8Array(await file.slice(0, 32).arrayBuffer()),
    head = String.fromCharCode(...bytes);
  if (!(
    head.startsWith("\xff\xd8\xff") ||
    head.startsWith("\x89PNG\r\n\x1a\n") ||
    head.startsWith("BM") ||
    head.slice(8, 12) === "WEBP" ||
    head.slice(4, 8) === "ftyp"
  ))
    throw Error("image");
  const img = await createImageBitmap(file).catch(() => {
    throw Error("image");
  });
  try {
    guard(img.width, img.height);
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    c.getContext("2d")!.drawImage(img, 0, 0);
    return c;
  } finally {
    img.close();
  }
}
export async function dataImage(file: File) {
  const c = await imageFile(file);
  try {
    return c.toDataURL();
  } finally {
    c.width = c.height = 0;
  }
}
async function bitmap(url: string) {
  if (!url.startsWith("data:image/png;base64,")) throw Error("image");
  const i = new Image();
  i.src = url;
  await i.decode();
  return i;
}
export function stamp(
  op: string,
  o: Options,
  n: number,
  total: number,
  width: number,
  height: number,
): Mark[] {
  const number = op === "page-numbers",
    idx = o.start + n - 1,
    text = number
      ? o.template
          .replaceAll("{n}", o.roman ? roman(idx) : String(idx))
          .replaceAll("{total}", String(total))
      : o.content;
  const h = o.fontSize / height,
    w = Math.min(
      0.98,
      (o.stamp
        ? o.fontSize * 3
        : Math.max(1, text.length) * o.fontSize * 0.62) / width,
    );
  const m = (o.margin * 72) / 25.4,
    x = o.position.endsWith("left")
      ? m / width
      : o.position.endsWith("right")
        ? 1 - m / width - w
        : (1 - w) / 2,
    y = o.position.startsWith("top")
      ? m / height
      : o.position.startsWith("bottom")
        ? 1 - m / height - h
        : (1 - h) / 2;
  const mark: Mark = {
    id: "stamp",
    n,
    x,
    y,
    w,
    h,
    kind: o.stamp ? "image" : "text",
    text,
    color: o.color,
    fill: "",
    opacity: number ? 100 : o.opacity,
    angle: number ? 0 : o.angle,
    line: 2,
    font: "Arial",
    image: o.stamp,
  };
  return !number && o.repeat
    ? Array.from({ length: 9 }, (_, k) => ({
        ...mark,
        w: Math.min(w, 0.29),
        x: ((k % 3) + 0.5) / 3 - Math.min(w, 0.29) / 2,
        y: (Math.floor(k / 3) + 0.5) / 3 - h / 2,
      }))
    : [mark];
}
export async function paint(
  ctx: CanvasRenderingContext2D,
  marks: Mark[],
  redact = false,
) {
  const { width: W, height: H } = ctx.canvas;
  for (const m of marks) {
    const x = m.x * W,
      y = m.y * H,
      w = m.w * W,
      h = m.h * H;
    if (redact) {
      ctx.fillStyle = "#000";
      ctx.fillRect(
        Math.floor(x),
        Math.floor(y),
        Math.ceil(w) + 1,
        Math.ceil(h) + 1,
      );
      continue;
    }
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate((m.angle * Math.PI) / 180);
    ctx.translate(-w / 2, -h / 2);
    ctx.lineWidth = (m.line * W) / 600;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = m.opacity / 100;
    ctx.strokeStyle = m.color;
    ctx.fillStyle = m.color;
    switch (m.kind) {
      case "image":
        if (m.image) ctx.drawImage(await bitmap(m.image), 0, 0, w, h);
        break;
      case "text":
      case "note":
      case "signature": {
        if (m.kind === "note") {
          ctx.fillStyle = "#ffed91";
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = m.color;
        }
        const lines = m.text.split("\n"),
          sz = h / lines.length;
        ctx.font =
          (m.kind === "signature" ? "italic " : "") +
          sz * 0.92 +
          "px " +
          m.font;
        ctx.textBaseline = "middle";
        ctx.textAlign = "center";
        lines.forEach((l, i) => ctx.fillText(l, w / 2, sz * (i + 0.5), w));
        break;
      }
      case "highlight":
        ctx.fillRect(0, 0, w, h);
        break;
      case "pen":
        ctx.beginPath();
        m.points?.forEach(([a, b], i) =>
          i ? ctx.lineTo(a * w, b * h) : ctx.moveTo(a * w, b * h),
        );
        ctx.stroke();
        break;
      case "circle":
      case "rect":
        ctx.beginPath();
        if (m.kind === "circle")
          ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        else ctx.rect(0, 0, w, h);
        if (m.fill) {
          ctx.fillStyle = m.fill;
          ctx.fill();
        }
        ctx.stroke();
        break;
      default: {
        const ey = m.kind === "underline" ? h : m.kind === "strike" ? h / 2 : h,
          sy = ["underline", "strike"].includes(m.kind) ? ey : 0;
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(w, ey);
        if (m.kind === "arrow") {
          const a = Math.atan2(h, w);
          for (const dir of [-0.45, 0.45]) {
            ctx.moveTo(w, h);
            ctx.lineTo(
              w - Math.cos(a + dir) * W * 0.025,
              h - Math.sin(a + dir) * W * 0.025,
            );
          }
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

import type { Op, T } from "@/lib/tools";
import { papers, type Options, type Field } from "@/engine/model";
import { dataImage } from "@/engine/paint";
export type Controls = {
  op: Op;
  t: T;
  o: Options;
  set: (v: Partial<Options>) => void;
  fail: (e: string) => void;
};
export default function Settings({
  op,
  t,
  o,
  set,
  fail,
  fields,
  adjust,
}: { fields: Field[]; adjust: (v: Field[]) => void } & Controls) {
  const pick = (key: keyof Options, label: string, values: string[]) => (
    <label>
      {t(label)}
      <select
        value={String(o[key])}
        onChange={(e) => {
          const value = e.target.value;
          set({
            [key]: typeof o[key] === "number" ? Number(value) : value,
            ...(key === "preset"
              ? {
                  quality: value === "maximum" ? 50 : 82,
                  dpi: value === "maximum" ? 96 : 144,
                }
              : {}),
          });
        }}
      >
        {values.map((s) => {
          const [value, l] = s.split("~");
          return (
            <option key={value} value={value}>
              {t(l || value)}
            </option>
          );
        })}
      </select>
    </label>
  );
  const field = (
    key: keyof Options,
    label: string,
    min?: number,
    max?: number,
    type = typeof o[key] === "number" ? "number" : "text",
    step = 1,
  ) => (
    <label>
      {t(label)}
      <input
        type={type}
        autoComplete={type === "password" ? "new-password" : "off"}
        min={min}
        max={max}
        step={step}
        value={String(o[key])}
        onChange={(e) =>
          set({
            [key]: type === "number" ? Number(e.target.value) : e.target.value,
          })
        }
      />
    </label>
  );
  const check = (key: keyof Options, label: string) => (
    <label className="check">
      <input
        type="checkbox"
        checked={!!o[key]}
        onChange={(e) => set({ [key]: e.target.checked })}
      />
      {t(label)}
    </label>
  );
  const range = (
    <label>
      {t("Pages|Trang")}
      <input
        placeholder={t("All · e.g. 1,3-5|Tất cả · VD 1,3-5")}
        value={o.range}
        onChange={(e) => set({ range: e.target.value })}
      />
    </label>
  );
  const dpi = field("dpi", "DPI", 36, 600),
    quality = field("quality", "Quality (%)|Chất lượng (%)", 1, 100),
    color = field("color", "Color|Màu", 0, 0, "color"),
    font = field("fontSize", "Font size (pt)|Cỡ chữ (pt)", 5, 240),
    margin = field("margin", "Margin (mm)|Lề (mm)", 0, 500),
    family = pick("family", "Font|Phông chữ", ["NotoSans", "NotoSerif"]);
  const paper = (
    <>
      {pick("paper", "Paper|Khổ giấy", [
        ...Object.keys(papers),
        "custom~Custom|Tùy chỉnh",
      ])}
      {o.paper === "custom" && (
        <div className="pair">
          {field("width", "Width (mm)|Rộng (mm)", 1, 5080)}
          {field("height", "Height (mm)|Cao (mm)", 1, 5080)}
        </div>
      )}
      {margin}
      {check("landscape", "Landscape|Nằm ngang")}
    </>
  );
  switch (op) {
    case "merge-pdf":
    case "organize-pdf":
      return (
        <small>
          {t(
            "Drag the handles to reorder. Interactive forms must be flattened first. Bookmarks and links may be lost.|Kéo tay cầm để sắp xếp. Cần làm phẳng biểu mẫu trước. Có thể mất dấu trang và liên kết.",
          )}
        </small>
      );
    case "split-pdf":
      return (
        <>
          {pick("mode", "Split by|Cách tách", [
            "selected~Selected pages|Trang đã chọn",
            "groups~Page groups|Nhóm trang",
            "each~Every page|Từng trang",
            "every~Every N pages|Mỗi N trang",
            "odd~Odd pages|Trang lẻ",
            "even~Even pages|Trang chẵn",
          ])}
          {o.mode === "every" && field("count", "N", 1, 999999)}
          {["selected", "groups"].includes(o.mode) && range}
          {o.mode === "groups" && (
            <small>
              {t(
                "Separate groups with a semicolon, e.g. 1-2;3,5|Ngăn nhóm bằng dấu chấm phẩy, VD 1-2;3,5",
              )}
            </small>
          )}
        </>
      );
    case "rotate-pdf":
      return (
        <>
          {range}
          {pick("angle", "Clockwise|Theo chiều kim đồng hồ", [
            "90",
            "180",
            "270",
          ])}
        </>
      );
    case "pdf-to-image":
      return (
        <>
          {range}
          {pick("format", "Format|Định dạng", [
            "png~PNG",
            "jpeg~JPEG",
            "webp~WebP",
          ])}
          {dpi}
          {o.format !== "png" && quality}
          {o.format !== "jpeg" &&
            check("transparent", "Transparent background|Nền trong suốt")}
        </>
      );
    case "image-to-pdf":
      return (
        <>
          {paper}
          {pick("fit", "Fit|Cách đặt", [
            "contain~Keep proportions|Giữ tỷ lệ",
            "stretch~Stretch|Kéo giãn",
          ])}
          {pick("per", "Images per page|Ảnh mỗi trang", ["1", "2", "4"])}
          {field("bg", "Background|Màu nền", 0, 0, "color")}
          {quality}
          <small>
            {t(
              "Use 100% for PNG transparency.|Chọn 100% để giữ độ trong suốt PNG.",
            )}
          </small>
        </>
      );
    case "resize-pdf":
      return (
        <>
          {paper}
          <small>
            {t(
              "Centers content and preserves proportions. Links and annotations may be lost.|Căn giữa và giữ tỷ lệ. Liên kết và chú thích có thể bị mất.",
            )}
          </small>
        </>
      );
    case "crop-pdf":
      return (
        <>
          {range}
          <div className="pair">
            {field("top", "Top %|Trên %", 0, 99)}
            {field("bottom", "Bottom %|Dưới %", 0, 99)}
            {field("left", "Left %|Trái %", 0, 99)}
            {field("right", "Right %|Phải %", 0, 99)}
          </div>
          <small>
            {t(
              "Drag on a page to set the crop. The original content remains recoverable.|Kéo trên trang để chọn vùng cắt. Dữ liệu gốc vẫn có thể khôi phục.",
            )}
          </small>
        </>
      );
    case "pdf-to-text":
      return (
        <>
          {range}
          {pick("format", "Format|Định dạng", [
            "txt~TXT",
            "md~Markdown",
            "json~JSON",
          ])}
          <small>
            {t(
              "Columns and tables may change reading order.|Thứ tự văn bản trong bảng và cột có thể thay đổi.",
            )}
          </small>
        </>
      );
    case "ocr-pdf":
      return (
        <>
          {range}
          {pick("lang", "Language|Ngôn ngữ", [
            "eng~English",
            "vie~Tiếng Việt",
            "eng+vie~English + Tiếng Việt",
          ])}
          {dpi}
          {check("gray", "Grayscale|Thang xám")}
          {field("contrast", "Contrast %|Tương phản %", 10, 300)}
          <small>
            {t(
              "The first run downloads a local model. Speed depends on your device. Check recognition carefully, especially handwriting. Output is editable TXT.|Lần đầu cần tải mô hình. Tốc độ tùy thiết bị. Kiểm tra kỹ kết quả, đặc biệt chữ viết tay. Xuất TXT có thể sửa.",
            )}
          </small>
        </>
      );
    case "text-to-pdf":
      return (
        <>
          {paper}
          {family}
          <div className="pair">
            {font}
            {field("spacing", "Line spacing|Giãn dòng", 1, 4, "number", 0.1)}
          </div>
          {pick("align", "Align|Căn lề", [
            "left~Left|Trái",
            "center~Center|Giữa",
            "right~Right|Phải",
          ])}
          {field("header", "Header|Đầu trang")}
          {field("footer", "Footer · {n}|Chân trang · {n}")}
        </>
      );
    case "protect-pdf":
      return (
        <>
          {field("password", "Open password|Mật khẩu mở", 0, 0, "password")}
          {field(
            "confirm",
            "Confirm password|Nhập lại mật khẩu",
            0,
            0,
            "password",
          )}
          {check(
            "restrict",
            "Restrict printing, editing and copying|Hạn chế in, sửa và sao chép",
          )}
          <small>
            {t(
              "AES-256. Viewer permissions depend on the reader and cannot guarantee access control. With restrictions, an unsaved random owner password is used.|AES-256. Hạn chế tùy trình đọc và không đảm bảo kiểm soát truy cập. Khi hạn chế, mật khẩu chủ ngẫu nhiên sẽ không được lưu.",
            )}
          </small>
        </>
      );
    case "unlock-pdf":
      return (
        <>
          {field(
            "password",
            "Current password|Mật khẩu hiện tại",
            0,
            0,
            "password",
          )}
          <small>
            {t(
              "Only unlock documents you are authorized to modify.|Chỉ mở khóa tài liệu bạn có quyền chỉnh sửa.",
            )}
          </small>
        </>
      );
    case "compress-pdf":
      return (
        <>
          {pick("preset", "Compression|Chế độ nén", [
            "lossless~Lossless · structure|Không mất dữ liệu · cấu trúc",
            "recommended~Recommended · images|Đề xuất · nén ảnh",
            "maximum~Maximum · raster|Tối đa · ảnh hóa",
            "custom~Custom · raster|Tùy chỉnh · ảnh hóa",
          ])}
          {o.preset !== "lossless" && quality}
          {["maximum", "custom"].includes(o.preset) && (
            <>
              {dpi}
              <p>
                {t(
                  "All pages become JPEG images. Searchable text, links, vectors and annotations lose interactivity.|Mọi trang sẽ thành ảnh JPEG. Mất khả năng tìm kiếm, liên kết và đồ họa vector.",
                )}
              </p>
            </>
          )}
        </>
      );
    case "page-numbers":
    case "watermark-pdf":
      return (
        <>
          {range}
          {op === "page-numbers" ? (
            <>
              {field("start", "Start at|Bắt đầu từ", 1, 999999)}
              {field(
                "template",
                "Format · {n}, {total}|Định dạng · {n}, {total}",
              )}
              {check("roman", "Roman numerals|Số La Mã")}
            </>
          ) : (
            <>
              {!o.stamp && field("content", "Watermark|Nội dung")}
              {o.stamp ? (
                <button type="button" onClick={() => set({ stamp: "" })}>
                  {t("Remove image|Xóa ảnh")}
                </button>
              ) : (
                <label>
                  {t("Or choose an image|Hoặc chọn ảnh")}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f)
                        try {
                          set({ stamp: await dataImage(f) });
                        } catch {
                          fail(t("Invalid image|Ảnh không hợp lệ"));
                        }
                    }}
                  />
                </label>
              )}
              <div className="pair">
                {field("opacity", "Opacity %|Độ đậm %", 1, 100)}
                {field("angle", "Rotation °|Góc xoay °", -360, 360)}
              </div>
              {check("repeat", "Repeat|Lặp lại")}
            </>
          )}
          {!o.repeat &&
            pick("position", "Position|Vị trí", [
              "top left~Top left|Trên trái",
              "top center~Top center|Trên giữa",
              "top right~Top right|Trên phải",
              "middle center~Center|Giữa",
              "bottom left~Bottom left|Dưới trái",
              "bottom center~Bottom center|Dưới giữa",
              "bottom right~Bottom right|Dưới phải",
            ])}
          <div className="pair">
            {font}
            {!o.stamp && color}
          </div>
          {!o.repeat && margin}
        </>
      );
    case "remove-metadata":
      return (
        <small>
          {t(
            "Clears Info and supported XMP references. Comments, hidden layers, attachments and other private content may remain.|Xóa Info và tham chiếu XMP được hỗ trợ. Bình luận, lớp ẩn, tệp đính kèm và nội dung riêng tư có thể còn lại.",
          )}
        </small>
      );
    case "fill-pdf":
      return (
        <>
          {fields.map((f, i) => {
            const update = (value: string | boolean) =>
              adjust(fields.map((v, k) => (k === i ? { ...v, value } : v)));
            return (
              <label key={f.name}>
                {f.name} · {f.type}
                {typeof f.value === "boolean" ? (
                  <input
                    type="checkbox"
                    disabled={f.readonly}
                    checked={f.value}
                    onChange={(e) => update(e.target.checked)}
                  />
                ) : f.options ? (
                  <select
                    disabled={f.readonly}
                    value={f.value}
                    onChange={(e) => update(e.target.value)}
                  >
                    {!f.value && <option />}
                    {f.options.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    disabled={f.readonly}
                    value={f.value}
                    onChange={(e) => update(e.target.value)}
                  />
                )}
              </label>
            );
          })}
          {check("flatten", "Flatten form fields|Làm phẳng biểu mẫu")}
        </>
      );
    case "repair-pdf":
      return (
        <small>
          {t(
            "Best effort. qpdf tries to reconstruct damaged cross-references. Missing objects and encrypted data may be unrecoverable.|qpdf thử dựng lại tham chiếu bị lỗi. Đối tượng bị mất và dữ liệu mã hóa có thể không khôi phục được.",
          )}
        </small>
      );
    default:
      return null;
  }
}

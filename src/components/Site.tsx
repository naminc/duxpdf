"use client";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  ChevronDown,
  Globe,
  Moon,
  Sun,
  Monitor,
  PanelsTopLeft,
  Menu,
  ShieldCheck,
  Search,
  RotateCw,
  X,
  LayoutGrid,
} from "lucide-react";
import { arrayMove } from "@dnd-kit/sortable";
import {
  type T,
  categories,
  tools,
  tr,
  href,
  info,
  origin,
  resolveTool,
  ecosystem,
} from "@/lib/tools";
import { Sort } from "./Sort";
import { Button } from "./ui/button";
const Workspace = dynamic(() => import("./Workspace"));
const brand = (
  <span className="brand">
    <span className="logo" />
    DuxPDF
  </span>
);
function Header({ vi, slug, t }: { vi: boolean; slug: string; t: T }) {
  const [menu, open] = useState(""),
    [theme, set] = useState("system");
  const trigger = useRef<HTMLButtonElement>(null);
  function toggle(name: string, event: MouseEvent<HTMLButtonElement>) {
    trigger.current = event.currentTarget;
    open((current) => (current === name ? "" : name));
  }
  function focusProduct(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (
      menu !== "ecosystem" ||
      (event.key !== "ArrowDown" && event.key !== "ArrowUp")
    )
      return;
    const links = Array.from(
      event.currentTarget.querySelectorAll("a"),
    );
    const current = links.findIndex((link) => link === document.activeElement);
    const next =
      event.key === "ArrowDown"
        ? (current + 1) % links.length
        : (current <= 0 ? links.length : current) - 1;
    event.preventDefault();
    links[next]?.focus();
  }

  useEffect(() => {
    queueMicrotask(() =>
      set(document.documentElement.dataset.theme || "system"),
    );
  }, []);
  useEffect(() => {
    if (!menu) return;
    const button = trigger.current;
    const container = button?.closest(".navmenu");
    function closeOutside(event: Event) {
      if (event.target instanceof Node && !container?.contains(event.target))
        open("");
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      open("");
      button?.focus();
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menu]);
  const nav = ["tools", "editor", "reader", "workflows", "about"].map((k) => (
    <Link key={k} href={href(vi, k)}>
      {t(
        k === "editor"
          ? "PDF Editor|Chỉnh sửa PDF"
          : info[k] || resolveTool(k)?.[1] || "",
      )}
      {k === "tools" && <ChevronDown size={14} />}
    </Link>
  ));
  return (
    <header>
      <div className="wide row">
        <Link href={href(vi)}>{brand}</Link>
        <nav className="row">{nav}</nav>
        <div className="row end">
          <div className="navmenu" onKeyDown={focusProduct}>
            <button
              type="button"
              className="btn ecosystemTrigger"
              aria-label="StackDux"
              aria-expanded={menu === "ecosystem"}
              aria-controls="stackdux-products"
              onClick={(event) => toggle("ecosystem", event)}
            >
              <LayoutGrid size={16} aria-hidden="true" />
              <span className="ecosystemLabel">StackDux</span>
              <ChevronDown
                className="ecosystemChevron"
                size={14}
                aria-hidden="true"
              />
            </button>
            <div
              className="popover ecosystemPopover"
              id="stackdux-products"
              hidden={menu !== "ecosystem"}
            >
              {ecosystem.map(([name, url]) =>
                url === origin ? (
                  <Link
                    key={name}
                    href={href(vi)}
                    aria-current="true"
                    onClick={() => open("")}
                  >
                    {name}
                    <Check size={16} aria-hidden="true" />
                  </Link>
                ) : (
                  <a key={name} href={url} onClick={() => open("")}>
                    {name}
                  </a>
                ),
              )}
            </div>
          </div>
          <Link
            className="lang"
            href={href(!vi, slug)}
            title={vi ? "English" : "Tiếng Việt"}
          >
            <Globe size={17} />
            {vi ? "VI" : "EN"}
          </Link>
          <div className="navmenu">
            <button
              className="icon"
              aria-label={t("Theme|Giao diện")}
              aria-expanded={menu === "theme"}
              onClick={(event) => toggle("theme", event)}
            >
              <Moon className="moon" size={19} />
              <Sun className="sun" size={19} />
            </button>
            {menu === "theme" && (
              <div className="popover">
                {[Sun, Moon, Monitor].map((Icon, i) => {
                  const k = ["light", "dark", "system"][i];
                  return (
                    <button
                      key={k}
                      className={theme === k ? "active" : ""}
                      onClick={() => {
                        set(k);
                        document.documentElement.dataset.theme = k;
                        open("");
                        try {
                          localStorage.setItem("dux-theme", k);
                        } catch {}
                      }}
                    >
                      <Icon size={16} />
                      {t(["Light|Sáng", "Dark|Tối", "System|Hệ thống"][i])}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <Link className="btn workspaceLink" href={href(vi, "workspace")}>
            <PanelsTopLeft size={17} />
            {t("Workspace|Không gian làm việc")}
          </Link>
          <div className="navmenu mobile">
            <button
              aria-label="Menu"
              className="icon"
              aria-expanded={menu === "nav"}
              onClick={(event) => toggle("nav", event)}
            >
              {menu === "nav" ? <X /> : <Menu />}
            </button>
            {menu === "nav" && (
              <div className="popover">
                {nav}
                <Link href={href(vi, "workspace")}>
                  {t("Workspace|Không gian làm việc")}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
function Directory({ vi, home, t }: { vi: boolean; home: boolean; t: T }) {
  const [query, search] = useState(""),
    [group, filter] = useState(-1);
  const list = home
    ? tools.slice(0, 9)
    : tools.filter(
        ([, n, d, , , g]) =>
          (group === -1 || group === g) &&
          (n + " " + d).toLowerCase().includes(query.toLowerCase().trim()),
      );
  return (
    <section className="directory" id="tools">
      {!home && (
        <>
          <h1>{t(info.tools)}</h1>
          <div className="filters">
            <label className="search row">
              <Search size={18} />
              <input
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
                placeholder={t("Search PDF tools…|Tìm công cụ PDF…")}
              />
            </label>
            <select
              aria-label={t("Category|Danh mục")}
              value={group}
              onChange={(e) => filter(+e.target.value)}
            >
              <option value={-1}>{t("All categories|Tất cả danh mục")}</option>
              {categories.map((c, i) => (
                <option key={c} value={i}>
                  {t(c)}
                </option>
              ))}
            </select>
          </div>
        </>
      )}
      <div className="cards">
        {list.map(([id, name, desc, Icon, color]) => (
          <Link className="card" key={id} href={href(vi, id)}>
            <Icon size={31} strokeWidth={1.85} color={color} />
            <ArrowUpRight className="arrow" size={17} />
            <h2>{t(name)}</h2>
            <p>{t(desc)}</p>
          </Link>
        ))}
      </div>
      {!list.length && <p>{t("No matching tools.|Không tìm thấy công cụ.")}</p>}
      {home && (
        <Link className="more" href={href(vi, "tools")}>
          {t("View all PDF tools|Xem tất cả công cụ PDF")}
          <ArrowRight size={16} />
        </Link>
      )}
    </section>
  );
}
function Demo({ t }: { t: T }) {
  const [items, order] = useState(["1", "2", "3"]),
    [angles, rotate] = useState([0, 0, 0, 0]);
  return (
    <section className="demo">
      <div>
        <h2>{t("Try organizing pages|Thử sắp xếp trang")}</h2>
        <p>
          {t(
            "Drag the handles to reorder these sample pages, or rotate them one at a time.|Kéo tay cầm để đổi thứ tự hoặc xoay từng trang mẫu.",
          )}
        </p>
      </div>
      <Sort
        label={t("Move|Di chuyển")}
        ids={items}
        move={(a, b) => order(arrayMove(items, a, b))}
        cls="samples"
      >
        {(i) => (
          <>
            <div
              className={"sheet s" + items[i]}
              style={{ transform: "rotate(" + angles[+items[i]] + "deg)" }}
            >
              <b>0{items[i]}</b>
              <i />
              <i />
              <i />
            </div>
            <button
              aria-label={t("Rotate|Xoay") + " " + items[i]}
              onClick={() =>
                rotate(angles.map((a, k) => (k === +items[i] ? a + 90 : a)))
              }
            >
              <RotateCw size={16} />
            </button>
          </>
        )}
      </Sort>
    </section>
  );
}
function Information({ t, slug }: { t: T; slug: string }) {
  const [cache, status] = useState("");
  return (
    <article className="prose">
      <h1>{t(info[slug])}</h1>
      {slug === "about" && (
        <p>
          {t(
            "StackDux builds free tools for everyday work. DuxPDF brings PDF reading, conversion and editing into your browser, with no subscription or mandatory watermark.|StackDux xây dựng công cụ miễn phí. DuxPDF giúp đọc, chuyển đổi và chỉnh sửa PDF trong trình duyệt, không cần đăng ký và không ép đóng dấu.",
          )}
        </p>
      )}
      {slug === "terms" && (
        <p>
          {t(
            "Process only documents you have permission to use. Keep your originals and check exported pages before sharing. Changes can invalidate digital signatures. Visual signatures do not verify identity. You are responsible for reviewing results, including OCR and comparison errors.|Chỉ xử lý tài liệu bạn được phép sử dụng. Giữ bản gốc và kiểm tra trước khi chia sẻ. Thay đổi có thể vô hiệu hóa chữ ký số. Chữ ký hình ảnh không xác minh danh tính. Hãy kiểm tra lỗi OCR và so sánh.",
          )}
        </p>
      )}
      {(slug === "privacy" || slug === "docs") && (
        <>
          <h2>{t("Where are my files?|Tệp của tôi ở đâu?")}</h2>
          <p>
            {t(
              "Processing runs on this device. We serve application files, fonts and OCR models. Documents are never sent to our servers. Closing the tab discards unsaved work. Only save a project on a trusted device. Browser storage may be cleared or visible to other users of this profile.|Tài liệu được xử lý trên thiết bị. Máy chủ chỉ cung cấp ứng dụng, phông chữ và mô hình OCR. Đóng thẻ sẽ mất thay đổi chưa lưu. Chỉ lưu dự án trên thiết bị tin cậy. Dữ liệu trình duyệt có thể bị xóa hoặc được xem bởi người dùng chung hồ sơ.",
            )}
          </p>
          <h2>{t("Browser compatibility|Trình duyệt tương thích")}</h2>
          <p>
            {t(
              "Use a recent Chrome, Firefox, Edge or Safari with JavaScript and workers enabled. OCR and password tools require WebAssembly. Large scans can exhaust memory. Try a smaller page range or a lower DPI. Previously used resources may work offline. Load the tool and its models online first.|Dùng Chrome, Firefox, Edge hoặc Safari mới, bật JavaScript và Worker. OCR và mật khẩu cần WebAssembly. Nếu thiếu bộ nhớ hãy giảm số trang hoặc DPI. Tải công cụ và mô hình trực tuyến trước khi thử dùng ngoại tuyến.",
            )}
          </p>
          <div className="row wrap">
            <button
              className="btn"
              onClick={async () => {
                const names = (await caches.keys()).filter((n) =>
                  n.startsWith("duxpdf-"),
                );
                status(
                  String(
                    (
                      await Promise.all(
                        names.map(
                          async (n) =>
                            (await (await caches.open(n)).keys()).length,
                        ),
                      )
                    ).reduce((a, b) => a + b, 0),
                  ) + t(" cached files| tệp đệm"),
                );
              }}
            >
              {t("Inspect cache|Kiểm tra bộ đệm")}
            </button>
            <button
              className="btn"
              onClick={async () => {
                for (const n of await caches.keys())
                  if (n.startsWith("duxpdf-")) await caches.delete(n);
                status(t("Cleared|Đã xóa"));
              }}
            >
              {t("Clear cache|Xóa bộ đệm")}
            </button>
            {cache}
          </div>
        </>
      )}
      {slug === "docs" && (
        <>
          <h2>{t("How do I extract pages?|Cách tách trang")}</h2>
          <p>
            {t(
              "Open Split PDF and choose a local PDF. Enter 1,3-5 for pages 1, 3, 4 and 5. Use separate groups to create a ZIP. Check your preview and download. Merge and organize can lose bookmarks and interactive elements. Fill and flatten forms first. Crop only changes the visible area.|Mở Tách PDF và chọn tệp. Nhập 1,3-5 để tách trang 1, 3, 4 và 5. Dùng các nhóm riêng để tạo ZIP. Kiểm tra rồi tải về. Ghép và sắp xếp có thể mất dấu trang và phần tử tương tác. Hãy điền và làm phẳng biểu mẫu trước. Cắt trang chỉ đổi vùng nhìn thấy.",
            )}
          </p>
        </>
      )}
    </article>
  );
}
export default function Site({ vi, slug }: { vi: boolean; slug: string }) {
  const t = tr(vi),
    tool = resolveTool(slug);
  const [update, show] = useState(false);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((r) => {
          r.onupdatefound = () => {
            const w = r.installing;
            if (w)
              w.onstatechange = () => {
                if (
                  w.state === "installed" &&
                  navigator.serviceWorker.controller
                )
                  show(true);
              };
          };
        })
        .catch(() => {});
    }
  }, []);
  return (
    <>
      <Header {...{ vi, slug, t }} />
      {update && (
        <button className="more" onClick={() => location.reload()}>
          {t("Update available · Reload|Có bản mới · Tải lại")}
        </button>
      )}
      <main className={tool ? "work" : "containerBox"}>
        {!slug && (
          <section className="hero">
            <Link className="badge" href={href(vi, "privacy")}>
              <ShieldCheck size={15} />
              {t("Private by design|Riêng tư từ thiết kế")}
            </Link>
            <h1>
              {t("Every PDF tool you need.|Mọi công cụ PDF bạn cần.")}
              <br />
              <span>{t("Completely free.|Hoàn toàn miễn phí.")}</span>
            </h1>
            <p>
              {t(
                "No uploads. No accounts. No subscriptions.|Không tải lên. Không tài khoản. Không phí đăng ký.",
              )}
            </p>
            <div className="actions">
              <Button asChild>
                <Link href={href(vi, "tools")}>
                  <LayoutGrid size={17} />
                  {t("Explore PDF Tools|Khám phá công cụ")}
                </Link>
              </Button>
              <Link className="btn" href={href(vi, "workspace")}>
                {t("Open PDF Workspace|Mở không gian làm việc")}
                <ArrowRight size={17} />
              </Link>
            </div>
          </section>
        )}
        {!slug || slug === "tools" ? (
          <Directory home={!slug} vi={vi} t={t} />
        ) : tool ? (
          <Workspace key={slug} initial={tool[0]} slug={slug} vi={vi} />
        ) : (
          <Information t={t} slug={slug} />
        )}
        {!slug && (
          <>
            <div className="privacy row">
              <ShieldCheck size={17} />
              {t(
                "Your documents never leave your device.|Tài liệu luôn ở trên thiết bị của bạn.",
              )}
            </div>
            <Demo t={t} />
            <section className="copy">
              <h2>
                {t(
                  "Your documents. Your privacy. Your control.|Tài liệu của bạn. Quyền riêng tư của bạn.",
                )}
              </h2>
              <p>
                {t(
                  "Merge, split, compress, convert, edit, and organize your PDF documents directly in your browser. No accounts, no subscriptions, and no document uploads. No server storage or mandatory watermarks.|Ghép, tách, nén, chuyển đổi, chỉnh sửa và sắp xếp PDF trong trình duyệt. Không cần tài khoản, không tính phí, không gửi tài liệu lên máy chủ hay ép đóng dấu.",
                )}
              </p>
            </section>
          </>
        )}
      </main>
      <footer>
        <div className="wide">
          <div>
            {brand}
            <p>{t("Made with care by StackDux.|Một dự án của StackDux.")}</p>
            <p className="footer-credit">
              {t("Built by|Phát triển bởi")}{" "}
              <a href="https://naminc.dev/">naminc</a>.
            </p>
          </div>
          <div>
            {["tools", "reader", "editor", "workflows", "about"].map((k) => (
              <Link key={k} href={href(vi, k)}>
                {t(info[k] || resolveTool(k)?.[1] || "")}
              </Link>
            ))}
          </div>
          <div>
            {["docs", "privacy", "terms"].map((k) => (
              <Link key={k} href={href(vi, k)}>
                {t(info[k])}
              </Link>
            ))}
            <a href="/notices.txt">
              {t("Third-party licenses|Giấy phép bên thứ ba")}
            </a>
            <a href="https://github.com/naminc/duxpdf">GitHub</a>
          </div>
        </div>
      </footer>
    </>
  );
}

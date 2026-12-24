import { origin, tr, href, resolveTool, info, aliases } from "@/lib/tools";
import Site from "@/components/Site";
type Props = { params: Promise<{ path?: string[] }> };
async function route({ params }: Props) {
  const path = (await params).path || [],
    vi = path[0] === "vi",
    slug = path[vi ? 1 : 0] || "",
    t = tr(vi),
    tool = resolveTool(slug);
  const name = tool
    ? t(tool[1])
    : t(
        info[slug] ||
          "Every PDF tool you need. Completely free.|Mọi công cụ PDF bạn cần. Hoàn toàn miễn phí.",
      );
  const canonical = origin + href(vi, aliases[slug] || slug);
  return {
    name,
    canonical,
    vi,
    slug,
    description:
      (tool ? t(tool[2]) : name) +
      " " +
      t(
        "Free local PDF tools by StackDux. No uploads or accounts required.|Công cụ PDF miễn phí của StackDux. Không tải lên, không cần tài khoản.",
      ),
  };
}
export async function generateMetadata(props: Props) {
  const { name, canonical, slug, description, vi } = await route(props);
  const label = slug ? name : vi ? "Công cụ PDF miễn phí" : "Free PDF Tools";
  const title = `DuxPDF — ${label}`;
  return {
    title,
    description,
    alternates: {
      canonical,
      languages: {
        en: origin + href(false, slug),
        vi: origin + href(true, slug),
      },
    },
    openGraph: {
      title,
      url: canonical,
      description,
      locale: vi ? "vi_VN" : "en_US",
    },
    twitter: { card: "summary", title, description },
  };
}
export default async function Page(props: Props) {
  const { name, canonical, vi, slug, description } = await route(props);
  const schema = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "DuxPDF",
      description,
      url: canonical,
      applicationCategory: "ProductivityApplication",
      operatingSystem: "Web",
      offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
    },
    ...(slug
      ? [
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: ["DuxPDF", name].map((n, i) => ({
              "@type": "ListItem",
              name: n,
              position: i + 1,
              item: i ? canonical : origin + href(vi),
            })),
          },
        ]
      : []),
  ];
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <Site vi={vi} slug={slug} />
    </>
  );
}

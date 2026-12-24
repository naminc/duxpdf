import "@fontsource-variable/geist";
import "../globals.css";
import { paths } from "@/lib/tools";
export function generateStaticParams() {
  return paths.flatMap((key) => [
    { path: key ? [key] : [] },
    { path: key ? ["vi", key] : ["vi"] },
  ]);
}
export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ path?: string[] }>;
}) {
  const vi = (await params).path?.[0] === "vi";
  return (
    <html lang={vi ? "vi" : "en"} suppressHydrationWarning>
      <head>
        <link rel="icon" href="/icon.svg" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.theme=localStorage.getItem('dux-theme')||'system'}catch{}",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
import "../work.css";
import "../studio.css";
import "../advanced.css";

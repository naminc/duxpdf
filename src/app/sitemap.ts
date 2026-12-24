import { origin, href, paths, aliases } from "@/lib/tools";
export const dynamic = "force-static";
export default function sitemap() {
  return paths
    .filter((k) => !aliases[k])
    .flatMap((k) => [false, true].map((v) => ({ url: origin + href(v, k) })));
}

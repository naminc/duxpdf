import {
  copyFileSync,
  existsSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { sep } from "node:path";

// Windows static exports may nest the page payload under the dynamic
// segment. The Next.js client requests a dot-separated filename instead.
for (const file of readdirSync("out", { recursive: true })) {
  const parts = file.split(sep);
  const segment = parts.findIndex((part) => part.startsWith("__next."));
  if (segment < 0 || segment === parts.length - 1 || !file.endsWith(".txt"))
    continue;
  const flat = [
    ...parts.slice(0, segment),
    parts.slice(segment).join("."),
  ].join("/");
  if (!existsSync("out/" + flat)) copyFileSync("out/" + file, "out/" + flat);
}
const files = readdirSync("out", { recursive: true }).filter((f) =>
  statSync("out/" + f).isFile(),
);
let largest = 0;
for (const f of files) largest = Math.max(largest, statSync("out/" + f).size);
// Include the service worker written below in the deployed file count.
const count = files.length + Number(!files.includes("sw.js"));
console.log(count + " files. Largest asset " + largest + " bytes.");
if (count > 20000 || largest > 25 * 1024 * 1024)
  throw Error("Pages asset limit exceeded");
writeFileSync(
  "out/sw.js",
  `
const name='duxpdf-${Date.now()}'
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const n of await caches.keys())if(n.startsWith('duxpdf-')&&n!==name)await caches.delete(n);await clients.claim()})()))
self.addEventListener('fetch',event=>{
const req=event.request,url=new URL(req.url)
if(req.method!=='GET'||url.origin!==location.origin||url.search||!(req.mode==='navigate'||['/_next/static/','/runtime/','/fonts/','/icon.svg','/manifest.webmanifest'].some(p=>url.pathname.startsWith(p))))return
event.respondWith((async()=>{
const cache=await caches.open(name)
try{const r=await fetch(req);if(r.ok&&r.status===200)await cache.put(req,r.clone()).catch(()=>{});return r}
catch{ return await cache.match(req)||Response.error() }
})())
})`,
);

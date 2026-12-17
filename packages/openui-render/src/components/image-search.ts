/**
 * SearchImage 的图片源：优先宿主注入的 search；未配置或空结果时回退 Wikipedia / Commons。
 * 宿主业务接口（路径、鉴权、ResultVO）不进入本包。
 */

const HEADERS = { Accept: "application/json" };
const SKIP = /\.svg|icon|logo|map|flag|seal|coat_of_arms|signature|diagram/i;
const WIDTH = 960;
const TIMEOUT_MS = 8000;

/** 宿主搜图：返回 https 图片 URL 列表。 */
export type OpenuiImageSearchFn = (query: string) => Promise<string[]>;

export type OpenuiImageSearchConfig = {
  /** 传入 null/undefined 可清除宿主搜图，仅保留公开源回退。 */
  search?: OpenuiImageSearchFn | null;
};

let hostSearch: OpenuiImageSearchFn | null = null;

type WikiSummary = { thumbnail?: { source?: string } };
type WikiMedia = { items?: { type?: string; srcset?: { src: string }[] }[] };
type WikiPage = {
  index?: number;
  title?: string;
  thumbnail?: { source?: string };
  imageinfo?: { thumburl?: string; url?: string; mime?: string }[];
};

const searches = new Map<string, Promise<string[]>>();

/** 由网页 / 桌面等宿主在启动时注入业务搜图实现。 */
export function configureOpenuiImageSearch(config: OpenuiImageSearchConfig): void {
  hostSearch = config.search ?? null;
  searches.clear();
}

function withTimeout(ms: number): AbortSignal {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  controller.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  return controller.signal;
}

async function getJson(url: string): Promise<Record<string, unknown>> {
  const response = await fetch(url, { headers: HEADERS, signal: withTimeout(TIMEOUT_MS), credentials: "include" });
  if (response.status === 404) return {};
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as Record<string, unknown>;
}

function fileKey(u: string) {
  return decodeURIComponent(u.split("?")[0].split("/").slice(-1)[0] ?? "").replace(/^\d+px-/, "");
}

function asHttpsList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((u) => (typeof u === "string" && /^https?:\/\//i.test(u) && !SKIP.test(u) ? [u] : []));
}

async function wikiByTitle(host: string, title: string): Promise<string[]> {
  const t = encodeURIComponent(title.trim().replace(/ /g, "_"));
  if (!t) return [];
  const [summary, media] = await Promise.all([
    getJson(`https://${host}/api/rest_v1/page/summary/${t}`).catch((): WikiSummary => ({})),
    getJson(`https://${host}/api/rest_v1/page/media-list/${t}`).catch((): WikiMedia => ({})),
  ]);
  const photos: string[] = [];
  const add = (src?: string) => {
    if (!src || SKIP.test(src)) return;
    const url = src.startsWith("//") ? `https:${src}` : src;
    if (!/^https?:\/\//i.test(url)) return;
    if (photos.some((p) => fileKey(p) === fileKey(url))) return;
    photos.push(url);
  };
  add((summary as WikiSummary).thumbnail?.source);
  for (const item of (media as WikiMedia).items ?? []) {
    if (item.type !== "image" || !item.srcset?.length) continue;
    add(item.srcset[0].src);
    if (photos.length >= 3) break;
  }
  return photos;
}

async function wikiQuery(host: string, params: Record<string, string>): Promise<WikiPage[]> {
  const url = `https://${host}/w/api.php?${new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    origin: "*",
    ...params,
  })}`;
  const data = await getJson(url);
  if (data.error) throw new Error(`${host} error`);
  const query = data.query as { pages?: WikiPage[] } | undefined;
  return (query?.pages ?? []).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
}

function tokens(text: string): string[] {
  const lower = text.toLowerCase();
  const latin = lower.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3);
  const cjk = lower.match(/[\u4e00-\u9fff]{2,}/g) ?? [];
  return [...new Set([...latin, ...cjk])];
}

async function searchWikimedia(q: string): Promise<string[]> {
  const images: string[] = [];
  const add = (url: string | undefined) => {
    if (url && /^https?:\/\//i.test(url) && !SKIP.test(url) && !images.includes(url)) images.push(url);
  };
  const wanted = new Set(tokens(q));
  const articleHosts = /[\u4e00-\u9fff]/.test(q)
    ? ["zh.wikipedia.org", "en.wikipedia.org"]
    : ["en.wikipedia.org", "zh.wikipedia.org"];

  for (const host of articleHosts) {
    if (images.length >= 3) break;
    try {
      (await wikiByTitle(host, q)).forEach(add);
    } catch {
      // 标题未命中时继续搜
    }
  }

  for (const host of articleHosts) {
    if (images.length >= 3) break;
    try {
      const articles = await wikiQuery(host, {
        generator: "search",
        gsrsearch: q,
        gsrlimit: "6",
        prop: "pageimages",
        piprop: "thumbnail",
        pithumbsize: String(WIDTH),
      });
      articles
        .filter((page) => tokens(page.title ?? "").some((w) => wanted.has(w)) || wanted.size === 0)
        .forEach((page) => add(page.thumbnail?.source));
    } catch {
      // 单个 host 失败不阻断
    }
  }

  const terms = q.split(/\s+/).filter(Boolean);
  const tries = [...new Set([terms.join(" "), terms.slice(0, 3).join(" "), terms.slice(0, 2).join(" ")].filter(Boolean))];
  for (const t of tries) {
    if (images.length >= 4) break;
    try {
      const files = await wikiQuery("commons.wikimedia.org", {
        generator: "search",
        gsrsearch: `${t} filetype:bitmap`,
        gsrnamespace: "6",
        gsrlimit: "6",
        prop: "imageinfo",
        iiprop: "url|mime",
        iiurlwidth: String(WIDTH),
      });
      files.forEach((page) => {
        const info = page.imageinfo?.[0];
        if (info?.mime?.startsWith("image/")) add(info.thumburl ?? info.url);
      });
    } catch {
      // Commons 失败时保留已有结果
    }
  }
  return images.slice(0, 4);
}

async function searchViaHost(q: string): Promise<string[]> {
  if (!hostSearch) return [];
  try {
    return asHttpsList(await hostSearch(q));
  } catch {
    return [];
  }
}

async function searchHosts(q: string): Promise<string[]> {
  // 宿主已注入时只走业务搜图（含 Bing 等国内可达源）；勿再浏览器直连 Wikipedia（国内常超时且拖垮流式出图）
  if (hostSearch) {
    return searchViaHost(q);
  }
  return searchWikimedia(q);
}

/** 按 query 查图；同 query 去重缓存，空结果不缓存以便重试。 */
export function searchImages(query: string): Promise<string[]> {
  const q = query.replace(/\s+/g, " ").trim();
  if (q.length < 2) return Promise.resolve([]);
  let request = searches.get(q);
  if (!request) {
    request = searchHosts(q)
      .then((images) => {
        if (!images.length) searches.delete(q);
        return images;
      })
      .catch(() => {
        searches.delete(q);
        return [] as string[];
      });
    if (searches.size > 200) searches.delete(searches.keys().next().value!);
    searches.set(q, request);
  }
  return request;
}

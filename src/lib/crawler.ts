import * as cheerio from "cheerio";

const MAX_PAGES = 12;
const MAX_TEXT_PER_PAGE = 12000;
const FETCH_TIMEOUT_MS = 8000;

function isPrivateOrDisallowedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "0.0.0.0" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    lower === "::1" ||
    lower.startsWith("[::1]")
  ) {
    return true;
  }

  // Block private IPv4 literals
  const ipv4 = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [, a, b] = ipv4.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) {
      return true;
    }
  }
  return false;
}

function validateUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http and https URLs are supported.");
  }
  if (isPrivateOrDisallowedHost(url.hostname)) {
    throw new Error("Private or local network URLs are blocked for security.");
  }
  url.hash = "";
  return url;
}

export interface CrawledPage {
  url: string;
  title: string;
  text: string;
  wordCount: number;
  depth: number;
}

async function fetchHtml(url: URL): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url.toString(), {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "FAQ-AI-Crawler/1.0 (+https://faq-ai.app)",
        Accept: "text/html,application/xhtml+xml,text/plain",
      },
    });
    if (!res.ok) return null;

    // Re-check final URL after redirects for SSRF
    validateUrl(res.url);

    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
      return null;
    }
    const text = await res.text();
    return text.slice(0, 500_000);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractReadableText(html: string, fallbackTitle: string): {
  title: string;
  text: string;
  $: cheerio.CheerioAPI;
} {
  const $ = cheerio.load(html);
  const title = ($("title").first().text() || $("h1").first().text() || fallbackTitle)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);

  $("script, style, noscript, iframe, svg, nav, footer, header, form").remove();

  const mainRoot = $("main, article, [role='main']").first();
  const rawText = (mainRoot.length ? mainRoot.text() : $("body").text())
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return {
    title: title || fallbackTitle,
    text: rawText.slice(0, MAX_TEXT_PER_PAGE),
    $,
  };
}

export async function shallowCrawlUrl(
  seedRawUrl: string,
  maxPages = MAX_PAGES
): Promise<CrawledPage[]> {
  const seedUrl = validateUrl(seedRawUrl);
  const limit = Math.max(1, Math.min(maxPages, MAX_PAGES));
  const visited = new Set<string>([seedUrl.toString()]);
  const pages: CrawledPage[] = [];

  const seedHtml = await fetchHtml(seedUrl);
  if (!seedHtml) {
    throw new Error("Could not fetch the target URL or it returned non-HTML content.");
  }

  const { title, text, $ } = extractReadableText(seedHtml, seedUrl.hostname);
  if (text.length > 0) {
    pages.push({
      url: seedUrl.toString(),
      title,
      text,
      wordCount: text.split(/\s+/).filter(Boolean).length,
      depth: 0,
    });
  }

  // Collect same-origin depth-1 links
  const candidates: URL[] = [];
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (!href) return;
    try {
      const next = new URL(href, seedUrl);
      if (next.origin !== seedUrl.origin) return;
      if (next.protocol !== "http:" && next.protocol !== "https:") return;
      if (isPrivateOrDisallowedHost(next.hostname)) return;
      next.hash = "";
      // Skip common non-content / auth / binary paths
      const lowerPath = next.pathname.toLowerCase();
      if (
        /\.(pdf|png|jpg|jpeg|gif|svg|webp|zip|tar|gz|mp4|mp3|css|js|json|xml)$/.test(lowerPath) ||
        /\/(login|signin|sign-in|signup|sign-up|logout|cart|checkout|admin)\b/.test(lowerPath)
      ) {
        return;
      }
      const key = next.toString();
      if (!visited.has(key)) {
        visited.add(key);
        candidates.push(next);
      }
    } catch {
      // Ignore malformed href
    }
  });

  const toFetch = candidates.slice(0, limit - pages.length);
  const fetched = await Promise.all(
    toFetch.map(async (u) => {
      const html = await fetchHtml(u);
      if (!html) return null;
      const extracted = extractReadableText(html, u.pathname || u.hostname);
      if (extracted.text.length < 80) return null;
      return {
        url: u.toString(),
        title: extracted.title,
        text: extracted.text,
        wordCount: extracted.text.split(/\s+/).filter(Boolean).length,
        depth: 1,
      } satisfies CrawledPage;
    })
  );

  for (const p of fetched) {
    if (p) pages.push(p);
  }

  return pages;
}

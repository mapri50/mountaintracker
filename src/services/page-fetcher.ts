import { lookup as dnsLookup } from "dns";
import http from "http";
import https from "https";
import { BlockList, isIP, LookupFunction } from "net";
import axios from "axios";
import * as cheerio from "cheerio";
import { ImportError } from "@/services/import-error";

const MAX_REDIRECTS = 5;
const MAX_PAGE_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_CANDIDATES = 15;
const MAX_STRUCTURED_DATA_LENGTH = 20000;

// The app runs inside a home network, so pasted links must not reach private hosts.
const privateRanges = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
] as const) {
  privateRanges.addSubnet(network, prefix, "ipv4");
}

// Checked at connection time, so DNS cannot change between check and use.
const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { family: 4, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 4);
    const allowed = addresses.filter(
      ({ address }) => !privateRanges.check(address, "ipv4")
    );
    if (allowed.length === 0) {
      return callback(new Error("Address is not public"), "", 4);
    }
    if (options.all) return callback(null, allowed);
    callback(null, allowed[0].address, 4);
  });
};

const httpAgent = new http.Agent({ lookup: publicLookup });
const httpsAgent = new https.Agent({ lookup: publicLookup });

function assertPublicUrl(url: URL) {
  // IP addresses skip the DNS lookup above, so they are refused outright.
  const isIpAddress =
    isIP(url.hostname) !== 0 || url.hostname.startsWith("[");
  if (!["http:", "https:"].includes(url.protocol) || isIpAddress || url.port) {
    throw new ImportError("Only links to public websites can be imported.");
  }
}

async function fetchHtml(address: string): Promise<{ html: string; url: URL }> {
  let url = new URL(address);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    assertPublicUrl(url);
    const response = await axios
      .get<string>(url.toString(), {
        httpAgent,
        httpsAgent,
        proxy: false,
        maxRedirects: 0,
        maxContentLength: MAX_PAGE_BYTES,
        timeout: 20000,
        responseType: "text",
        validateStatus: () => true,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "de,en;q=0.8",
        },
      })
      .catch(() => {
        throw new ImportError(
          "The page could not be loaded. Copy its text and paste that instead."
        );
      });

    const location = response.headers.location;
    if (response.status >= 300 && response.status < 400 && location) {
      url = new URL(location, url);
      continue;
    }
    if (response.status >= 400) {
      throw new ImportError(
        `The website refused the request (error ${response.status}). Copy the page text and paste that instead.`
      );
    }
    if (!String(response.headers["content-type"] ?? "").includes("html")) {
      throw new ImportError("The link does not point to a web page.");
    }
    return { html: response.data, url };
  }

  throw new ImportError("The link redirects too many times.");
}

export interface FetchedPage {
  url: string;
  title: string;
  text: string;
  structuredData: string;
  mainImage?: string;
  images: string[];
}

export async function fetchPage(address: string): Promise<FetchedPage> {
  const { html, url } = await fetchHtml(address);
  const $ = cheerio.load(html);

  const absolute = (value?: string) => {
    if (!value) return undefined;
    try {
      const parsed = new URL(value, url);
      return /^https?:$/.test(parsed.protocol) ? parsed.toString() : undefined;
    } catch {
      return undefined;
    }
  };

  const mainImage = absolute(
    $('meta[property="og:image"], meta[name="twitter:image"]')
      .first()
      .attr("content")
  );
  const images = new Set<string>();
  $("img").each((_, element) => {
    const source = absolute($(element).attr("src") || $(element).attr("data-src"));
    if (source && !source.includes(".svg") && images.size < MAX_IMAGE_CANDIDATES) {
      images.add(source);
    }
  });

  const title = $("title").first().text().trim();
  const summary = $('meta[name="description"]').attr("content")?.trim();
  // Many tour sites describe the route in schema.org data
  const structuredData = $('script[type="application/ld+json"]')
    .map((_, element) => $(element).text().replace(/\s+/g, " "))
    .get()
    .join("\n")
    .slice(0, MAX_STRUCTURED_DATA_LENGTH);
  $("script, style, noscript, svg, iframe, nav, footer").remove();
  // Keep line structure so labels and values do not run together
  $("br").replaceWith("\n");
  $("p, div, li, tr, td, th, dt, dd, section, h1, h2, h3, h4, h5, h6").append("\n");
  const body = $("body")
    .text()
    .replace(/[^\S\n]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();

  const text = [summary, body].filter(Boolean).join("\n");
  if (text.length < 200) {
    throw new ImportError(
      "The page contains almost no readable text. Copy the text in your browser and paste that instead."
    );
  }
  return {
    url: url.toString(),
    title,
    text,
    structuredData,
    mainImage,
    images: [...images],
  };
}

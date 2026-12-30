import sanitizeHtml from "sanitize-html";

const allowedIframeHosts = new Set([
  "www.youtube.com", "www.youtube-nocookie.com", "www.instagram.com", "www.facebook.com",
  "facebook.com", "www.tiktok.com", "platform.twitter.com", "player.vimeo.com",
]);

export function sanitizePostHtml(value: string) {
  return sanitizeHtml(value, {
    allowedTags: [
      "p", "br", "h2", "h3", "strong", "em", "ul", "ol", "li", "a",
      "blockquote", "hr", "img", "figure", "figcaption", "iframe", "div", "video", "source",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "title", "width", "height", "loading"],
      iframe: ["src", "title", "allow", "allowfullscreen", "loading", "referrerpolicy", "width", "height"],
      figure: ["data-media-embed", "data-provider", "data-aspect-ratio", "data-original-url", "data-uploaded-video", "class"],
      div: ["data-youtube-video"],
      video: ["controls", "preload", "playsinline", "width", "height", "class"],
      source: ["src", "type"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["https", "http"], iframe: ["https"], video: ["https"], source: ["https"] },
    transformTags: {
      a: (_tagName, attribs) => ({
        tagName: "a",
        attribs: { ...attribs, ...(attribs.target === "_blank" ? { rel: "noopener noreferrer" } : {}) },
      }),
      iframe: (_tagName, attribs) => {
        try {
          const url = new URL(attribs.src ?? "");
          if (url.protocol !== "https:" || !allowedIframeHosts.has(url.hostname.toLowerCase())) return { tagName: "p", attribs: {}, text: "" };
        } catch {
          return { tagName: "p", attribs: {}, text: "" };
        }
        return { tagName: "iframe", attribs: { ...attribs, loading: "lazy" } };
      },
      video: (_tagName, attribs) => {
        if (!attribs.controls) return { tagName: "p", attribs: {}, text: "" };
        return { tagName: "video", attribs: { controls: "true", preload: "metadata", playsinline: "true", class: attribs.class ?? "w-full rounded-lg" } };
      },
      source: (_tagName, attribs) => {
        try {
          const url = new URL(attribs.src ?? "");
          if (url.protocol !== "https:" || !["video/mp4", "video/webm"].includes(attribs.type ?? "")) return { tagName: "p", attribs: {}, text: "" };
        } catch {
          return { tagName: "p", attribs: {}, text: "" };
        }
        return { tagName: "source", attribs: { src: attribs.src, type: attribs.type } };
      },
    },
  });
}

export function plainText(value: string) {
  return sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} }).trim();
}

export function sanitizeImportedFeedHtml(value: string) {
  return sanitizeHtml(value, {
    allowedTags: ["p", "br", "h2", "h3", "strong", "em", "ul", "ol", "li", "a", "blockquote", "hr"],
    allowedAttributes: { a: ["href", "target", "rel"] },
    allowedSchemes: ["http", "https"],
    transformTags: {
      a: (_tagName, attribs) => ({
        tagName: "a",
        attribs: { href: attribs.href ?? "", target: "_blank", rel: "noopener noreferrer nofollow" },
      }),
    },
  });
}
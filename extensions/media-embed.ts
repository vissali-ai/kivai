import { Node, mergeAttributes } from "@tiptap/core";

export type MediaProvider = "youtube" | "instagram" | "facebook" | "tiktok" | "x" | "vimeo";
export type MediaAspectRatio = "16:9" | "9:16" | "1:1" | "4:5";

export type MediaEmbedAttributes = {
  provider: MediaProvider;
  src: string;
  originalUrl: string;
  aspectRatio: MediaAspectRatio;
  caption?: string;
};

const isHost = (hostname: string, domains: string[]) => domains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));

export function createMediaEmbedFromUrl(rawUrl: string): MediaEmbedAttributes | null {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const originalUrl = url.toString();

  if (isHost(host, ["youtube.com", "youtu.be"])) {
    const parts = url.pathname.split("/").filter(Boolean);
    const id = host === "youtu.be" ? parts[0] : url.searchParams.get("v") ?? (["shorts", "embed", "live", "v"].includes(parts[0]) ? parts[1] : null);
    if (!id || !/^[\w-]{6,20}$/.test(id)) return null;
    const vertical = parts[0] === "shorts";
    return { provider: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}`, originalUrl, aspectRatio: vertical ? "9:16" : "16:9" };
  }

  if (isHost(host, ["instagram.com"])) {
    const match = url.pathname.match(/^\/(p|reel|tv)\/([\w-]+)/i);
    if (!match) return null;
    const vertical = match[1].toLowerCase() !== "p";
    return { provider: "instagram", src: `https://www.instagram.com/${match[1]}/${match[2]}/embed/`, originalUrl, aspectRatio: vertical ? "9:16" : "1:1" };
  }

  if (isHost(host, ["facebook.com", "fb.watch"])) {
    const isVideo = /\/videos?\/|\/watch\/?|\/reels?\/?|fb\.watch/i.test(url.pathname + url.hostname);
    const plugin = isVideo ? "video" : "post";
    return { provider: "facebook", src: `https://www.facebook.com/plugins/${plugin}.php?href=${encodeURIComponent(originalUrl)}&show_text=0`, originalUrl, aspectRatio: /\/reels?\//i.test(url.pathname) ? "9:16" : "16:9" };
  }

  if (isHost(host, ["tiktok.com"])) {
    const match = url.pathname.match(/\/video\/(\d+)/);
    if (!match) return null;
    return { provider: "tiktok", src: `https://www.tiktok.com/player/v1/${match[1]}?music_info=1&description=1`, originalUrl, aspectRatio: "9:16" };
  }

  if (isHost(host, ["x.com", "twitter.com"])) {
    const match = url.pathname.match(/\/status\/(\d+)/);
    if (!match) return null;
    return { provider: "x", src: `https://platform.twitter.com/embed/Tweet.html?id=${match[1]}`, originalUrl, aspectRatio: "16:9" };
  }

  if (isHost(host, ["vimeo.com"])) {
    const id = url.pathname.split("/").filter(Boolean).find((part) => /^\d+$/.test(part));
    if (!id) return null;
    return { provider: "vimeo", src: `https://player.vimeo.com/video/${id}`, originalUrl, aspectRatio: "16:9" };
  }

  return null;
}

export const MediaEmbed = Node.create({
  name: "mediaEmbed",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return {
      provider: { default: "youtube" },
      src: { default: "" },
      originalUrl: { default: "" },
      aspectRatio: { default: "16:9" },
      caption: { default: "" },
    };
  },
  parseHTML() {
    return [{
      tag: "figure[data-media-embed]",
      getAttrs: (element) => {
        const figure = element as HTMLElement;
        const iframe = figure.querySelector("iframe");
        if (!iframe?.getAttribute("src")) return false;
        return {
          provider: figure.dataset.provider || "youtube",
          src: iframe.getAttribute("src"),
          originalUrl: figure.dataset.originalUrl || "",
          aspectRatio: figure.dataset.aspectRatio || "16:9",
          caption: figure.querySelector("figcaption")?.textContent || "",
        };
      },
    }];
  },
  renderHTML({ HTMLAttributes }) {
    const { provider, src, originalUrl, aspectRatio, caption, ...rest } = HTMLAttributes;
    const ratio = ["16:9", "9:16", "1:1", "4:5"].includes(aspectRatio) ? aspectRatio : "16:9";
    return ["figure", mergeAttributes(rest, {
      "data-media-embed": "true",
      "data-provider": provider,
      "data-aspect-ratio": ratio,
      "data-original-url": originalUrl,
      class: "media-embed",
    }),
      ["iframe", {
        src,
        title: caption || `Vídeo incorporado - ${provider}`,
        loading: "lazy",
        allow: "autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share",
        allowfullscreen: "true",
        referrerpolicy: "strict-origin-when-cross-origin",
        scrolling: "no",
      }],
      ["figcaption", {}, caption || "Vídeo incorporado", " · ", ["a", { href: originalUrl, target: "_blank", rel: "noopener noreferrer" }, "Abrir na plataforma"]],
    ];
  },
});

import { Node, mergeAttributes } from "@tiptap/core";

export const UploadedVideo = Node.create({
  name: "uploadedVideo",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return { src: { default: "" }, mimeType: { default: "video/mp4" }, caption: { default: "" } };
  },
  parseHTML() {
    return [{
      tag: "figure[data-uploaded-video]",
      getAttrs: (element) => {
        const figure = element as HTMLElement;
        const video = figure.querySelector("video");
        const source = video?.querySelector("source");
        const src = source?.getAttribute("src") || video?.getAttribute("src");
        if (!src) return false;
        return { src, mimeType: source?.getAttribute("type") || "video/mp4", caption: figure.querySelector("figcaption")?.textContent || "" };
      },
    }];
  },
  renderHTML({ HTMLAttributes }) {
    const { src, mimeType, caption, ...rest } = HTMLAttributes;
    return ["figure", mergeAttributes(rest, { "data-uploaded-video": "true", class: "uploaded-video" }),
      ["video", { controls: "true", preload: "metadata", playsinline: "true", class: "w-full rounded-lg" },
        ["source", { src, type: mimeType }]],
      ["figcaption", {}, caption || "Vídeo da matéria"],
    ];
  },
});
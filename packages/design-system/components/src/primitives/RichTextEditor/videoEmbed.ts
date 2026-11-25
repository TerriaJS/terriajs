import { mergeAttributes, Node } from "@tiptap/core";

/**
 * A site videos are embedded from: its name, as the video form names it, and
 * the address its player embeds a link's video from. Given its own embed
 * address, that's the address as it is
 */
type VideoProvider = {
  name: string;
  embedAddressOf: (link: string) => string | undefined;
};

const youTubeEmbed = (id: string | null | undefined): string | undefined =>
  id && /^[\w-]+$/.test(id) ? `https://www.youtube.com/embed/${id}` : undefined;

// A link's address, or none if it isn't one
const urlOf = (link: string): URL | undefined => {
  try {
    return new URL(link);
  } catch {
    return undefined;
  }
};

/** YouTube: a watch, share or Shorts link, or its player's address */
const youTube: VideoProvider = {
  name: "YouTube",
  embedAddressOf: (link) => {
    if (
      /^https:\/\/www\.youtube(?:-nocookie)?\.com\/embed\/[\w-]+(?:[?#].*)?$/.test(
        link
      )
    ) {
      return link;
    }
    const url = urlOf(link);
    if (!url) return undefined;
    const host = url.hostname.replace(/^(?:www|m)\./, "");
    const [first, second] = url.pathname.split("/").filter(Boolean);
    if (host === "youtube.com" && first === "watch") {
      return youTubeEmbed(url.searchParams.get("v"));
    }
    if (host === "youtube.com" && first === "shorts") {
      return youTubeEmbed(second);
    }
    if (host === "youtu.be") return youTubeEmbed(first);
    return undefined;
  }
};

/** Vimeo: a video's page, or its player's address */
const vimeo: VideoProvider = {
  name: "Vimeo",
  embedAddressOf: (link) => {
    if (/^https:\/\/player\.vimeo\.com\/video\/\d+(?:[?#].*)?$/.test(link)) {
      return link;
    }
    const url = urlOf(link);
    const first = url?.pathname.split("/").find(Boolean);
    return url?.hostname.replace(/^www\./, "") === "vimeo.com" &&
      first &&
      /^\d+$/.test(first)
      ? `https://player.vimeo.com/video/${first}`
      : undefined;
  }
};

/** The sites the editor embeds videos from unless it's given others */
const VIDEO_PROVIDERS: readonly VideoProvider[] = [youTube, vimeo];

/**
 * The address a link's video is embedded from, by the first of the sites
 * that has it
 */
const embedAddressOf = (
  link: string,
  providers: readonly VideoProvider[] = VIDEO_PROVIDERS
): string | undefined => {
  const trimmed = link.trim();
  for (const provider of providers) {
    const src = provider.embedAddressOf(trimmed);
    if (src) return src;
  }
  return undefined;
};

/** Whether an address is a video player's, as one of the sites embeds it:
 * what's shown elsewhere may embed it too */
const isEmbeddable = (
  src: unknown,
  providers: readonly VideoProvider[] = VIDEO_PROVIDERS
): src is string =>
  typeof src === "string" &&
  providers.some((provider) => provider.embedAddressOf(src) === src);

// Its attributes, with its address only if one of the sites embeds it
const allowedAttributes = (
  attributes: Record<string, unknown>,
  providers: readonly VideoProvider[]
): Record<string, unknown> => {
  if (isEmbeddable(attributes["src"], providers)) return attributes;
  const { src: _src, ...rest } = attributes;
  return rest;
};

type VideoEmbedOptions = {
  /** The sites it embeds videos from */
  providers: readonly VideoProvider[];
};

/**
 * A video from one of the sites it's given, embedded in its frame and named
 * by its title. Read from an iframe an older editor embedded it in; an embed
 * from anywhere else isn't kept, nor played, however it's given
 */
const VideoEmbed = Node.create<VideoEmbedOptions>({
  name: "videoEmbed",
  group: "block",
  atom: true,
  draggable: true,

  addOptions() {
    return { providers: VIDEO_PROVIDERS };
  },

  addAttributes() {
    return {
      src: { default: null },
      title: { default: null },
      width: { default: null },
      height: { default: null }
    };
  },

  parseHTML() {
    return [
      {
        tag: "iframe[src]",
        getAttrs: (element: HTMLElement) =>
          isEmbeddable(element.getAttribute("src"), this.options.providers)
            ? {}
            : false
      }
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "iframe",
      mergeAttributes(
        {
          allow:
            "accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen",
          allowfullscreen: "true",
          loading: "lazy"
        },
        allowedAttributes(HTMLAttributes, this.options.providers)
      )
    ];
  },

  // In a frame of its own, which a click selects: the video doesn't take
  // clicks while it's edited
  addNodeView() {
    return ({ HTMLAttributes }) => {
      const frame = document.createElement("div");
      frame.dataset["tds"] = "rich-text-editor-video";
      const video = document.createElement("iframe");
      Object.entries(
        allowedAttributes(HTMLAttributes, this.options.providers)
      ).forEach(([name, value]) => {
        if (typeof value === "string" || typeof value === "number") {
          video.setAttribute(name, String(value));
        }
      });
      frame.append(video);
      return { dom: frame };
    };
  }
});

export {
  embedAddressOf,
  isEmbeddable,
  VIDEO_PROVIDERS,
  VideoEmbed,
  vimeo,
  youTube
};
export type { VideoProvider };

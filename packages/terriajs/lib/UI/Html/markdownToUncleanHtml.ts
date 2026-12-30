import markdownToHtml, {
  type MarkdownOptions
} from "../../Core/markdownToHtml";

/**
 * Markdown as HTML, for `Html` to show. It isn't safe to show another way: `Html`
 * is what cleans it, as it knows the custom components' tags to keep
 */
export const markdownToUncleanHtml = (
  markdown: string,
  options?: MarkdownOptions
): string => markdownToHtml(markdown, true, {}, options);

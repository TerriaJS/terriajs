// What a link may go to: web pages, email addresses and phone numbers. Any
// other scheme, as javascript: or data:, could run script once it's opened
const SCHEMES = new Set(["http:", "https:", "mailto:", "tel:"]);

/**
 * Whether the editor links to an address, read as the browser reads it, so
 * spaces, tabs or letter case don't hide its scheme. An address without a
 * scheme is a path on the page's own site
 */
const isLinkable = (href: string): boolean => {
  try {
    return SCHEMES.has(new URL(href, "https://relative.invalid").protocol);
  } catch {
    return false;
  }
};

export { isLinkable };

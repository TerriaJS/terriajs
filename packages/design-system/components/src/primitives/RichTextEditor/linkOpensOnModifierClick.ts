import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";

// Opens the address in a new tab, and goes to it. A browser opens a tab
// behind this one for a Cmd- or Ctrl-click while it's handling it, even a
// click of its own; once the click's handled, it opens the tab in front. The
// click still counts as the user's, so the tab isn't taken for a popup
const openInNewTab = (href: string): void => {
  setTimeout(() => {
    const link = document.createElement("a");
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.append(link);
    link.click();
    link.remove();
  }, 0);
};

/**
 * Opens a link in a new tab, and goes to it, on Cmd- or Ctrl-click while
 * the text is edited; a plain click puts the caret in it
 */
const LinkOpensOnModifierClick = Extension.create({
  name: "linkOpensOnModifierClick",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("linkOpensOnModifierClick"),
        props: {
          handleClick: (view, _pos, event) => {
            if (event.button !== 0 || !(event.metaKey || event.ctrlKey)) {
              return false;
            }
            const target = event.target;
            const link =
              target instanceof Element ? target.closest("a[href]") : null;
            if (!link || !view.dom.contains(link)) return false;
            openInNewTab(link.getAttribute("href") ?? "");
            return true;
          }
        }
      })
    ];
  }
});

export { LinkOpensOnModifierClick };

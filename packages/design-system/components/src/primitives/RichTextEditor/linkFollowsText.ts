import { Extension } from "@tiptap/core";
import type { Mark, Node } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Mapping } from "@tiptap/pm/transform";
import { isLinkable } from "./linkAddress";

type LinkRange = { from: number; to: number; mark: Mark };

// Each run of text under one link, in order
const linkRanges = (doc: Node, linkName: string): LinkRange[] => {
  const ranges: LinkRange[] = [];
  doc.descendants((node, pos) => {
    if (!node.isText) return;
    const mark = node.marks.find((each) => each.type.name === linkName);
    if (!mark) return;
    const last = ranges[ranges.length - 1];
    if (last?.to === pos && last.mark.eq(mark)) {
      last.to = pos + node.nodeSize;
      return;
    }
    ranges.push({ from: pos, to: pos + node.nodeSize, mark });
  });
  return ranges;
};

// The address a link that's its own address takes from its edited text: the
// text, behind the protocol the address had that the text didn't
const followedHref = (
  href: string,
  oldText: string,
  text: string
): string | undefined => {
  if (!oldText || !text || /\s/.test(text)) return undefined;
  if (href === oldText) return text;
  if (href.endsWith(`://${oldText}`)) {
    return href.slice(0, href.length - oldText.length) + text;
  }
  return undefined;
};

// An edit that sets a link's address and text itself, as applying a link
// does, carries this, so its link isn't taken for one being typed
const linkFollowsTextKey = new PluginKey("linkFollowsText");

/**
 * Keeps a link that's its own address, as an address typed into the text
 * is, at the address its text says as the text is edited. A link with a
 * name of its own keeps its address
 */
const LinkFollowsText = Extension.create({
  name: "linkFollowsText",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: linkFollowsTextKey,
        appendTransaction: (transactions, oldState, newState) => {
          if (
            !transactions.some((transaction) => transaction.docChanged) ||
            transactions.some((transaction) =>
              Boolean(transaction.getMeta(linkFollowsTextKey))
            )
          ) {
            return null;
          }
          const mapping = new Mapping();
          transactions.forEach((transaction) => {
            mapping.appendMapping(transaction.mapping);
          });
          const back = mapping.invert();
          const { tr } = newState;

          linkRanges(newState.doc, "link").forEach(({ from, to, mark }) => {
            const href = String(mark.attrs["href"] ?? "");
            const text = newState.doc.textBetween(from, to);
            if (text === href) return;
            const oldText = oldState.doc.textBetween(
              back.map(from, 1),
              back.map(to, -1)
            );
            const next = followedHref(href, oldText, text);
            // Its text no longer an address it links to, it keeps its own
            if (next === undefined || next === href || !isLinkable(next)) {
              return;
            }
            tr.addMark(
              from,
              to,
              mark.type.create({ ...mark.attrs, href: next })
            );
          });

          return tr.steps.length > 0 ? tr : null;
        }
      })
    ];
  }
});

export { LinkFollowsText, linkFollowsTextKey };

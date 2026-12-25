// What a string built from values is given for its locale: plural picks the
// form for a count by the locale's own plural categories ("one", "few",
// "many"…), number writes a number as the locale does
type StringFormatter = {
  plural: (
    count: number,
    forms: Partial<Record<Intl.LDMLPluralRule, string>> & {
      other: string;
    }
  ) => string;
  number: (value: number) => string;
};

// Every string the components show or announce, in English. An app adds
// other languages, or changes these, with LocalizedStringsProvider. A
// function takes the values the string is built from, and a formatter for
// its locale
type LocalizedString =
  | string
  | ((
      values: Record<string, string | number>,
      formatter: StringFormatter
    ) => string);

const EN_US = {
  "autocomplete.clear": "Clear selection",
  "breadcrumbs.showAll": "Show the whole path",
  "calendar.yearPicker": (values) =>
    `${String(values["monthYear"])}, year selector`,
  "closeButton.label": "Close",
  "colorPicker.label": "Color picker",
  "dateTimeSelector.back": "Back",
  "dateTimeSelector.centuries": "Centuries",
  "dateTimeSelector.days": "Select a day",
  "dateTimeSelector.hours": "Hours",
  "dateTimeSelector.months": "Months",
  "dateTimeSelector.options": (values, formatter) =>
    `(${String(values["count"])} ${formatter.plural(Number(values["count"]), { one: "option", other: "options" })})`,
  "dateTimeSelector.selectCentury": "Select a century",
  "dateTimeSelector.selectHour": (values) =>
    `Select an hour on ${String(values["day"])}`,
  "dateTimeSelector.selectTime": "Select a time",
  "dateTimeSelector.selectYear": "Select a year",
  "dateTimeSelector.times": "Times",
  "dateTimeSelector.years": "Years",
  "kbd.alt": "Alt",
  "kbd.capslock": "Caps Lock",
  "kbd.command": "Command",
  "kbd.ctrl": "Control",
  "kbd.delete": "Delete",
  "kbd.down": "Down",
  "kbd.end": "End",
  "kbd.enter": "Enter",
  "kbd.escape": "Escape",
  "kbd.fn": "Function",
  "kbd.help": "Help",
  "kbd.home": "Home",
  "kbd.left": "Left",
  "kbd.option": "Option",
  "kbd.pagedown": "Page Down",
  "kbd.pageup": "Page Up",
  "kbd.right": "Right",
  "kbd.shift": "Shift",
  "kbd.space": "Space",
  "kbd.tab": "Tab",
  "kbd.up": "Up",
  "kbd.windows": "Windows",
  "pagination.label": "Pagination",
  "pagination.page": (values) => `Page ${String(values["page"])}`,
  "richTextEditor.addColumnAfter": "Add column after",
  "richTextEditor.addColumnBefore": "Add column before",
  "richTextEditor.addRowAfter": "Add row below",
  "richTextEditor.addRowBefore": "Add row above",
  "richTextEditor.alignCenter": "Align center",
  "richTextEditor.alignJustify": "Justify",
  "richTextEditor.alignLeft": "Align left",
  "richTextEditor.alignRight": "Align right",
  "richTextEditor.alignment": "Alignment",
  "richTextEditor.apply": "Apply",
  "richTextEditor.blockquote": "Quote",
  "richTextEditor.bold": "Bold",
  "richTextEditor.bulletList": "Bulleted list",
  "richTextEditor.cancel": "Cancel",
  "richTextEditor.captionPlaceholder": "Add a caption",
  "richTextEditor.characters": (values, formatter) => {
    const count = Number(values["characters"]);
    const characters = `${formatter.number(count)} ${formatter.plural(count, { one: "character", other: "characters" })}`;
    if (values["words"] === undefined) return characters;
    const words = Number(values["words"]);
    return `${characters}, ${formatter.number(words)} ${formatter.plural(words, { one: "word", other: "words" })}`;
  },
  "richTextEditor.characterLimit": (values, formatter) =>
    `${formatter.number(Number(values["characters"]))} / ${formatter.number(Number(values["limit"]))}`,
  "richTextEditor.clearContent": "Clear content",
  "richTextEditor.clearFormatting": "Clear formatting",
  "richTextEditor.code": "Code",
  "richTextEditor.codeBlock": "Code block",
  "richTextEditor.copyLink": "Copy link",
  "richTextEditor.defaultColor": "Default",
  "richTextEditor.deleteColumn": "Delete column",
  "richTextEditor.deleteRow": "Delete row",
  "richTextEditor.deleteTable": "Delete table",
  "richTextEditor.editImage": "Edit image",
  "richTextEditor.editLink": "Edit link",
  "richTextEditor.editVideo": "Edit video",
  "richTextEditor.headerRow": "Header row",
  "richTextEditor.heading": (values) => `Heading ${String(values["level"])}`,
  "richTextEditor.highlightColor": "Highlight color",
  "richTextEditor.image": "Image",
  "richTextEditor.imageAddress": "Image URL",
  "richTextEditor.imageAlt": "Alt text",
  "richTextEditor.imageAltHint":
    "Describes the image to people who can't see it",
  "richTextEditor.imageOptions": "Image options",
  "richTextEditor.italic": "Italic",
  "richTextEditor.label": "Rich text editor",
  "richTextEditor.link": "Link",
  "richTextEditor.linkAddress": "URL",
  "richTextEditor.linkAddressError": "Use a web, email or phone address",
  "richTextEditor.linkCopied": "Copied",
  "richTextEditor.linkOptions": "Link options",
  "richTextEditor.linkText": "Text",
  "richTextEditor.noHighlight": "None",
  "richTextEditor.orderedList": "Numbered list",
  "richTextEditor.paragraph": "Paragraph",
  "richTextEditor.redo": "Redo",
  "richTextEditor.removeImage": "Remove image",
  "richTextEditor.removeVideo": "Remove video",
  "richTextEditor.strike": "Strikethrough",
  "richTextEditor.subscript": "Subscript",
  "richTextEditor.superscript": "Superscript",
  "richTextEditor.table": "Table",
  "richTextEditor.tableOptions": "Table options",
  "richTextEditor.tableSize": (values, formatter) => {
    const rows = Number(values["rows"]);
    const columns = Number(values["columns"]);
    return `${formatter.number(rows)} ${formatter.plural(rows, { one: "row", other: "rows" })}, ${formatter.number(columns)} ${formatter.plural(columns, { one: "column", other: "columns" })}`;
  },
  "richTextEditor.tableSizeGrid": "Table size",
  "richTextEditor.textStyle": (values) =>
    `Text style: ${String(values["style"])}`,
  "richTextEditor.textStyles": "Text styles",
  "richTextEditor.textColor": "Text color",
  "richTextEditor.toolbar": "Formatting",
  "richTextEditor.underline": "Underline",
  "richTextEditor.unlink": "Unlink",
  "richTextEditor.undo": "Undo",
  "richTextEditor.video": "Video",
  "richTextEditor.videoAddress": "Video URL",
  "richTextEditor.videoAddressError": (values) =>
    `Use a ${String(values["sites"])} link`,
  "richTextEditor.videoOptions": "Video options",
  "richTextEditor.videoTitle": "Title",
  "richTextEditor.videoTitleHint":
    "Names the video for people using a screen reader",
  "select.clear": "Clear selection",
  "select.clearHint": "Press backspace or delete to clear value",
  "tabs.scrollNext": "Scroll to next tabs",
  "tabs.scrollPrevious": "Scroll to previous tabs",
  "tree.loading": "Loading…"
} satisfies Record<string, LocalizedString>;

type LocalizedStringKey = keyof typeof EN_US;

export { EN_US };
export type { LocalizedString, LocalizedStringKey, StringFormatter };

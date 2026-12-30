import { describe, expect, it } from "vitest";
import { createTerria } from "../../test/terria";
import { messageWithEmail, openFeedbackForm } from "../feedbackLink.model";

describe("messageWithEmail", () => {
  it.each([
    ["where it asks for it", "Write to {{email}}.", "Write to a@b.com."],
    ["with spaces in the braces", "Write to {{ email }}.", "Write to a@b.com."],
    ["everywhere it asks", "{{email}} or {{email}}", "a@b.com or a@b.com"],
    ["after it, when it doesn't ask", "Write to", "Write to a@b.com"]
  ])("puts the email in a message %s", (_, message, expected) => {
    expect(messageWithEmail(message, "a@b.com")).toBe(expected);
  });
});

describe("openFeedbackForm", () => {
  it("opens the form, and leaves it open when asked again", () => {
    const { viewState } = createTerria();
    expect(viewState.feedbackFormIsVisible).toBe(false);

    openFeedbackForm(viewState);
    expect(viewState.feedbackFormIsVisible).toBe(true);

    openFeedbackForm(viewState);
    expect(viewState.feedbackFormIsVisible).toBe(true);
  });
});

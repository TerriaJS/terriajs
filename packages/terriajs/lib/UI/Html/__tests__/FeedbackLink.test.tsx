import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import english from "../../../../wwwroot/languages/en/translation.json";
import { ConfigStrata } from "../../../Models/Config/TerriaConfig";
import { renderWithTerria } from "../../test/renderWithTerria";
import { Html } from "../Html";
import { markdownToUncleanHtml } from "../markdownToUncleanHtml";

const renderText = async (text: string, feedbackUrl?: string) => {
  const { screen, ...rest } = await renderWithTerria(
    <Html underLevel={2}>{markdownToUncleanHtml(text)}</Html>,
    (terria) => {
      terria.configParameters.update(ConfigStrata.definition, {
        supportEmail: "help@example.com",
        ...(feedbackUrl && { feedbackUrl })
      });
    }
  );
  return { screen, text: screen.container, ...rest };
};

describe("<feedbacklink>", () => {
  it.each([
    [
      "email-message='Write to {{email}} today'",
      "Write to help@example.com today"
    ],
    ["email-message='Write to'", "Write to help@example.com"],
    ["", "For questions or feedback, please contact help@example.com"]
  ])(
    "without a feedback form, says who to write to: %s",
    async (attributes, says) => {
      const { screen, text } = await renderText(
        `<b>Sorry.</b> <feedbacklink ${attributes}></feedbacklink>`
      );
      await expect.element(text).toHaveTextContent(`Sorry. ${says}`);
      await expect
        .element(screen.getByRole("link", { name: "help@example.com" }))
        .toHaveAttribute("href", "mailto:help@example.com");
    }
  );

  it("keeps what's after it when it closes itself, as our messages write it", async () => {
    const { text } = await renderText(
      "<b>Sorry.</b> <feedbacklink email-message='Write to {{email}}'/>, or wait."
    );
    await expect
      .element(text)
      .toHaveTextContent("Sorry. Write to help@example.com, or wait.");
  });

  it("completes the network error's message", async () => {
    const { text } = await renderText(
      english.core.terriaError.networkRequestMessage
    );
    await expect
      .element(text)
      .toMatchTextContent(
        /If the problem persists, please report to help@example\.com/
      );
  });

  it.each([
    ["feedback-message='Tell us.'", "Tell us."],
    ["", english.models.raiseError.notificationFeedback]
  ])("with a feedback form, opens it: %s", async (attributes, name) => {
    const { screen, viewState } = await renderText(
      `<b>Sorry.</b> <feedbacklink ${attributes}></feedbacklink>`,
      "https://example.com/feedback"
    );

    await userEvent.click(screen.getByRole("link", { name }));

    expect(viewState.feedbackFormIsVisible).toBe(true);
  });

  it("has only the text of a link in its message, as it's a link itself", async () => {
    const { screen } = await renderText(
      "<feedbacklink feedback-message='Tell help@example.com'></feedbacklink>",
      "https://example.com/feedback"
    );
    const link = screen.getByRole("link", { name: "Tell help@example.com" });

    await expect.element(link).toBeVisible();
    expect(link.element().querySelector("a")).toBeNull();
  });

  it("leaves a notification alone, as it may be about something else", async () => {
    const { screen, terria } = await renderText(
      "<feedbacklink feedback-message='Tell us.'></feedbacklink>",
      "https://example.com/feedback"
    );
    const onDismiss = vi.fn();
    terria.notificationState.addNotificationToQueue({
      title: "Welcome",
      message: "Hello.",
      onDismiss
    });

    await userEvent.click(screen.getByRole("link", { name: "Tell us." }));

    expect(terria.notificationState.currentNotification?.title).toBe("Welcome");
    expect(onDismiss).not.toHaveBeenCalled();
  });
});

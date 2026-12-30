import { runInAction } from "mobx";
import type ViewState from "../../ReactViewModels/ViewState";

const EMAIL = /{{\s*email\s*}}/g;

/** A message with an email address where it says `{{email}}`, or after it */
export const messageWithEmail = (message: string, email: string): string => {
  const filled = message.replace(EMAIL, email);
  return filled === message ? `${message} ${email}` : filled;
};

/** Opens the feedback form */
export const openFeedbackForm = (viewState: ViewState): void =>
  runInAction(() => {
    viewState.feedbackFormIsVisible = true;
  });

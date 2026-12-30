import { Link } from "@terria/design-system";
import { observer } from "mobx-react";
import type { ReactElement, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import {
  defineCustomComponent,
  useCustomComponentContext
} from "./CustomComponents";
import { messageWithEmail, openFeedbackForm } from "./feedbackLink.model";
import { Html } from "./Html";
import { markdownToUncleanHtml } from "./markdownToUncleanHtml";

type FeedbackLinkProps = {
  /** What to press for the feedback form, where the map has one */
  feedbackMessage?: string;
  /** What to say where it hasn't, with the support email for `{{email}}` */
  emailMessage?: string;
  children?: ReactNode;
};

/** Where to send feedback: the map's form, or else its support email */
const FeedbackLink = observer(
  ({
    feedbackMessage,
    emailMessage,
    children
  }: FeedbackLinkProps): ReactElement => {
    const viewState = useViewState();
    const { t } = useTranslation();
    const { headingLevel } = useCustomComponentContext();
    const { supportEmail, configParameters } = viewState.terria;
    const defaultEmailMessage = t(
      ($) => $.models.raiseError.notificationFeedbackEmail,
      { email: supportEmail }
    );
    const emailText = emailMessage
      ? messageWithEmail(emailMessage, supportEmail)
      : defaultEmailMessage;

    return (
      <>
        {configParameters.feedbackUrl ? (
          <Link onPress={() => openFeedbackForm(viewState)}>
            {/* In one element, as the link lays each it holds out in a box of its own */}
            <span>
              <Html underLevel={headingLevel} isInteractive={false}>
                {markdownToUncleanHtml(
                  feedbackMessage ??
                    t(($) => $.models.raiseError.notificationFeedback),
                  { inline: true }
                )}
              </Html>
            </span>
          </Link>
        ) : (
          <Html underLevel={headingLevel}>
            {markdownToUncleanHtml(emailText, { inline: true })}
          </Html>
        )}
        {/* HTML has no tags that close themselves: written as one, it holds
            the text after it */}
        {children}
      </>
    );
  }
);

/**
 * `<feedbacklink>`: where to send feedback. Its attributes, each with a default:
 *
 * - `feedback-message`: the link to the feedback form, where the map has one
 * - `email-message`: what to say where it hasn't. The support email goes where
 *   it says `{{email}}`, or after it
 */
const feedbackLink = defineCustomComponent({
  name: "feedbacklink",
  parse: (attributes): FeedbackLinkProps => ({
    feedbackMessage: attributes["feedback-message"] || undefined,
    emailMessage: attributes["email-message"] || undefined
  }),
  component: FeedbackLink
});

export { FeedbackLink, feedbackLink };
export type { FeedbackLinkProps };

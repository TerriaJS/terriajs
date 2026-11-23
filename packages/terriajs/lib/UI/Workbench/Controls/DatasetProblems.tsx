import { Button, Disclosure, Popover } from "@terria/design-system";
import { AlertCircleIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { Parser } from "html-to-react";
import { observer } from "mobx-react";
import type { ReactElement, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { ProblemDetail, WorkbenchDataset } from "../workbench.model";
import "./DatasetProblems.css";

const htmlParser = Parser();
// React elements for a message's HTML, which markdownToHtml has made safe. The
// parser builds them from the HTML's own tags and attributes, typed only as any
const toReact = (html: string): ReactNode =>
  htmlParser.parse(html) as ReactNode;

// The errors behind a problem, each under the one it came from
const ProblemDetails = ({
  details
}: {
  details: readonly ProblemDetail[];
}): ReactElement => (
  <ul className="tjs-dataset-problems__list tjs-dataset-problems__details tds-stack tds-flex-gap-sm">
    {details.map((detail, index) => (
      <li key={index} className="tds-stack tds-flex-gap-xs">
        {detail.kind === "terria" ? (
          <>
            <div className="tds-body-xs">{toReact(detail.messageHtml)}</div>
            {detail.causes.length > 0 && (
              <ProblemDetails details={detail.causes} />
            )}
          </>
        ) : (
          <>
            <p className="tds-body-xs">{detail.message}</p>
            {detail.stack && (
              <pre className="tjs-dataset-problems__stack tds-body-xs">
                {detail.stack}
              </pre>
            )}
          </>
        )}
      </li>
    ))}
  </ul>
);

type DatasetProblemsProps = {
  dataset: WorkbenchDataset;
  className?: string;
};

/**
 * A warning of a dataset's problems loading, which shows them in a popup, each
 * with the errors behind it as developer details, on asking. No tooltip, as
 * with the card's other buttons. Left out while there are none
 */
const DatasetProblems = observer(
  ({ dataset, className }: DatasetProblemsProps): ReactElement | null => {
    const { t } = useTranslation();

    if (dataset.problems.length === 0) {
      return null;
    }

    return (
      <Popover>
        <Button
          size="sm"
          variant="ghost"
          isIconOnly
          aria-label={t(($) => $.workbench.showErrors)}
          className={clsx("tjs-dataset-problems", className)}
        >
          <AlertCircleIcon aria-hidden className="tjs-dataset-problems__icon" />
        </Button>
        <Popover.Content
          placement="bottom end"
          className="tjs-dataset-problems__popup"
        >
          <Popover.Dialog
            aria-label={t(($) => $.workbench.problemsLoading, {
              name: dataset.name
            })}
          >
            <Popover.Arrow />
            <ul className="tjs-dataset-problems__list tds-stack tds-flex-gap-md">
              {dataset.problems.map((problem, index) => (
                <li key={index} className="tds-stack tds-flex-gap-xs">
                  <p className="tds-body-sm tds-medium">{problem.title}</p>
                  <div className="tds-body-sm">
                    {toReact(problem.messageHtml)}
                  </div>
                  {problem.details.length > 0 && (
                    // Set apart from the message on a panel of its own, its
                    // details in smaller text, as they're for developers
                    <div className="tjs-dataset-problems__developer">
                      <Disclosure>
                        <Disclosure.Heading className="tds-body-sm">
                          <Disclosure.Trigger>
                            {t(($) => $.models.raiseError.developerDetails)}
                            <Disclosure.Indicator />
                          </Disclosure.Trigger>
                        </Disclosure.Heading>
                        <Disclosure.Content>
                          {/* Its own box, so the disclosure spaces it from
                              the heading */}
                          <div>
                            <ProblemDetails details={problem.details} />
                          </div>
                        </Disclosure.Content>
                      </Disclosure>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Popover.Dialog>
        </Popover.Content>
      </Popover>
    );
  }
);

export { DatasetProblems };
export type { DatasetProblemsProps };

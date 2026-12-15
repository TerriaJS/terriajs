import { Modal, Tabs } from "@terria/design-system";
import { StackFrontIcon } from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import { useRef, type ReactElement } from "react";
import { useKeyboard } from "react-aria";
import { useTranslation } from "react-i18next";
import {
  DATA_CATALOG_NAME,
  USER_DATA_NAME
} from "../../ReactViewModels/ViewState";
import { useViewState } from "../../ReactViewModels/ViewStateContext";
import { CatalogTree } from "./Catalog/CatalogTree";
import { DataPreview } from "./Preview/DataPreview";
import { showExplorerSection } from "./explorer.model";
import "./ExplorerWindow.css";

type ExplorerWindowProps = {
  className?: string;
};

/**
 * The data catalogue and the user's own data, in a window over the map: the
 * catalogue beside a preview of what's chosen in it. Opens from the side
 * panel's data buttons; the user's own data is left out when the map's config
 * turns it off. F6, or Shift+F6, moves between the catalogue and the preview:
 * to the catalogue's current row, or the preview as a whole
 */
const ExplorerWindow = observer(
  ({ className }: ExplorerWindowProps): ReactElement => {
    const viewState = useViewState();
    const { t } = useTranslation();
    const showsUserData =
      !viewState.terria.configParameters.disableUserAddedData;
    const catalogueRef = useRef<HTMLElement>(null);
    const previewRef = useRef<HTMLElement>(null);

    const { keyboardProps } = useKeyboard({
      onKeyDown: (event) => {
        // React Aria stops every key here unless it's passed on: Escape
        // still has to close the window
        if (event.key !== "F6" || event.altKey || event.ctrlKey) {
          event.continuePropagation();
          return;
        }

        event.preventDefault();
        if (previewRef.current?.contains(document.activeElement)) {
          // The tree puts focus back on its current row
          catalogueRef.current
            ?.querySelector<HTMLElement>('[role="treegrid"]')
            ?.focus();
        } else {
          previewRef.current?.focus();
        }
      }
    });

    return (
      <Modal.Backdrop
        isOpen={viewState.explorerPanelIsVisible}
        onOpenChange={(isOpen) => {
          if (!isOpen) viewState.closeCatalog();
        }}
      >
        <Modal.Container className={clsx("tjs-explorer-window", className)}>
          <Modal.Dialog>
            <Tabs
              selectedKey={viewState.activeTabCategory}
              onSelectionChange={(key) =>
                showExplorerSection(viewState, String(key))
              }
              className="tjs-explorer-window__tabs"
              variant="secondary"
            >
              <div className="tjs-explorer-window__header">
                <Modal.Header>
                  <Modal.Icon>
                    <StackFrontIcon />
                  </Modal.Icon>
                  <Modal.Heading>
                    {t(($) => $.addData.dataCatalogue)}
                  </Modal.Heading>
                  <Modal.CloseTrigger
                    aria-label={t(($) => $.addData.closeDataPanel)}
                  />
                </Modal.Header>
                <Tabs.List
                  aria-label={t(($) => $.addData.modalTitle)}
                  className="tjs-explorer-window__tabs-list"
                >
                  <Tabs.Tab id={DATA_CATALOG_NAME}>
                    {t(($) => $.addData.data)}
                    <Tabs.Indicator />
                  </Tabs.Tab>
                  {showsUserData && (
                    <Tabs.Tab id={USER_DATA_NAME}>
                      {t(($) => $.addData.myData)}
                      <Tabs.Indicator />
                    </Tabs.Tab>
                  )}
                </Tabs.List>
              </div>
              <Modal.Body className="tds-p-0">
                <Tabs.Panel
                  id={DATA_CATALOG_NAME}
                  className="tjs-explorer-window__panel tds-p-0"
                >
                  <div {...keyboardProps} className="tjs-explorer-window__data">
                    <section
                      ref={catalogueRef}
                      aria-label={t(($) => $.addData.browseDataCatalogue)}
                      className="tjs-explorer-window__catalogue"
                    >
                      <CatalogTree />
                    </section>
                    <section
                      ref={previewRef}
                      // F6 comes here, then Tab goes on into it
                      tabIndex={-1}
                      aria-label={t(($) => $.catalogItem.preview)}
                      className="tjs-explorer-window__preview"
                    >
                      <DataPreview />
                    </section>
                  </div>
                </Tabs.Panel>
                {showsUserData && <Tabs.Panel id={USER_DATA_NAME} />}
              </Modal.Body>
            </Tabs>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    );
  }
);

export { ExplorerWindow };
export type { ExplorerWindowProps };

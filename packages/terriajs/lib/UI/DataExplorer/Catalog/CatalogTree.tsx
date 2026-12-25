import { Button, Spinner, TooltipPrimitive, Tree } from "@terria/design-system";
import {
  AlertCircleIcon,
  FolderIcon,
  FolderOpenIcon,
  MapIcon
} from "@terria/design-system-icons";
import { clsx } from "clsx";
import { observer } from "mobx-react";
import type { TFunction } from "i18next";
import { useEffect, type ReactElement, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import GroupMixin from "../../../ModelMixins/GroupMixin";
import type { BaseModel } from "../../../Models/Definition/Model";
import { useViewState } from "../../../ReactViewModels/ViewStateContext";
import "./CatalogTree.css";
import {
  catalogMembers,
  catalogName,
  datasetCount,
  type DatasetCount,
  groupLoadFailed,
  groupMembers,
  isEmptyGroup,
  isLoadingGroup,
  lastGroupLoadFailed,
  loadGroupAgain,
  openGroupIds,
  previewCatalogMember,
  setOpenGroups
} from "./dataCatalog.model";

type CatalogTreeProps = {
  className?: string;
};

// A group's name with how many datasets it holds, as its row is read
const groupLabel = (
  t: TFunction,
  name: string,
  { count, isComplete }: DatasetCount
): string => {
  if (isComplete) return t(($) => $.dataCatalog.groupDatasets, { name, count });
  if (count > 0)
    return t(($) => $.dataCatalog.groupSomeDatasets, { name, count });
  return name;
};

type CatalogTreeNoteProps = {
  id: string;
  text: string;
  children?: ReactNode;
};

// A row inside an open group that says why it shows no members, with what can
// be done about it: nothing to choose, so it's disabled, but still reached
const CatalogTreeNote = ({
  id,
  text,
  children
}: CatalogTreeNoteProps): ReactElement => (
  <Tree.Item
    id={id}
    textValue={text}
    isDisabled
    className="tjs-catalog-tree__note"
  >
    <Tree.ItemContent>
      <Tree.Indicator />
      <Tree.ItemLabel>{text}</Tree.ItemLabel>
      {children}
    </Tree.ItemContent>
  </Tree.Item>
);

type LoadGroupAgainButtonProps = {
  group: GroupMixin.Instance;
};

// On a group's row that couldn't load: says so, and loads it again
const LoadGroupAgainButton = ({
  group
}: LoadGroupAgainButtonProps): ReactElement => {
  const { t } = useTranslation();
  const label = t(($) => $.dataCatalog.groupLoadAgain);

  return (
    <TooltipPrimitive>
      <Button
        size="sm"
        variant="ghost"
        isIconOnly
        aria-label={label}
        onPress={() => void loadGroupAgain(group)}
      >
        <AlertCircleIcon aria-hidden className="tjs-catalog-tree__error-icon" />
      </Button>
      <TooltipPrimitive.Content>
        <TooltipPrimitive.Arrow />
        {label}
      </TooltipPrimitive.Content>
    </TooltipPrimitive>
  );
};

type CatalogTreeItemProps = {
  member: BaseModel;
};

// A member's row, with an open group's members nested in it. A group is read
// with how many datasets it holds, where that's known. Each row follows only its
// own member: a group that changes re-renders its row, not the others
const CatalogTreeItem = observer(
  ({ member }: CatalogTreeItemProps): ReactElement => {
    const { t } = useTranslation();
    const isGroup = GroupMixin.isMixedInto(member);
    const name = catalogName(member);
    const count = isGroup ? datasetCount(member) : undefined;
    const isOpen = isGroup && member.isOpen;

    // An open group's members load whenever it's shown open: opened here, or
    // open from the start. Loading also tells them which group they're in
    useEffect(() => {
      if (isOpen) void member.loadMembers();
    }, [member, isOpen]);

    return (
      <Tree.Item
        id={member.uniqueId}
        textValue={name}
        aria-label={count ? groupLabel(t, name, count) : name}
        hasChildItems={isGroup}
      >
        <Tree.ItemContent>
          <Tree.Indicator />
          {!isGroup && <MapIcon aria-hidden />}
          {isGroup &&
            (isOpen ? (
              <FolderOpenIcon aria-hidden />
            ) : (
              <FolderIcon aria-hidden />
            ))}
          <Tree.ItemLabel>{name}</Tree.ItemLabel>
          {isGroup && !isOpen && isLoadingGroup(member) && (
            <span className="tjs-catalog-tree__row-status">
              <Spinner
                size="sm"
                aria-label={t(($) => $.dataCatalog.groupLoading)}
              />
            </span>
          )}
          {isGroup && !isOpen && groupLoadFailed(member) && (
            <span className="tjs-catalog-tree__row-status">
              <LoadGroupAgainButton group={member} />
            </span>
          )}
        </Tree.ItemContent>
        {isGroup &&
          member.isOpen &&
          groupMembers(member).map((child) => (
            <CatalogTreeItem key={child.uniqueId} member={child} />
          ))}
        {isOpen && isLoadingGroup(member) && !lastGroupLoadFailed(member) && (
          <Tree.LoadMoreItem isLoading />
        )}
        {isGroup && member.isOpen && lastGroupLoadFailed(member) && (
          <CatalogTreeNote
            id={`${member.uniqueId}#failed`}
            text={t(($) => $.dataCatalog.groupLoadError)}
          >
            <Button
              size="sm"
              variant="outline"
              isPending={isLoadingGroup(member)}
              pendingLabel={t(($) => $.dataCatalog.groupLoading)}
              onPress={() => void loadGroupAgain(member)}
            >
              {t(($) => $.dataCatalog.groupRetry)}
            </Button>
          </CatalogTreeNote>
        )}
        {isGroup && member.isOpen && isEmptyGroup(member) && (
          <CatalogTreeNote
            id={`${member.uniqueId}#empty`}
            text={t(($) => $.dataCatalog.groupEmpty)}
          />
        )}
      </Tree.Item>
    );
  }
);

/**
 * The data catalogue's groups and datasets. A group opens to show its members,
 * loading them the first time; choosing a row previews it
 */
const CatalogTree = observer(
  ({ className }: CatalogTreeProps): ReactElement => {
    const viewState = useViewState();
    const { terria } = viewState;
    const { t } = useTranslation();
    const members = catalogMembers(terria);
    const previewed = viewState.previewedItem?.uniqueId;

    return (
      <Tree
        aria-label={t(($) => $.addData.dataCatalogue)}
        variant="secondary"
        selectionMode="single"
        disallowEmptySelection
        // React Aria would take Escape to clear a selection that can't be
        // empty, so the window around the catalogue never saw it
        escapeKeyBehavior="none"
        disabledBehavior="selection"
        expandedKeys={openGroupIds(members)}
        onExpandedChange={(expanded) =>
          setOpenGroups(terria, members, expanded)
        }
        selectedKeys={previewed ? [previewed] : []}
        onSelectionChange={(selection) => {
          if (selection === "all") return;
          for (const id of selection) void previewCatalogMember(viewState, id);
        }}
        className={clsx("tjs-catalog-tree", className)}
      >
        {members.map((member) => (
          <CatalogTreeItem key={member.uniqueId} member={member} />
        ))}
      </Tree>
    );
  }
);

export { CatalogTree };
export type { CatalogTreeProps };

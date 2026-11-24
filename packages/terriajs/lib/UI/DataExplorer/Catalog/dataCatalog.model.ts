import { runInAction } from "mobx";
import type { Key } from "react-aria-components";
import CatalogMemberMixin, {
  getName
} from "../../../ModelMixins/CatalogMemberMixin";
import GroupMixin from "../../../ModelMixins/GroupMixin";
import ReferenceMixin from "../../../ModelMixins/ReferenceMixin";
import CatalogGroup from "../../../Models/Catalog/CatalogGroup";
import CommonStrata from "../../../Models/Definition/CommonStrata";
import hasTraits from "../../../Models/Definition/hasTraits";
import { BaseModel } from "../../../Models/Definition/Model";
import type Terria from "../../../Models/Terria";
import type ViewState from "../../../ReactViewModels/ViewState";
import CatalogMemberReferenceTraits from "../../../Traits/TraitsClasses/CatalogMemberReferenceTraits";

/** A member as the catalogue shows it: a loaded reference as what it refers to */
const shown = (member: BaseModel): BaseModel =>
  ReferenceMixin.isMixedInto(member) && member.nestedTarget !== undefined
    ? member.nestedTarget
    : member;

/** The catalogue's top-level members, without the user's own data */
export const catalogMembers = (terria: Terria): BaseModel[] =>
  terria.catalog.group.memberModels
    .filter((member) => member !== terria.catalog.userAddedDataGroup)
    .map(shown);

/** A group's members, as the catalogue shows them */
export const groupMembers = (group: GroupMixin.Instance): BaseModel[] =>
  group.memberModels.map(shown);

/** A member's name in the catalogue */
export const catalogName = (member: BaseModel): string =>
  (CatalogMemberMixin.isMixedInto(member) ? member.nameInCatalog : undefined) ??
  getName(member);

/**
 * How many datasets a group holds, in its subgroups too. Not complete while a
 * subgroup's members haven't loaded: it's then at least `count`
 */
export type DatasetCount = { count: number; isComplete: boolean };

// A catalogue group's members are in its config; another group's are known
// once they've loaded
const membersKnown = (group: GroupMixin.Instance): boolean =>
  group instanceof CatalogGroup ||
  (group.loadMembersResult !== undefined && !group.loadMembersResult.error);

/**
 * Whether a group is loading what it holds: its metadata first, as a WMS
 * group's GetCapabilities, then its members
 */
export const isLoadingGroup = (group: GroupMixin.Instance): boolean =>
  (CatalogMemberMixin.isMixedInto(group) && group.isLoading) ||
  group.isLoadingMembers;

/**
 * Whether a group's last load failed, for its metadata or its members. It
 * stays failed while it loads again, until that load succeeds
 */
export const lastGroupLoadFailed = (group: GroupMixin.Instance): boolean =>
  (CatalogMemberMixin.isMixedInto(group) &&
    group.loadMetadataResult?.error !== undefined) ||
  group.loadMembersResult?.error !== undefined;

/** Whether a group failed to load what it holds, and isn't loading again */
export const groupLoadFailed = (group: GroupMixin.Instance): boolean =>
  !isLoadingGroup(group) && lastGroupLoadFailed(group);

/** Whether a group's members have loaded, and there are none */
export const isEmptyGroup = (group: GroupMixin.Instance): boolean =>
  membersKnown(group) &&
  !isLoadingGroup(group) &&
  group.memberModels.length === 0;

export const datasetCount = (member: BaseModel): DatasetCount => {
  if (ReferenceMixin.isMixedInto(member) && member.nestedTarget === undefined) {
    // Not loaded: a reference to a group holds an unknown number
    return hasTraits(member, CatalogMemberReferenceTraits, "isGroup") &&
      member.isGroup
      ? { count: 0, isComplete: false }
      : { count: 1, isComplete: true };
  }
  if (!GroupMixin.isMixedInto(member)) return { count: 1, isComplete: true };
  if (!membersKnown(member)) return { count: 0, isComplete: false };
  return groupMembers(member)
    .map(datasetCount)
    .reduce(
      (total, { count, isComplete }) => ({
        count: total.count + count,
        isComplete: total.isComplete && isComplete
      }),
      { count: 0, isComplete: true }
    );
};

/** The ids of the open groups among `members`, and inside them */
export const openGroupIds = (members: readonly BaseModel[]): string[] =>
  members.flatMap((member) =>
    GroupMixin.isMixedInto(member) && member.isOpen && member.uniqueId
      ? [member.uniqueId, ...openGroupIds(groupMembers(member))]
      : []
  );

/** Opens or closes a group, loading its members as it opens */
const setGroupOpen = async (
  group: GroupMixin.Instance,
  isOpen: boolean
): Promise<void> => {
  runInAction(() => group.setTrait(CommonStrata.user, "isOpen", isOpen));
  if (isOpen) (await group.loadMembers()).raiseError(group.terria);
};

/** Whether a member's details, its metadata, are loading */
export const isLoadingDetails = (member: BaseModel): boolean =>
  CatalogMemberMixin.isMixedInto(member) && member.isLoadingMetadata;

/** Whether a member's details, its metadata, couldn't load */
export const detailsLoadFailed = (member: BaseModel): boolean =>
  CatalogMemberMixin.isMixedInto(member) &&
  !member.isLoadingMetadata &&
  member.loadMetadataResult?.error !== undefined;

/** Loads a member's details that couldn't load again, from the start */
export const loadDetailsAgain = async (member: BaseModel): Promise<void> => {
  if (!CatalogMemberMixin.isMixedInto(member)) return;

  (await member.loadMetadata(true)).raiseError(member.terria);
};

/** Loads a group that couldn't load again, from the start */
export const loadGroupAgain = async (
  group: GroupMixin.Instance
): Promise<void> => {
  (await group.loadMembers(true)).raiseError(group.terria);
};

/**
 * Opens the groups among `members` whose ids `expanded` has, and closes the
 * open ones it hasn't
 */
export const setOpenGroups = (
  terria: Terria,
  members: readonly BaseModel[],
  expanded: ReadonlySet<Key>
): void => {
  const open = new Set(openGroupIds(members));
  const toggled = [
    ...[...expanded].filter((id) => !open.has(String(id))),
    ...[...open].filter((id) => !expanded.has(id))
  ];
  for (const id of toggled) {
    const group = terria.getModelById(BaseModel, String(id));
    if (GroupMixin.isMixedInto(group)) {
      void setGroupOpen(group, expanded.has(id));
    }
  }
};

/** Previews a catalogue member, by id, loading what the preview shows of it */
export const previewCatalogMember = async (
  viewState: ViewState,
  id: Key
): Promise<void> => {
  const member = viewState.terria.getModelById(BaseModel, String(id));
  if (!member) return;
  // Previewing a group leaves it open or closed as it is
  const isOpen = GroupMixin.isMixedInto(member) ? member.isOpen : true;
  (await viewState.viewCatalogMember(member, isOpen)).raiseError(
    viewState.terria
  );
};

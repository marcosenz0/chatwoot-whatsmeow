<script setup>
import {
  ref,
  unref,
  provide,
  computed,
  watch,
  onMounted,
  onBeforeUnmount,
} from 'vue';
import { useStore } from 'vuex';
import { useRoute, useRouter } from 'vue-router';
import { useEventListener, useWindowSize } from '@vueuse/core';
import {
  useMapGetter,
  useFunctionGetter,
} from 'dashboard/composables/store.js';

import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import ConversationFilter from 'next/filter/ConversationFilter.vue';
import SaveCustomView from 'next/filter/SaveCustomView.vue';
import DeleteCustomViews from 'dashboard/routes/dashboard/customviews/DeleteCustomViews.vue';
import TeleportWithDirection from 'dashboard/components-next/TeleportWithDirection.vue';
import ConversationResolveAttributesModal from 'dashboard/components-next/ConversationWorkflow/ConversationResolveAttributesModal.vue';
import ConversationApi from 'dashboard/api/inbox/conversation';

import { useUISettings } from 'dashboard/composables/useUISettings';
import { useAlert, useTrack } from 'dashboard/composables';
import { useBulkActions } from 'dashboard/composables/chatlist/useBulkActions';
import { useConversationStatsRefetch } from 'dashboard/composables/chatlist/useConversationStatsRefetch';
import { useFilter } from 'shared/composables/useFilter';
import { useI18n } from 'vue-i18n';
import {
  useCamelCase,
  useSnakeCase,
} from 'dashboard/composables/useTransformKeys';
import { useEmitter } from 'dashboard/composables/emitter';
import {
  CMD_MARK_UNREAD,
  CMD_SWITCH_TAB,
} from 'dashboard/helper/commandbar/events';
import { useConversationRequiredAttributes } from 'dashboard/composables/useConversationRequiredAttributes';

import { emitter } from 'shared/helpers/mitt';

import wootConstants from 'dashboard/constants/globals';
import { parseRouteFilters } from 'dashboard/helper/validations';
import languages from 'dashboard/components/widgets/conversation/advancedFilterItems/languages';
import countries from 'shared/constants/countries';
import { generateValuesForEditCustomViews } from 'dashboard/helper/customViewsHelper';
import { useConversationRoutePath } from 'dashboard/composables/useConversationRoutePath';
import {
  getUserPermissions,
  filterItemsByPermission,
} from 'dashboard/helper/permissionsHelper.js';
import { ASSIGNEE_TYPE_TAB_PERMISSIONS } from 'dashboard/constants/permissions.js';
import { BUS_EVENTS } from 'shared/constants/busEvents';
import filterQueryGenerator from '../helper/filterQueryGenerator.js';
import advancedFilterOptions from './widgets/conversation/advancedFilterItems';
import { createFiltersMatcher } from '../store/modules/conversations/helpers/filterHelpers';
import {
  filterByHiddenGroups,
  isWhatsmeowGroupConversation,
  isTelegramConversationHidden,
  sortComparator,
} from '../store/modules/conversations/helpers';
import { CONVERSATION_EVENTS } from '../helper/AnalyticsHelper/events';
import ConversationBulkActions from './widgets/conversation/conversationBulkActions/Index.vue';
import ChatTypeTabs from './widgets/ChatTypeTabs.vue';
import ConversationList from './ConversationList.vue';
import ChatListHeader from './ChatListHeader.vue';
import MessageHistoryPanel from './widgets/whatsmeow/MessageHistoryPanel.vue';

const props = defineProps({
  conversationInbox: { type: [String, Number], default: 0 },
  teamId: { type: [String, Number], default: 0 },
  label: { type: String, default: '' },
  conversationType: { type: String, default: '' },
  foldersId: { type: [String, Number], default: 0 },
  showConversationList: { default: true, type: Boolean },
  isOnExpandedLayout: { default: false, type: Boolean },
});

const emit = defineEmits(['conversationLoad']);
const { uiSettings, updateUISettings } = useUISettings();
const { width: windowWidth } = useWindowSize();
const { t } = useI18n();
const router = useRouter();
const route = useRoute();
const store = useStore();
const showStarredMessages = ref(false);
const starredConversation = ref(null);
const deletedMessages = ref(false);
useEmitter(BUS_EVENTS.WHATSMEOW_STARRED_MESSAGES, ({ conversationId } = {}) => {
  deletedMessages.value = false;
  starredConversation.value = conversationId || null;
  showStarredMessages.value = true;
});
useEmitter(BUS_EVENTS.WHATSMEOW_DELETED_MESSAGES, ({ conversationId } = {}) => {
  deletedMessages.value = true;
  starredConversation.value = conversationId || null;
  showStarredMessages.value = true;
});
const { buildConversationPath, buildConversationListPath } =
  useConversationRoutePath();

const MIN_LIST_WIDTH = 280;
const maxListWidth = computed(() => (windowWidth.value >= 1536 ? 412 : 340));
const resizedListWidth = ref(null);
const listWidth = computed(() =>
  Math.max(
    MIN_LIST_WIDTH,
    Math.min(
      maxListWidth.value,
      resizedListWidth.value ??
        uiSettings.value.conversation_list_width ??
        maxListWidth.value
    )
  )
);
const isResizingList = ref(false);
let resizeStartX = 0;
let resizeStartWidth = 0;

const onListResizeStart = event => {
  if (event.button !== 0) return;
  isResizingList.value = true;
  resizeStartX = event.clientX;
  resizeStartWidth = listWidth.value;
  document.body.classList.add('cursor-col-resize', 'select-none');
  event.preventDefault();
};

const onListResizeMove = event => {
  if (!isResizingList.value) return;
  const direction = document.documentElement.dir === 'rtl' ? -1 : 1;
  resizedListWidth.value = Math.max(
    MIN_LIST_WIDTH,
    Math.min(
      maxListWidth.value,
      resizeStartWidth + (event.clientX - resizeStartX) * direction
    )
  );
};

const onListResizeEnd = () => {
  if (!isResizingList.value) return;
  isResizingList.value = false;
  document.body.classList.remove('cursor-col-resize', 'select-none');
  updateUISettings({ conversation_list_width: listWidth.value });
};

useEventListener(document, 'pointermove', onListResizeMove);
useEventListener(document, 'pointerup', onListResizeEnd);
useEventListener(document, 'pointercancel', onListResizeEnd);
useEventListener(window, 'blur', onListResizeEnd);
onBeforeUnmount(onListResizeEnd);

const resolveAttributesModalRef = ref(null);

const activeAssigneeTab = ref(wootConstants.ASSIGNEE_TYPE.ME);
const activeStatus = ref(wootConstants.STATUS_TYPE.OPEN);
const sortOptions = useMapGetter('getConversationSortOptions');
const accountUIFlags = useMapGetter('accounts/getUIFlags');
const defaultSort = computed(() =>
  sortOptions.value.includes(wootConstants.SORT_BY_TYPE.LAST_MESSAGE_AT_DESC)
    ? wootConstants.SORT_BY_TYPE.LAST_MESSAGE_AT_DESC
    : wootConstants.SORT_BY_TYPE.LAST_ACTIVITY_AT_DESC
);
const activeSortBy = ref(defaultSort.value);
const showAdvancedFilters = ref(false);
// chatsOnView is to store the chats that are currently visible on the screen,
// which mirrors the conversationList.
const chatsOnView = ref([]);
const foldersQuery = useMapGetter('getAppliedConversationFiltersQuery');
const showAddFoldersModal = ref(false);
const showDeleteFoldersModal = ref(false);
const appliedFilter = ref([]);
const isConversationSearchActive = ref(false);
const isConversationSearchLoading = ref(false);
const conversationSearchQuery = ref('');
const conversationSearchResults = ref([]);
const advancedFilterTypes = ref(
  advancedFilterOptions.map(filter => ({
    ...filter,
    attributeName: t(`FILTER.ATTRIBUTES.${filter.attributeI18nKey}`),
  }))
);

const CONVERSATION_SEARCH_DEBOUNCE = 300;
let conversationSearchTimer = null;
let conversationSearchRequestToken = 0;

const currentUser = useMapGetter('getCurrentUser');
const currentAccountId = useMapGetter('getCurrentAccountId');
const pinnedSettingsKey = computed(
  () => `pinned_conversations_${currentAccountId.value}`
);
const pinnedConversationIds = computed(() => {
  const ids = uiSettings.value[pinnedSettingsKey.value];
  return Array.isArray(ids) ? ids.map(Number).filter(Number.isFinite) : [];
});
const chatLists = useMapGetter('getFilteredConversations');
const mineChatsList = useMapGetter('getMineChats');
const allChatList = useMapGetter('getAllStatusChats');
const unAssignedChatsList = useMapGetter('getUnAssignedChats');
const groupChatsList = useMapGetter('getGroupChats');
const participatingChatsList = useMapGetter('getParticipatingChats');
const chatListLoading = useMapGetter('getChatListLoadingStatus');
const activeInbox = useMapGetter('getSelectedInbox');
const conversationStats = useMapGetter('conversationStats/getStats');
const appliedFilters = useMapGetter('getAppliedConversationFiltersV2');
const appliedContactFilter = useMapGetter('getAppliedContactFilter');
const folders = useMapGetter('customViews/getConversationCustomViews');
const agentList = useMapGetter('agents/getAgents');
const teamsList = useMapGetter('teams/getTeams');
const inboxesList = useMapGetter('inboxes/getInboxes');
const campaigns = useMapGetter('campaigns/getAllCampaigns');
const labels = useMapGetter('labels/getLabels');
const pipelines = useMapGetter('pipelines/getPipelines');
const pipelineStages = useMapGetter('pipelines/getPipelineStageOptions');
// We can't useFunctionGetter here since it needs to be called on setup?
const getTeamFn = useMapGetter('teams/getTeam');
const getConversationById = useMapGetter('getConversationById');

const {
  selectedConversations,
  selectedInboxes,
  selectConversation,
  deSelectConversation,
  selectAllConversations,
  resetBulkActions,
  isConversationSelected,
  onAssignAgent,
  onAssignLabels,
  onRemoveLabels,
} = useBulkActions();

const {
  initializeStatusAndAssigneeFilterToModal,
  initializeInboxTeamAndLabelFilterToModal,
} = useFilter({
  filteri18nKey: 'FILTER',
  attributeModel: 'conversation_attribute',
});

const { checkMissingAttributes } = useConversationRequiredAttributes();

// computed

const hasAppliedFilters = computed(() => appliedFilters.value.length !== 0);

const activeFolder = computed(() => {
  if (props.foldersId) {
    const activeView = folders.value.filter(
      view => view.id === Number(props.foldersId)
    );
    const [firstValue] = activeView;
    return firstValue;
  }
  return undefined;
});

const getContact = useMapGetter('contacts/getContact');
const folderContactId = useMapGetter('customViews/getActiveFolderContactId');

const activeFolderName = computed(() => activeFolder.value?.name);

const hasActiveFolders = computed(() =>
  Boolean(activeFolder.value && props.foldersId !== 0)
);

const hasAppliedFiltersOrActiveFolders = computed(
  () => hasAppliedFilters.value || hasActiveFolders.value
);

const GROUP_VISIBILITY_TABS = [
  wootConstants.ASSIGNEE_TYPE.ME,
  wootConstants.ASSIGNEE_TYPE.UNASSIGNED,
  wootConstants.ASSIGNEE_TYPE.ALL,
];

const visibleAssigneeTabs = computed(() => {
  const tabs = uiSettings.value.conversations_visible_tabs;
  return Array.isArray(tabs)
    ? [wootConstants.ASSIGNEE_TYPE.ALL, ...tabs]
    : Object.values(wootConstants.ASSIGNEE_TYPE);
});

const shownGroupTabs = computed(() => {
  const tabs = uiSettings.value.conversations_show_groups_in_tabs;
  return Array.isArray(tabs) ? tabs : [];
});

const hiddenGroupTabs = computed(() =>
  GROUP_VISIBILITY_TABS.filter(tab => !shownGroupTabs.value.includes(tab))
);

const currentUserDetails = computed(() => {
  const { id, name } = currentUser.value;
  return { id, name };
});

const userPermissions = computed(() =>
  getUserPermissions(currentUser.value, currentAccountId.value)
);

const assigneeTabItems = computed(() =>
  filterItemsByPermission(
    ASSIGNEE_TYPE_TAB_PERMISSIONS,
    userPermissions.value,
    item => item.permissions
  )
    .filter(({ key }) => visibleAssigneeTabs.value.includes(key))
    .map(({ key, count: countKey }) => ({
      key,
      name: t(`CHAT_LIST.ASSIGNEE_TYPE_TABS.${key}`),
      count: conversationStats.value[countKey] || 0,
    }))
);

const showAssigneeInConversationCard = computed(
  () =>
    hasAppliedFiltersOrActiveFolders.value ||
    activeAssigneeTab.value === wootConstants.ASSIGNEE_TYPE.ALL ||
    activeAssigneeTab.value === wootConstants.ASSIGNEE_TYPE.GROUPS
);

const currentPageFilterKey = computed(() =>
  hasAppliedFiltersOrActiveFolders.value
    ? 'appliedFilters'
    : activeAssigneeTab.value
);

const inbox = useFunctionGetter('inboxes/getInbox', activeInbox);
const currentPage = useFunctionGetter(
  'conversationPage/getCurrentPageFilter',
  activeAssigneeTab
);
const currentFiltersPage = useFunctionGetter(
  'conversationPage/getCurrentPageFilter',
  currentPageFilterKey
);
const hasCurrentPageEndReached = useFunctionGetter(
  'conversationPage/getHasEndReached',
  currentPageFilterKey
);

const conversationCustomAttributes = useFunctionGetter(
  'attributes/getAttributesByModel',
  'conversation_attribute'
);

const activeAssigneeTabCount = computed(() => {
  const count = assigneeTabItems.value.find(
    item => item.key === activeAssigneeTab.value
  )?.count;
  return count;
});

const conversationListPagination = computed(() => {
  const conversationsPerPage = 25;
  const hasChatsOnView =
    chatsOnView.value &&
    Array.isArray(chatsOnView.value) &&
    !chatsOnView.value.length;
  const isNoFiltersOrFoldersAndChatListNotEmpty =
    !hasAppliedFiltersOrActiveFolders.value && hasChatsOnView;
  const isUnderPerPage =
    chatsOnView.value.length < conversationsPerPage &&
    activeAssigneeTabCount.value < conversationsPerPage &&
    activeAssigneeTabCount.value > chatsOnView.value.length;

  if (isNoFiltersOrFoldersAndChatListNotEmpty && isUnderPerPage) {
    return 1;
  }

  return currentPage.value + 1;
});

const conversationFilters = computed(() => ({
  inboxId: props.conversationInbox ? props.conversationInbox : undefined,
  assigneeType: activeAssigneeTab.value,
  status: activeStatus.value,
  sortBy: activeSortBy.value,
  page: conversationListPagination.value,
  hideGroupTabs: hiddenGroupTabs.value,
  labels: props.label ? [props.label] : undefined,
  teamId: props.teamId || undefined,
  conversationType: props.conversationType || undefined,
}));

const activeTeam = computed(() => {
  if (props.teamId) {
    return getTeamFn.value(props.teamId);
  }
  return {};
});

const pageTitle = computed(() => {
  if (hasAppliedFilters.value) {
    return t('CHAT_LIST.TAB_HEADING');
  }
  if (inbox.value.name) {
    return inbox.value.name;
  }
  if (activeTeam.value.name) {
    return activeTeam.value.name;
  }
  if (props.label) {
    return `#${props.label}`;
  }
  if (props.conversationType === wootConstants.CONVERSATION_TYPE.MENTION) {
    return t('CHAT_LIST.MENTION_HEADING');
  }
  if (
    props.conversationType === wootConstants.CONVERSATION_TYPE.PARTICIPATING
  ) {
    return t('CONVERSATION_PARTICIPANTS.SIDEBAR_MENU_TITLE');
  }
  if (props.conversationType === wootConstants.CONVERSATION_TYPE.UNATTENDED) {
    return t('CHAT_LIST.UNATTENDED_HEADING');
  }
  if (hasActiveFolders.value) {
    return activeFolder.value.name;
  }
  return t('CHAT_LIST.TAB_HEADING');
});

function filterByAssigneeTab(conversations) {
  const visibleConversations = conversations.filter(
    conversation =>
      !isTelegramConversationHidden(
        conversation,
        inboxesList.value.find(record => record.id === conversation.inbox_id)
      ) &&
      filterByHiddenGroups(
        true,
        hiddenGroupTabs.value,
        activeAssigneeTab.value,
        conversation
      )
  );
  if (activeAssigneeTab.value === wootConstants.ASSIGNEE_TYPE.GROUPS) {
    return visibleConversations.filter(isWhatsmeowGroupConversation);
  }
  if (activeAssigneeTab.value === wootConstants.ASSIGNEE_TYPE.ME) {
    return visibleConversations.filter(
      c => c.meta?.assignee?.id === currentUser.value?.id
    );
  }
  if (activeAssigneeTab.value === wootConstants.ASSIGNEE_TYPE.UNASSIGNED) {
    return visibleConversations.filter(c => !c.meta?.assignee);
  }
  return visibleConversations;
}

const conversationList = computed(() => {
  let localConversationList = [];

  if (!hasAppliedFiltersOrActiveFolders.value) {
    const filters = conversationFilters.value;
    if (
      props.conversationType === wootConstants.CONVERSATION_TYPE.PARTICIPATING
    ) {
      localConversationList = filterByAssigneeTab(
        participatingChatsList.value(filters)
      );
    } else if (activeAssigneeTab.value === 'me') {
      localConversationList = [...mineChatsList.value(filters)];
    } else if (activeAssigneeTab.value === 'unassigned') {
      localConversationList = [...unAssignedChatsList.value(filters)];
    } else if (activeAssigneeTab.value === wootConstants.ASSIGNEE_TYPE.GROUPS) {
      localConversationList = [...groupChatsList.value(filters)];
    } else {
      localConversationList = [...allChatList.value(filters)];
    }
  } else {
    localConversationList = hasActiveFolders.value
      ? [...chatLists.value]
      : filterByAssigneeTab(chatLists.value);
  }

  if (activeFolder.value) {
    const { payload } = activeFolder.value.query;
    localConversationList = localConversationList.filter(
      createFiltersMatcher(payload)
    );
  }

  const sorted = [...localConversationList].sort((a, b) =>
    sortComparator(a, b, activeSortBy.value)
  );
  const pinned = pinnedConversationIds.value;
  return sorted.sort((a, b) => {
    const aIndex = pinned.indexOf(a.id);
    const bIndex = pinned.indexOf(b.id);
    if (aIndex === -1 && bIndex === -1) return 0;
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    return bIndex - aIndex;
  });
});

const isConversationPinned = id => pinnedConversationIds.value.includes(id);

const toggleConversationPin = id => {
  const pinned = pinnedConversationIds.value.filter(value => value !== id);
  updateUISettings({
    [pinnedSettingsKey.value]: isConversationPinned(id)
      ? pinned
      : [...pinned.slice(-2), id],
  });
};

const normalizedConversationSearchQuery = computed(() =>
  conversationSearchQuery.value.trim()
);

const displayedConversationList = computed(() => {
  if (
    isConversationSearchActive.value &&
    normalizedConversationSearchQuery.value
  ) {
    return conversationSearchResults.value;
  }

  return conversationList.value;
});

const showConversationSearchEmptyState = computed(
  () =>
    isConversationSearchActive.value &&
    normalizedConversationSearchQuery.value &&
    !isConversationSearchLoading.value &&
    !conversationSearchResults.value.length
);

const showEndOfListMessage = computed(
  () =>
    !!(
      conversationList.value.length &&
      hasCurrentPageEndReached.value &&
      !chatListLoading.value
    )
);

const allConversationsSelected = computed(
  () =>
    conversationList.value.length === selectedConversations.value.length &&
    conversationList.value.every(el =>
      selectedConversations.value.includes(el.id)
    )
);

const uniqueInboxes = computed(() => [...new Set(selectedInboxes.value)]);

// ---------------------- Methods -----------------------
function clearConversationSearchTimer() {
  if (!conversationSearchTimer) return;

  window.clearTimeout(conversationSearchTimer);
  conversationSearchTimer = null;
}

function clearConversationSearch() {
  clearConversationSearchTimer();
  conversationSearchRequestToken += 1;
  conversationSearchQuery.value = '';
  conversationSearchResults.value = [];
  isConversationSearchLoading.value = false;
}

function toggleConversationSearch() {
  isConversationSearchActive.value = !isConversationSearchActive.value;
  if (!isConversationSearchActive.value) clearConversationSearch();
}

async function fetchConversationSearchResults(query, requestToken) {
  try {
    const {
      data: {
        data: { payload },
      },
    } = await ConversationApi.get({
      contactQuery: query,
      page: 1,
      sortBy: defaultSort.value,
    });

    if (requestToken !== conversationSearchRequestToken) return;

    conversationSearchResults.value = payload;
    payload.forEach(conversation => {
      const sender = conversation.meta?.sender;
      if (sender) store.dispatch('contacts/setContact', sender);
    });
  } catch (error) {
    if (requestToken === conversationSearchRequestToken) {
      conversationSearchResults.value = [];
    }
  } finally {
    if (requestToken === conversationSearchRequestToken) {
      isConversationSearchLoading.value = false;
    }
  }
}

function setFiltersFromUISettings() {
  const { conversations_filter_by: filterBy = {} } = uiSettings.value;
  const { status, order_by: orderBy } = filterBy;
  activeStatus.value = status || wootConstants.STATUS_TYPE.OPEN;
  activeSortBy.value = sortOptions.value.includes(orderBy)
    ? orderBy
    : defaultSort.value;
}

function emitConversationLoaded() {
  emit('conversationLoad');
}

function fetchFilteredConversations(payload) {
  payload = useSnakeCase(payload);
  const page = currentFiltersPage.value + 1;
  store
    .dispatch('fetchFilteredConversations', {
      queryData: filterQueryGenerator(payload),
      page,
      sortBy: activeSortBy.value,
    })
    .catch(() => useAlert(t('CHAT_LIST.FETCH_ERROR')))
    // emit even on failure so a deep-linked conversation still loads via
    // fetchConversationIfUnavailable
    .finally(emitConversationLoaded);

  showAdvancedFilters.value = false;
}

function fetchSavedFilteredConversations(payload) {
  payload = useSnakeCase(payload);
  const page = currentFiltersPage.value + 1;
  store
    .dispatch('fetchFilteredConversations', {
      queryData: payload,
      page,
      sortBy: activeSortBy.value,
    })
    .catch(() => useAlert(t('CHAT_LIST.FETCH_ERROR')))
    .finally(emitConversationLoaded);
}

function onApplyFilter(payload) {
  payload = useSnakeCase(payload);
  showAdvancedFilters.value = false;
  store
    .dispatch('applyConversationFilters', { filters: payload })
    .catch(() => useAlert(t('CHAT_LIST.FETCH_ERROR')))
    .finally(emitConversationLoaded);
}

function applyRouteFilters() {
  const { filters: serializedFilters, ...query } = route.query;
  if (!serializedFilters) return false;

  router.replace({ query });
  const filters = parseRouteFilters(serializedFilters);
  if (!filters) return false;

  store.dispatch('setConversationFilters', filters);
  onApplyFilter(filters);
  return true;
}

function closeAdvanceFiltersModal() {
  showAdvancedFilters.value = false;
  appliedFilter.value = [];
}

function onUpdateSavedFilter(payload, folderName) {
  const transformedPayload = useSnakeCase(payload);
  const payloadData = {
    ...unref(activeFolder),
    name: unref(folderName),
    query: filterQueryGenerator(transformedPayload),
  };
  store.dispatch('customViews/update', payloadData);
  closeAdvanceFiltersModal();
}

function onClickOpenAddFoldersModal() {
  showAddFoldersModal.value = true;
}

function onCloseAddFoldersModal() {
  showAddFoldersModal.value = false;
}

function onClickOpenDeleteFoldersModal() {
  showDeleteFoldersModal.value = true;
}

function onCloseDeleteFoldersModal() {
  showDeleteFoldersModal.value = false;
}

function setParamsForEditFolderModal() {
  // Here we are setting the params for edit folder modal to show the existing values.

  // For agent, team, inboxes,and campaigns we get only the id's from the query.
  // So we are mapping the id's to the actual values.

  // For labels we get the name of the label from the query.
  // If we delete the label from the label list then we will not be able to show the label name.

  // For custom attributes we get only attribute key.
  // So we are mapping it to find the input type of the attribute to show in the edit folder modal.
  return {
    agents: agentList.value,
    teams: teamsList.value,
    inboxes: inboxesList.value,
    labels: labels.value,
    conversation_pipeline_id: pipelines.value,
    conversation_pipeline_stage_id: pipelineStages.value,
    campaigns: campaigns.value,
    contacts: [getContact.value(folderContactId.value)],
    languages,
    countries,
    priority: [
      { id: 'low', name: t('CONVERSATION.PRIORITY.OPTIONS.LOW') },
      { id: 'medium', name: t('CONVERSATION.PRIORITY.OPTIONS.MEDIUM') },
      { id: 'high', name: t('CONVERSATION.PRIORITY.OPTIONS.HIGH') },
      { id: 'urgent', name: t('CONVERSATION.PRIORITY.OPTIONS.URGENT') },
    ],
    filterTypes: advancedFilterTypes.value,
    allCustomAttributes: conversationCustomAttributes.value,
  };
}

function initializeExistingFilterToModal() {
  const statusFilter = initializeStatusAndAssigneeFilterToModal(
    activeStatus.value,
    currentUserDetails.value,
    activeAssigneeTab.value
  );
  // TODO: Remove the usage of useCamelCase after migrating useFilter to camelcase
  if (statusFilter) {
    appliedFilter.value = [...appliedFilter.value, useCamelCase(statusFilter)];
  }

  // TODO: Remove the usage of useCamelCase after migrating useFilter to camelcase
  const otherFilters = initializeInboxTeamAndLabelFilterToModal(
    props.conversationInbox,
    inbox.value,
    props.teamId,
    activeTeam.value,
    props.label
  ).map(useCamelCase);

  appliedFilter.value = [...appliedFilter.value, ...otherFilters];
}

function initializeFolderToFilterModal(newActiveFolder) {
  // Here we are setting the params for edit folder modal.
  //  To show the existing values. when we click on edit folder button.

  // Here we get the query from the active folder.
  // And we are mapping the query to the actual values.
  // To show in the edit folder modal by the help of generateValuesForEditCustomViews helper.
  const query = unref(newActiveFolder)?.query?.payload;
  if (!Array.isArray(query)) return;

  const newFilters = query.map(filter => {
    const transformed = useCamelCase(filter);
    const values = Array.isArray(transformed.values)
      ? generateValuesForEditCustomViews(
          useSnakeCase(filter),
          setParamsForEditFolderModal()
        )
      : [];

    return {
      attributeKey: transformed.attributeKey,
      timezone: transformed.timezone,
      attributeModel: transformed.attributeModel,
      customAttributeType: transformed.customAttributeType,
      filterOperator: transformed.filterOperator,
      queryOperator: transformed.queryOperator ?? 'and',
      values,
    };
  });

  appliedFilter.value = [...appliedFilter.value, ...newFilters];
}

function initalizeAppliedFiltersToModal() {
  appliedFilter.value = [...appliedFilters.value];
}

function onToggleAdvanceFiltersModal() {
  if (showAdvancedFilters.value === true) {
    closeAdvanceFiltersModal();
    return;
  }

  if (!hasAppliedFilters.value && !hasActiveFolders.value) {
    initializeExistingFilterToModal();
  }
  if (hasActiveFolders.value) {
    initializeFolderToFilterModal(activeFolder.value);
  }
  if (hasAppliedFilters.value) {
    initalizeAppliedFiltersToModal();
  }

  showAdvancedFilters.value = true;
}

async function fetchConversations(replaceExisting = false) {
  const filters = conversationFilters.value;
  store.dispatch('updateChatListFilters', filters);

  const loaded = await store.dispatch('fetchAllConversations', {
    ...filters,
    replaceExisting,
  });
  if (!loaded && props.conversationInbox && filters.hideGroupTabs.length) {
    await store.dispatch('fetchAllConversations', {
      ...filters,
      hideGroupTabs: [],
      replaceExisting,
    });
  }

  await Promise.all(
    pinnedConversationIds.value
      .filter(id => !getConversationById.value(id))
      .map(id => store.dispatch('getConversation', id))
  );

  emitConversationLoaded();
}

function resetAndFetchData() {
  appliedFilter.value = [];
  resetBulkActions();
  store.dispatch('conversationPage/reset');
  if (hasActiveFolders.value || props.foldersId)
    store.dispatch('emptyAllConversations');
  store.dispatch('clearConversationFilters');
  if (hasActiveFolders.value) {
    const payload = activeFolder.value.query;
    fetchSavedFilteredConversations(payload);
  }
  if (props.foldersId) {
    return;
  }
  fetchConversations(true);
}

function onClearAdvancedFilters() {
  resetAndFetchData();
  closeAdvanceFiltersModal();
}

// Leaving a contact's history lands on its latest conversation; the expanded list has no open thread.
function resetFilters() {
  const latestConversation =
    appliedContactFilter.value &&
    !props.isOnExpandedLayout &&
    chatLists.value[0];
  if (latestConversation) {
    router.push(buildConversationPath(latestConversation.id));
  }
  resetAndFetchData();
}

function loadMoreConversations() {
  if (
    isConversationSearchActive.value ||
    hasCurrentPageEndReached.value ||
    chatListLoading.value
  ) {
    return;
  }

  if (!hasAppliedFiltersOrActiveFolders.value) {
    fetchConversations();
  } else if (hasActiveFolders.value) {
    const payload = activeFolder.value.query;
    fetchSavedFilteredConversations(payload);
  } else if (hasAppliedFilters.value) {
    fetchFilteredConversations(appliedFilters.value);
  }
}

function updateAssigneeTab(selectedTab) {
  if (activeAssigneeTab.value !== selectedTab) {
    resetBulkActions();
    emitter.emit('clearSearchInput');
    activeAssigneeTab.value = selectedTab;
    if (!currentPage.value && !hasAppliedFilters.value) {
      fetchConversations();
    } else {
      store.dispatch('invalidateConversationListRequests');
      store.dispatch('updateChatListFilters', conversationFilters.value);
    }
  }
}

function onBasicFilterChange(value, type) {
  if (type === 'status') {
    activeStatus.value = value;
  } else {
    activeSortBy.value = value;
  }

  if (type === 'sort' && hasAppliedFiltersOrActiveFolders.value) {
    resetBulkActions();
    store.dispatch('conversationPage/reset');
    store.dispatch('emptyAllConversations');

    if (hasActiveFolders.value) {
      fetchSavedFilteredConversations(activeFolder.value.query);
    } else {
      fetchFilteredConversations(appliedFilters.value);
    }
    return;
  }

  resetAndFetchData();
}

function onUpdateShownGroupTabs(tabs) {
  updateUISettings({
    conversations_show_groups_in_tabs: tabs,
  });
}

function onUpdateVisibleTabs(tabs) {
  updateUISettings({ conversations_visible_tabs: tabs });
}

function openLastSavedItemInFolder() {
  const lastItemOfFolder = folders.value[folders.value.length - 1];
  const lastItemId = lastItemOfFolder.id;
  router.push({
    name: 'folder_conversations',
    params: { id: lastItemId },
  });
}

function openLastItemAfterDeleteInFolder() {
  if (folders.value.length > 0) {
    openLastSavedItemInFolder();
  } else {
    router.push({ name: 'home' });
    fetchConversations();
  }
}

function redirectToConversationList() {
  router.push(buildConversationListPath());
}

async function assignPriority(priority, conversationId = null) {
  store.dispatch('setCurrentChatPriority', {
    priority,
    conversationId,
  });
  store.dispatch('assignPriority', { conversationId, priority }).then(() => {
    useTrack(CONVERSATION_EVENTS.CHANGE_PRIORITY, {
      newValue: priority,
      from: 'Context menu',
    });
    useAlert(
      t('CONVERSATION.PRIORITY.CHANGE_PRIORITY.SUCCESSFUL', {
        priority,
        conversationId,
      })
    );
  });
}

async function markAsUnread(conversationId) {
  try {
    await store.dispatch('markMessagesUnread', {
      id: conversationId,
    });
    redirectToConversationList();
  } catch (error) {
    // Ignore error
  }
}
async function markAsRead(conversationId) {
  try {
    await store.dispatch('markMessagesRead', {
      id: conversationId,
    });
  } catch (error) {
    // Ignore error
  }
}

async function onAssignTeam(team, conversationId = null) {
  try {
    await store.dispatch('assignTeam', {
      conversationId,
      teamId: team.id,
    });
    useAlert(
      t('CONVERSATION.CARD_CONTEXT_MENU.API.TEAM_ASSIGNMENT.SUCCESFUL', {
        team: team.name,
        conversationId,
      })
    );
  } catch (error) {
    useAlert(t('CONVERSATION.CARD_CONTEXT_MENU.API.TEAM_ASSIGNMENT.FAILED'));
  }
}

function toggleConversationStatus(
  conversationId,
  status,
  snoozedUntil,
  customAttributes = null
) {
  const payload = {
    conversationId,
    status,
    snoozedUntil,
  };

  if (customAttributes) {
    payload.customAttributes = customAttributes;
  }

  store.dispatch('toggleStatus', payload).then(() => {
    useAlert(t('CONVERSATION.CHANGE_STATUS'));
  });
}

function handleResolveConversation(conversationId, status, snoozedUntil) {
  if (status !== wootConstants.STATUS_TYPE.RESOLVED) {
    toggleConversationStatus(conversationId, status, snoozedUntil);
    return;
  }

  // Check for required attributes before resolving
  const conversation = getConversationById.value(conversationId);
  const currentCustomAttributes = conversation?.custom_attributes || {};
  const { hasMissing, missing } = checkMissingAttributes(
    currentCustomAttributes
  );

  if (hasMissing) {
    // Pass conversation context through the modal's API
    const conversationContext = {
      id: conversationId,
      snoozedUntil,
    };
    resolveAttributesModalRef.value?.open(
      missing,
      currentCustomAttributes,
      conversationContext
    );
  } else {
    toggleConversationStatus(conversationId, status, snoozedUntil);
  }
}

function handleResolveWithAttributes({ attributes, context }) {
  if (context) {
    const existingConversation = getConversationById.value(context.id);
    const currentCustomAttributes =
      existingConversation?.custom_attributes || {};
    const mergedAttributes = { ...currentCustomAttributes, ...attributes };

    toggleConversationStatus(
      context.id,
      wootConstants.STATUS_TYPE.RESOLVED,
      context.snoozedUntil,
      mergedAttributes
    );
  }
}

function allSelectedConversationsStatus(status) {
  if (!selectedConversations.value.length) return false;
  return selectedConversations.value.every(
    item => getConversationById.value(item)?.status === status
  );
}

function toggleSelectAll(check) {
  selectAllConversations(check, conversationList);
}

useConversationStatsRefetch({
  filters: conversationFilters,
  isDisabled: hasAppliedFiltersOrActiveFolders,
});
useEmitter('fetch_conversations', resetAndFetchData);
useEmitter(BUS_EVENTS.WHATSMEOW_SELECT_CONVERSATIONS, () => {
  if (conversationList.value[0])
    selectConversation(
      conversationList.value[0].id,
      conversationList.value[0].inbox_id
    );
});
useEmitter(CMD_SWITCH_TAB, updateAssigneeTab);
useEmitter(CMD_MARK_UNREAD, markAsUnread);

function initializeConversationList() {
  setFiltersFromUISettings();
  store.dispatch('setChatListFilters', conversationFilters.value);
  store.dispatch('setChatStatusFilter', activeStatus.value);
  store.dispatch('setChatSortFilter', activeSortBy.value);
  store.dispatch('pipelines/get');
  if (!applyRouteFilters()) resetAndFetchData();
  if (hasActiveFolders.value) {
    store.dispatch('campaigns/get');
  }
}

onMounted(() => {
  // The default order also depends on the account's last-message feature.
  if (accountUIFlags.value.isFetchingItem) {
    watch(
      () => accountUIFlags.value.isFetchingItem,
      initializeConversationList,
      { once: true }
    );
    return;
  }
  initializeConversationList();
});

onBeforeUnmount(clearConversationSearchTimer);

const deleteConversationDialogRef = ref(null);
const selectedConversationId = ref(null);

async function deleteConversation() {
  try {
    await store.dispatch('deleteConversation', selectedConversationId.value);
    redirectToConversationList();
    selectedConversationId.value = null;
    deleteConversationDialogRef.value.close();
    useAlert(t('CONVERSATION.SUCCESS_DELETE_CONVERSATION'));
  } catch (error) {
    useAlert(t('CONVERSATION.FAIL_DELETE_CONVERSATION'));
  }
}

const handleDelete = conversationId => {
  selectedConversationId.value = conversationId;
  deleteConversationDialogRef.value.open();
};

const handleBulkDeleteConversations = conversationIds => {
  resetBulkActions();

  const currentConversationId =
    route.params.conversation_id ||
    route.params.conversationId ||
    route.params.id;
  if (
    currentConversationId &&
    conversationIds.map(String).includes(String(currentConversationId))
  ) {
    redirectToConversationList();
  }
};

provide('selectConversation', selectConversation);
provide('deSelectConversation', deSelectConversation);
provide('assignAgent', onAssignAgent);
provide('assignTeam', onAssignTeam);
provide('assignLabels', onAssignLabels);
provide('removeLabels', onRemoveLabels);
provide('updateConversationStatus', handleResolveConversation);
provide('markAsUnread', markAsUnread);
provide('markAsRead', markAsRead);
provide('assignPriority', assignPriority);
provide('isConversationSelected', isConversationSelected);
provide('deleteConversation', handleDelete);
provide('isConversationPinned', isConversationPinned);
provide('toggleConversationPin', toggleConversationPin);

watch(activeTeam, () => resetAndFetchData());

watch(
  computed(() => props.conversationInbox),
  () => resetAndFetchData()
);
watch(
  computed(() => props.label),
  () => resetAndFetchData()
);
watch(
  computed(() => props.conversationType),
  () => resetAndFetchData()
);

watch(
  () => hiddenGroupTabs.value.join(','),
  () => resetAndFetchData()
);

watch(
  visibleAssigneeTabs,
  tabs => {
    if (!tabs.includes(activeAssigneeTab.value)) {
      updateAssigneeTab(wootConstants.ASSIGNEE_TYPE.ALL);
    }
  },
  { immediate: true }
);

watch(activeFolder, (newVal, oldVal) => {
  if (newVal !== oldVal) {
    store.dispatch('customViews/setActiveConversationFolder', newVal || null);
  }
  resetAndFetchData();
});

watch(chatLists, () => {
  chatsOnView.value = conversationList.value;
});

watch(conversationSearchQuery, query => {
  clearConversationSearchTimer();
  conversationSearchRequestToken += 1;
  const requestToken = conversationSearchRequestToken;
  const normalizedQuery = query.trim();

  conversationSearchResults.value = [];
  if (!normalizedQuery) {
    isConversationSearchLoading.value = false;
    return;
  }

  isConversationSearchLoading.value = true;
  conversationSearchTimer = window.setTimeout(() => {
    fetchConversationSearchResults(normalizedQuery, requestToken);
  }, CONVERSATION_SEARCH_DEBOUNCE);
});

watch(conversationFilters, (newVal, oldVal) => {
  if (newVal !== oldVal) {
    store.dispatch('updateChatListFilters', newVal);
  }
});
// Filters can be applied from outside the list, so clear the selection here.
watch(appliedFilters, () => resetBulkActions());
</script>

<template>
  <div
    class="flex flex-col flex-shrink-0 conversations-list-wrap bg-n-surface-1 relative"
    :class="[
      { hidden: !showConversationList },
      isOnExpandedLayout ? 'basis-full' : 'w-[340px] 2xl:w-[412px]',
    ]"
    :style="
      !isOnExpandedLayout && windowWidth >= 1024
        ? { width: `${listWidth}px` }
        : undefined
    "
  >
    <div
      v-if="!isOnExpandedLayout && showConversationList"
      class="hidden lg:block absolute top-0 h-full w-3 z-50 cursor-col-resize touch-none group ltr:-right-3 rtl:-left-3"
      @pointerdown="onListResizeStart"
    >
      <div
        class="absolute top-0 h-full w-0.5 bg-transparent group-hover:bg-n-brand transition-colors ltr:left-0 rtl:right-0"
        :class="{ 'bg-n-brand': isResizingList }"
      />
    </div>
    <slot />
    <MessageHistoryPanel
      v-if="showStarredMessages"
      :key="`${deletedMessages}:${starredConversation}`"
      :deleted="deletedMessages"
      :conversation-id="starredConversation"
      @close="showStarredMessages = false"
    />
    <ChatListHeader
      v-model:search-query="conversationSearchQuery"
      :page-title="pageTitle"
      :contact-filter="appliedContactFilter"
      :has-applied-filters="hasAppliedFilters"
      :has-active-folders="hasActiveFolders"
      :active-status="activeStatus"
      :is-on-expanded-layout="isOnExpandedLayout"
      :conversation-stats="conversationStats"
      :is-list-loading="chatListLoading && !conversationList.length"
      :is-search-active="isConversationSearchActive"
      :is-search-loading="isConversationSearchLoading"
      @add-folders="onClickOpenAddFoldersModal"
      @delete-folders="onClickOpenDeleteFoldersModal"
      @filters-modal="onToggleAdvanceFiltersModal"
      @reset-filters="resetFilters"
      @basic-filter-change="onBasicFilterChange"
      @toggle-search="toggleConversationSearch"
    />

    <TeleportWithDirection
      v-if="showAddFoldersModal"
      to="#saveFilterTeleportTarget"
    >
      <SaveCustomView
        v-model="appliedFilter"
        :custom-views-query="foldersQuery"
        :open-last-saved-item="openLastSavedItemInFolder"
        @close="onCloseAddFoldersModal"
      />
    </TeleportWithDirection>

    <DeleteCustomViews
      v-if="showDeleteFoldersModal"
      v-model:show="showDeleteFoldersModal"
      :active-custom-view="activeFolder"
      :custom-views-id="foldersId"
      :open-last-item-after-delete="openLastItemAfterDeleteInFolder"
      @close="onCloseDeleteFoldersModal"
    />

    <ChatTypeTabs
      v-if="!hasActiveFolders && !isConversationSearchActive"
      :items="assigneeTabItems"
      :active-tab="activeAssigneeTab"
      is-compact
      @chat-tab-change="updateAssigneeTab"
    />

    <p
      v-if="showConversationSearchEmptyState"
      class="flex overflow-auto justify-center items-center p-4 text-center"
    >
      {{
        $t('SEARCH.EMPTY_STATE_FULL', {
          query: normalizedConversationSearchQuery,
        })
      }}
    </p>
    <p
      v-else-if="
        !chatListLoading &&
        !isConversationSearchLoading &&
        !displayedConversationList.length
      "
      class="flex overflow-auto justify-center items-center p-4"
    >
      {{ $t('CHAT_LIST.LIST.404') }}
    </p>
    <ConversationBulkActions
      v-if="!isConversationSearchActive"
      :conversations="selectedConversations"
      :all-conversations-selected="allConversationsSelected"
      :selected-inboxes="uniqueInboxes"
      :show-open-action="allSelectedConversationsStatus('open')"
      :show-resolved-action="allSelectedConversationsStatus('resolved')"
      :show-snoozed-action="allSelectedConversationsStatus('snoozed')"
      @select-all-conversations="toggleSelectAll"
      @delete-conversations="handleBulkDeleteConversations"
    />
    <ConversationList
      :conversation-list="displayedConversationList"
      :is-loading="
        isConversationSearchActive
          ? isConversationSearchLoading
          : chatListLoading
      "
      :show-end-of-list-message="
        !isConversationSearchActive && showEndOfListMessage
      "
      :label="label"
      :team-id="teamId"
      :folders-id="foldersId"
      :conversation-type="conversationType"
      :show-assignee="showAssigneeInConversationCard"
      :is-on-expanded-layout="isOnExpandedLayout"
      @load-more="loadMoreConversations"
    />
    <Dialog
      ref="deleteConversationDialogRef"
      type="alert"
      :title="
        $t('CONVERSATION.DELETE_CONVERSATION.TITLE', {
          conversationId: selectedConversationId,
        })
      "
      :description="$t('CONVERSATION.DELETE_CONVERSATION.DESCRIPTION')"
      :confirm-button-label="$t('CONVERSATION.DELETE_CONVERSATION.CONFIRM')"
      @confirm="deleteConversation"
      @close="selectedConversationId = null"
    />
    <TeleportWithDirection
      v-if="showAdvancedFilters"
      to="#conversationFilterTeleportTarget"
    >
      <ConversationFilter
        v-model="appliedFilter"
        :folder-name="activeFolderName"
        :is-folder-view="hasActiveFolders"
        :shown-group-tabs="shownGroupTabs"
        :visible-tabs="visibleAssigneeTabs"
        @apply-filter="onApplyFilter"
        @update-folder="onUpdateSavedFilter"
        @update-shown-group-tabs="onUpdateShownGroupTabs"
        @update-visible-tabs="onUpdateVisibleTabs"
        @clear-filters="onClearAdvancedFilters"
        @close="closeAdvanceFiltersModal"
      />
    </TeleportWithDirection>
    <ConversationResolveAttributesModal
      ref="resolveAttributesModalRef"
      @submit="handleResolveWithAttributes"
    />
  </div>
</template>

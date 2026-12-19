import { emitter } from 'shared/helpers/mitt';
import { BUS_EVENTS } from 'shared/constants/busEvents';
import { differenceInSeconds } from 'date-fns';
import {
  isAConversationRoute,
  isAInboxViewRoute,
} from 'dashboard/helper/routeHelpers';

const MAX_DISCONNECT_SECONDS = 10800;
const CHECK_INTERVAL = 20000;

class ReconnectService {
  constructor(store, router) {
    this.store = store;
    this.router = router;
    this.disconnectTime = null;
    this.refreshPromise = null;

    this.setupEventListeners();
  }

  disconnect = () => this.removeEventListeners();

  setupEventListeners = () => {
    this.checkTimer = window.setInterval(this.checkForeground, CHECK_INTERVAL);
    window.addEventListener('focus', this.checkForeground);
    window.addEventListener('online', this.handleOnlineEvent);
    window.addEventListener('pageshow', this.handlePageShow);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    emitter.on(BUS_EVENTS.WEBSOCKET_RECONNECT, this.onReconnect);
    emitter.on(BUS_EVENTS.WEBSOCKET_DISCONNECT, this.onDisconnect);
  };

  removeEventListeners = () => {
    window.clearInterval(this.checkTimer);
    window.removeEventListener('focus', this.checkForeground);
    window.removeEventListener('online', this.handleOnlineEvent);
    window.removeEventListener('pageshow', this.handlePageShow);
    document.removeEventListener(
      'visibilitychange',
      this.handleVisibilityChange
    );
    emitter.off(BUS_EVENTS.WEBSOCKET_RECONNECT, this.onReconnect);
    emitter.off(BUS_EVENTS.WEBSOCKET_DISCONNECT, this.onDisconnect);
  };

  getSecondsSinceDisconnect = () =>
    this.disconnectTime
      ? Math.max(differenceInSeconds(new Date(), this.disconnectTime), 0)
      : 0;

  // Force reload if the user is disconnected for more than 3 hours
  handleOnlineEvent = () => {
    if (this.getSecondsSinceDisconnect() >= MAX_DISCONNECT_SECONDS) {
      window.location.reload();
    } else {
      this.onReconnect();
    }
  };

  handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') this.onReconnect();
    else this.setConversationLastMessageId();
  };

  handlePageShow = event => {
    if (event.persisted) this.onReconnect();
  };

  // A tab may resume with an open socket even though Chrome suspended event delivery.
  checkForeground = async () => {
    const { name, params, query } = this.router.currentRoute.value;
    if (
      document.visibilityState !== 'visible' ||
      !navigator.onLine ||
      this.refreshPromise ||
      this.checking ||
      !isAConversationRoute(name, true)
    )
      return;

    this.checking = true;
    try {
      const tasks = [this.store.dispatch('refreshConversationSummaries')];
      if (params.conversation_id && !query?.messageId) {
        tasks.push(
          this.store.dispatch('syncActiveConversationMessages', {
            conversationId: Number(params.conversation_id),
          })
        );
      }
      await Promise.allSettled(tasks);
    } finally {
      this.checking = false;
    }
  };

  fetchConversations = async () => {
    await this.store.dispatch('updateChatListFilters', {
      page: 1,
      updatedWithin: null,
    });
    await this.store.dispatch('fetchAllConversations', {
      replaceExisting: true,
    });
  };

  fetchFilteredOrSavedConversations = async queryData => {
    try {
      await this.store.dispatch('fetchFilteredConversations', {
        queryData,
        page: 1,
        replaceExisting: true,
      });
    } catch (error) {
      // Ignore error, reconnect flow should continue
    }
  };

  fetchConversationsOnReconnect = async () => {
    const {
      getAppliedConversationFiltersQuery,
      'customViews/getActiveConversationFolder': activeFolder,
    } = this.store.getters;
    const query = getAppliedConversationFiltersQuery?.payload?.length
      ? getAppliedConversationFiltersQuery
      : activeFolder?.query;
    if (query) {
      await this.fetchFilteredOrSavedConversations(query);
    } else {
      await this.fetchConversations();
    }
  };

  refreshActiveConversationOnReconnect = async () => {
    const { conversation_id: conversationId } =
      this.router.currentRoute.value.params;
    if (conversationId) {
      await this.store.dispatch('getConversation', Number(conversationId));
      if (this.router.currentRoute.value.query?.messageId) return;
      await this.store.dispatch('syncActiveConversationMessages', {
        conversationId: Number(conversationId),
      });
    }
  };

  fetchNotificationsOnReconnect = async filter => {
    await this.store.dispatch('notifications/index', { ...filter, page: 1 });
  };

  revalidateCaches = async () => {
    const { label, inbox, team } = await this.store.dispatch(
      'accounts/getCacheKeys'
    );
    await Promise.all([
      this.store.dispatch('labels/revalidate', { newKey: label }),
      this.store.dispatch('inboxes/revalidate', { newKey: inbox }),
      this.store.dispatch('teams/revalidate', { newKey: team }),
    ]);
  };

  handleRouteSpecificFetch = async () => {
    const currentRoute = this.router.currentRoute.value.name;
    if (isAConversationRoute(currentRoute, true)) {
      await Promise.all([
        this.fetchConversationsOnReconnect(),
        this.refreshActiveConversationOnReconnect(),
      ]);
    } else if (isAInboxViewRoute(currentRoute, true)) {
      await this.fetchNotificationsOnReconnect(
        this.store.getters['notifications/getNotificationFilters']
      );
    }
  };

  setConversationLastMessageId = async () => {
    const { conversation_id: conversationId } =
      this.router.currentRoute.value.params;
    if (conversationId) {
      await this.store.dispatch('setConversationLastMessageId', {
        conversationId: Number(conversationId),
      });
    }
  };

  onDisconnect = () => {
    this.disconnectTime = new Date();
    this.setConversationLastMessageId();
  };

  onReconnect = () => {
    if (!this.refreshPromise) {
      this.refreshPromise = Promise.allSettled([
        this.handleRouteSpecificFetch(),
        Promise.resolve(
          this.store.dispatch('accounts/get', { silent: true })
        ).then(() => this.revalidateCaches()),
      ])
        .then(() => {
          this.disconnectTime = null;
          emitter.emit(BUS_EVENTS.WEBSOCKET_RECONNECT_COMPLETED);
        })
        .finally(() => {
          this.refreshPromise = null;
        });
    }
    return this.refreshPromise;
  };
}

export default ReconnectService;

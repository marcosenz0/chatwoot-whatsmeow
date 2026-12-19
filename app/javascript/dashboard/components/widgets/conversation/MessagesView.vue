<script>
import {
  ref,
  computed,
  provide,
  inject,
  nextTick,
  useTemplateRef,
  getCurrentInstance,
} from 'vue';
import {
  useElementSize,
  useEventListener,
  useResizeObserver,
  useSessionStorage,
} from '@vueuse/core';
// composable
import { useAlert, useTrack } from 'dashboard/composables';
import { useCampaignHistory } from 'dashboard/composables/useCampaignHistory';
import { useKeyboardEvents } from 'dashboard/composables/useKeyboardEvents';
import { useSnakeCase } from 'dashboard/composables/useTransformKeys';
import { CONTACT_CONVERSATION_NAVIGATION } from 'dashboard/composables/useContactConversationNavigation';

// components
import MessageList from 'next/message/MessageList.vue';
import Banner from 'dashboard/components/ui/Banner.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import NextButton from 'dashboard/components-next/button/Button.vue';
import ReferralBubble from 'dashboard/components-next/Conversation/ReferralBubble.vue';

// stores and apis
import { mapGetters } from 'vuex';
import InboxesAPI from 'dashboard/api/inboxes';

// mixins
import inboxMixin, { INBOX_FEATURES } from 'shared/mixins/inboxMixin';

// utils
import { emitter } from 'shared/helpers/mitt';
import { copyTextToClipboard } from 'shared/helpers/clipboard';
import { zip } from 'fflate';
import { useMessageFormatter } from 'shared/composables/useMessageFormatter';
import { useWhatsmeowPreferences } from 'dashboard/composables/useWhatsmeowPreferences';
import {
  filterDuplicateSourceMessages,
  getReadMessages,
  getUnreadMessages,
} from 'dashboard/helper/conversationHelper';

// constants
import { BUS_EVENTS } from 'shared/constants/busEvents';
import { CMD_AI_ASSIST } from 'dashboard/helper/commandbar/events';
import { REPLY_POLICY } from 'shared/constants/links';
import { META_RESTRICTION_STATUS_URL } from 'dashboard/constants/globals';
import { SESSION_STORAGE_KEYS } from 'dashboard/constants/sessionStorage';
import { CONVERSATION_EVENTS } from 'dashboard/helper/AnalyticsHelper/events';
import { INBOX_TYPES } from 'dashboard/helper/inbox';
import { calculateScrollTop } from './helpers/scrollTopCalculationHelper';
import {
  captureTimelineAnchor,
  getTimelineEntries,
  getUnreadScrollTop,
} from './helpers/campaignScrollAnchor';
import { getTypingUsersText } from '../../../helper/commons';
import ResizableEditorWrapper from './ResizableEditorWrapper.vue';
import CollapsedReplyBar from './CollapsedReplyBar.vue';
import ContactConversationLink from './ContactConversationLink.vue';
import ForwardMessagesModal from './ForwardMessagesModal.vue';
import MessageSelectionToolbar from './MessageSelectionToolbar.vue';
import ReplyBox from './ReplyBox.vue';

const FOLD_MOTION =
  'duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:duration-0';
const FOLD_ACTIVE_CLASS = `transition-[grid-template-rows,opacity] [&>div]:overflow-hidden ${FOLD_MOTION}`;
const FOLD_HIDDEN_CLASS = '[--fold-rows:0fr] opacity-0';
const FOLD_TRANSITION = {
  enterActiveClass: FOLD_ACTIVE_CLASS,
  leaveActiveClass: FOLD_ACTIVE_CLASS,
  enterFromClass: FOLD_HIDDEN_CLASS,
  leaveToClass: FOLD_HIDDEN_CLASS,
};

export default {
  components: {
    MessageList,
    ReplyBox,
    Banner,
    ContactConversationLink,
    Spinner,
    NextButton,
    CollapsedReplyBar,
    ResizableEditorWrapper,
    MessageSelectionToolbar,
    ForwardMessagesModal,
    ReferralBubble,
  },
  mixins: [inboxMixin],
  setup() {
    const conversationPanelRef = ref(null);
    const resizableEditorWrapperRef = ref(null);
    const replyBoxRef = ref(null);
    const messagesViewRef = useTemplateRef('messagesViewRef');
    const topBannerRef = useTemplateRef('topBannerRef');
    const { height: containerHeight } = useElementSize(messagesViewRef);
    const { height: topBannerHeight } = useElementSize(topBannerRef);
    const { getPlainText } = useMessageFormatter();
    const whatsmeowPreferences = useWhatsmeowPreferences();

    const {
      olderConversation,
      newerConversation,
      isReadingHistory,
      latestConversation,
      leaveReadingMode,
      openConversation,
      buildConversationPath,
    } = inject(CONTACT_CONVERSATION_NAVIGATION);

    provide('contextMenuElementTarget', conversationPanelRef);

    const isReplyBoxCollapsed = useSessionStorage(
      SESSION_STORAGE_KEYS.REPLY_BOX_COLLAPSED,
      false
    );
    const isReplyFolded = computed(
      () => isReadingHistory.value || isReplyBoxCollapsed.value
    );
    const canSendPublicReply = computed(
      () => replyBoxRef.value?.canSendPublicReply ?? true
    );

    const collapseReplyBox = () => {
      isReplyBoxCollapsed.value = true;
      useTrack(CONVERSATION_EVENTS.COLLAPSED_REPLY_BOX);
    };
    const showReplyBox = () => {
      isReplyBoxCollapsed.value = false;
      leaveReadingMode();
    };
    // The editor focuses itself on these shortcuts, but only once it is shown.
    const revealReplyBox = mode => {
      if (!isReplyFolded.value) return;
      showReplyBox();
      useTrack(CONVERSATION_EVENTS.EXPANDED_REPLY_BOX, { mode });
      nextTick(() => {
        const replyBox = replyBoxRef.value;
        // Switching modes drops attachments, so only switch when it changes
        if (mode && replyBox.replyType !== mode) replyBox.setReplyMode(mode);
        replyBox.messageEditor?.focusEditorInputField();
      });
    };
    const revealOnShortcut = {
      action: () => revealReplyBox(),
      allowOnFocusedInput: false,
    };
    useKeyboardEvents({
      'Alt+KeyP': revealOnShortcut,
      'Alt+KeyL': revealOnShortcut,
    });
    // A shrinking list keeps its scrollTop, so a list resting at its end would
    // slide under the composer. A growing one is clamped by the browser.
    const { proxy } = getCurrentInstance();
    let listHeight = 0;
    useResizeObserver(conversationPanelRef, ([{ target }]) => {
      const shrink = listHeight - target.clientHeight;
      listHeight = target.clientHeight;
      const { scrollTop, scrollHeight, clientHeight } = target;
      const wasAtEnd = scrollHeight - scrollTop - clientHeight <= shrink + 1;
      if (shrink <= 0 || !wasAtEnd) return;
      proxy.isProgrammaticScroll = true;
      target.scrollTop = scrollHeight - clientHeight;
    });
    // ReplyBox attaches pasted files from anywhere on the page, folded or not.
    useEventListener(document, 'paste', e => {
      if (e.clipboardData?.files.length) revealReplyBox();
    });

    return {
      ...useCampaignHistory(),
      olderConversation,
      newerConversation,
      openConversation,
      buildConversationPath,
      isReadingHistory,
      isReplyFolded,
      canSendPublicReply,
      foldMotion: FOLD_MOTION,
      foldTransition: FOLD_TRANSITION,
      latestConversation,
      collapseReplyBox,
      showReplyBox,
      revealReplyBox,
      conversationPanelRef,
      resizableEditorWrapperRef,
      replyBoxRef,
      messagesViewRef,
      topBannerRef,
      containerHeight,
      topBannerHeight,
      getPlainText,
      whatsmeowPreferences,
    };
  },
  data() {
    return {
      isLoadingPrevious: true,
      heightBeforeLoad: null,
      conversationPanel: null,
      hasUserScrolled: false,
      isProgrammaticScroll: false,
      isMessageSelectionMode: false,
      selectedMessageIds: [],
      galleryForwardMessage: null,
      showBulkDeleteModal: false,
      isBulkDeleting: false,
      isForwardModalOpen: false,
      isForwardingMessages: false,
      isDownloadingSelection: false,
    };
  },

  computed: {
    ...mapGetters({
      currentChat: 'getSelectedChat',
      currentUserId: 'getCurrentUserID',
      listLoadingStatus: 'getAllMessagesLoaded',
      allConversations: 'getAllConversations',
      selectedChatAttachments: 'getSelectedChatAttachments',
      isMetaMessageSendingDisabled: 'globalConfig/isMetaMessageSendingDisabled',
    }),
    inboxId() {
      return this.currentChat.inbox_id;
    },
    inbox() {
      return this.$store.getters['inboxes/getInbox'](this.inboxId);
    },
    typingUsersList() {
      const userList = this.$store.getters[
        'conversationTypingStatus/getUserList'
      ](this.currentChat.id);
      return userList;
    },
    isAnyoneTyping() {
      const userList = this.typingUsersList;
      return userList.length !== 0;
    },
    isAnyoneRecordingAudio() {
      return this.typingUsersList.some(user => user.typing_media === 'audio');
    },
    typingUserNames() {
      const userList = this.typingUsersList;
      if (this.isAnyoneTyping) {
        const [i18nKey, params] = getTypingUsersText(userList);
        return this.$t(i18nKey, params);
      }

      return '';
    },
    getMessages() {
      const clearedBefore = this.whatsmeowPreferences.get(
        this.currentChat.id
      ).cleared_before;
      const messages = (this.currentChat.messages || []).filter(
        m =>
          !clearedBefore ||
          this.$route.query.messageId ||
          m.created_at > clearedBefore
      );
      if (this.isAWhatsAppChannel) {
        return filterDuplicateSourceMessages(messages);
      }
      return messages;
    },
    referralData() {
      return this.currentChat?.additional_attributes?.referral || null;
    },
    readMessages() {
      return getReadMessages(
        this.getMessages,
        this.currentChat.agent_last_seen_at
      );
    },
    unReadMessages() {
      return getUnreadMessages(
        this.getMessages,
        this.currentChat.agent_last_seen_at
      );
    },
    shouldShowSpinner() {
      return (
        (this.currentChat && this.currentChat.dataFetched === undefined) ||
        (!this.listLoadingStatus && this.isLoadingPrevious) ||
        !this.isCampaignHistoryReady
      );
    },
    timelineMessages() {
      return this.isCampaignHistoryReady ? this.getMessages : [];
    },
    // Check there is a instagram inbox exists with the same instagram_id
    hasDuplicateInstagramInbox() {
      const instagramId = this.inbox.instagram_id;
      const { additional_attributes: additionalAttributes = {} } = this.inbox;
      const instagramInbox =
        this.$store.getters['inboxes/getInstagramInboxByInstagramId'](
          instagramId
        );

      return (
        this.inbox.channel_type === INBOX_TYPES.FB &&
        additionalAttributes.type === 'instagram_direct_message' &&
        instagramInbox
      );
    },
    isInstagramRestrictionBannerVisible() {
      return this.isMetaMessageSendingDisabled && this.isAnInstagramChannel;
    },
    instagramRestrictionStatusUrl() {
      return META_RESTRICTION_STATUS_URL;
    },
    replyWindowBannerMessage() {
      if (this.isAWhatsAppChannel) {
        return this.$t('CONVERSATION.TWILIO_WHATSAPP_CAN_REPLY');
      }
      if (this.isAPIInbox) {
        const { additional_attributes: additionalAttributes = {} } = this.inbox;
        if (additionalAttributes) {
          const {
            agent_reply_time_window_message: agentReplyTimeWindowMessage,
            agent_reply_time_window: agentReplyTimeWindow,
          } = additionalAttributes;
          return (
            agentReplyTimeWindowMessage ||
            this.$t('CONVERSATION.API_HOURS_WINDOW', {
              hours: agentReplyTimeWindow,
            })
          );
        }
        return '';
      }
      return this.$t('CONVERSATION.CANNOT_REPLY');
    },
    replyWindowLink() {
      if (this.isAFacebookInbox || this.isAnInstagramChannel) {
        return REPLY_POLICY.FACEBOOK;
      }
      if (this.isAWhatsAppCloudChannel) {
        return REPLY_POLICY.WHATSAPP_CLOUD;
      }
      if (this.isATiktokChannel) {
        return REPLY_POLICY.TIKTOK;
      }
      if (!this.isAPIInbox) {
        return REPLY_POLICY.TWILIO_WHATSAPP;
      }
      return '';
    },
    replyWindowLinkText() {
      if (
        this.isAWhatsAppChannel ||
        this.isAFacebookInbox ||
        this.isAnInstagramChannel
      ) {
        return this.$t('CONVERSATION.24_HOURS_WINDOW');
      }
      if (this.isATiktokChannel) {
        return this.$t('CONVERSATION.48_HOURS_WINDOW');
      }
      if (!this.isAPIInbox) {
        return this.$t('CONVERSATION.TWILIO_WHATSAPP_24_HOURS_WINDOW');
      }
      return '';
    },
    unreadMessageCount() {
      return this.currentChat.unread_count || 0;
    },
    unreadMessageLabel() {
      const count =
        this.unreadMessageCount > 9 ? '9+' : this.unreadMessageCount;
      const label =
        this.unreadMessageCount > 1
          ? 'CONVERSATION.UNREAD_MESSAGES'
          : 'CONVERSATION.UNREAD_MESSAGE';
      return `${count} ${this.$t(label)}`;
    },
    inboxSupportsReplyTo() {
      const incoming = this.inboxHasFeature(INBOX_FEATURES.REPLY_TO);
      const outgoing =
        this.inboxHasFeature(INBOX_FEATURES.REPLY_TO_OUTGOING) &&
        !this.is360DialogWhatsAppChannel;

      return { incoming, outgoing };
    },
    selectedMessages() {
      const loaded = this.getMessages.filter(message =>
        this.selectedMessageIds.includes(message.id)
      );
      if (
        this.galleryForwardMessage &&
        !loaded.some(message => message.id === this.galleryForwardMessage.id)
      ) {
        return [...loaded, this.galleryForwardMessage];
      }
      return loaded;
    },
    forwardableSelectedMessages() {
      return this.selectedMessages.filter(message =>
        this.isForwardableMessage(message)
      );
    },
    canForwardSelectedMessages() {
      return this.forwardableSelectedMessages.length > 0;
    },
    downloadableSelectedAttachments() {
      return this.selectedMessages.flatMap(message =>
        this.messageAttachments(message).filter(attachment =>
          Boolean(this.attachmentUrl(attachment))
        )
      );
    },
  },

  watch: {
    isCampaignHistoryReady(ready) {
      if (!ready) return;
      this.onScrollToMessage({ messageId: this.$route.query.messageId });
    },
    visibleCampaignHistory() {
      if (!this.conversationPanel) return;
      const conversationId = this.currentChat.id;
      const restoreAnchor = captureTimelineAnchor(
        this.conversationPanel,
        this.$route.query.messageId
      );
      this.$nextTick(() => {
        if (this.currentChat.id !== conversationId) return;
        if (!this.hasUserScrolled && !this.$route.query.messageId) {
          this.scrollToBottom();
        } else {
          restoreAnchor();
        }
      });
    },
    'currentChat.messages': function (messages, previous) {
      const panel = this.conversationPanel;
      if (
        !panel ||
        !previous ||
        !messages ||
        this.$route.query.messageId ||
        messages.length <= previous.length ||
        panel.scrollHeight - panel.scrollTop - panel.clientHeight > 64
      )
        return;
      this.$nextTick(() => {
        if (this.currentChat.messages === messages)
          panel.scrollTop = panel.scrollHeight;
      });
    },
    currentChat(newChat, oldChat) {
      if (newChat.id === oldChat.id) {
        return;
      }
      this.fetchAllAttachmentsFromCurrentChat();
      this.resetReplyEditorHeight();
      this.clearMessageSelection();
    },
    // The link is appended once the neighbours arrive, below an already scrolled list.
    newerConversation(conversation) {
      if (!conversation) return;
      this.$nextTick(() => {
        if (!this.$route.query.messageId && !this.hasUserScrolled) {
          this.scrollToBottom();
        }
      });
    },
  },

  created() {
    emitter.on(BUS_EVENTS.SCROLL_TO_MESSAGE, this.onScrollToMessage);
    emitter.on(BUS_EVENTS.WHATSMEOW_SELECT_MESSAGES, this.enterSelectionMode);
    // Anything that wants to write must bring the folded editor back first.
    emitter.on(BUS_EVENTS.TOGGLE_REPLY_TO_MESSAGE, this.showReplyBox);
    emitter.on(BUS_EVENTS.INSERT_INTO_RICH_EDITOR, this.showReplyBox);
    emitter.on(CMD_AI_ASSIST, this.showReplyBox);
  },

  mounted() {
    this.addScrollListener();
    this.fetchAllAttachmentsFromCurrentChat();
  },

  unmounted() {
    this.removeBusListeners();
    this.removeScrollListener();
  },

  methods: {
    fetchAllAttachmentsFromCurrentChat() {
      this.$store.dispatch('fetchAllAttachments', this.currentChat.id);
    },
    removeBusListeners() {
      emitter.off(BUS_EVENTS.SCROLL_TO_MESSAGE, this.onScrollToMessage);
      emitter.off(BUS_EVENTS.TOGGLE_REPLY_TO_MESSAGE, this.showReplyBox);
      emitter.off(BUS_EVENTS.INSERT_INTO_RICH_EDITOR, this.showReplyBox);
      emitter.off(CMD_AI_ASSIST, this.showReplyBox);
      emitter.off(
        BUS_EVENTS.WHATSMEOW_SELECT_MESSAGES,
        this.enterSelectionMode
      );
    },
    enterSelectionMode({ conversationId }) {
      if (conversationId === this.currentChat.id)
        this.isMessageSelectionMode = true;
    },
    onScrollToMessage({ messageId = '' } = {}) {
      this.$nextTick(() => {
        const messageElement = document.getElementById(`message${messageId}`);
        if (messageElement) {
          this.isProgrammaticScroll = true;
          messageElement.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        } else {
          this.scrollToBottom();
        }
      });
      this.makeMessagesRead();
    },
    addScrollListener() {
      this.conversationPanel = this.$el.querySelector('.conversation-panel');
      this.setScrollParams();
      this.conversationPanel.addEventListener('scroll', this.handleScroll);
      this.$nextTick(() => this.scrollToBottom());
      this.isLoadingPrevious = false;
    },
    removeScrollListener() {
      this.conversationPanel.removeEventListener('scroll', this.handleScroll);
    },
    scrollToBottom() {
      this.isProgrammaticScroll = true;
      // if there are unread messages, scroll to the first unread message
      if (this.unreadMessageCount > 0) {
        const scrollTop = getUnreadScrollTop(
          this.conversationPanel,
          this.unReadMessages[0]?.id
        );
        if (scrollTop !== undefined) {
          this.conversationPanel.scrollTop = scrollTop;
          return;
        }
      }

      // otherwise scroll to the last message in the timeline
      this.conversationPanel.scrollTop = calculateScrollTop(
        this.conversationPanel.scrollHeight,
        this.$el.scrollHeight,
        getTimelineEntries(this.conversationPanel).slice(-1)
      );
    },
    setScrollParams() {
      this.heightBeforeLoad = this.conversationPanel.scrollHeight;
      this.scrollTopBeforeLoad = this.conversationPanel.scrollTop;
    },

    async fetchPreviousMessages(scrollTop = 0) {
      this.setScrollParams();
      const shouldLoadMoreMessages =
        this.currentChat.dataFetched === true &&
        !this.listLoadingStatus &&
        !this.isLoadingPrevious;

      if (
        scrollTop < 100 &&
        !this.isLoadingPrevious &&
        shouldLoadMoreMessages
      ) {
        this.isLoadingPrevious = true;
        try {
          await this.$store.dispatch('fetchPreviousMessages', {
            conversationId: this.currentChat.id,
            before: this.currentChat.messages[0].id,
          });
          const heightDifference =
            this.conversationPanel.scrollHeight - this.heightBeforeLoad;
          this.conversationPanel.scrollTop =
            this.scrollTopBeforeLoad + heightDifference;
          this.setScrollParams();
        } catch (error) {
          // Ignore Error
        } finally {
          this.isLoadingPrevious = false;
        }
      }
    },

    handleScroll(e) {
      if (this.isProgrammaticScroll) {
        // Reset the flag
        this.isProgrammaticScroll = false;
        this.hasUserScrolled = false;
      } else {
        this.hasUserScrolled = true;
      }
      emitter.emit(BUS_EVENTS.ON_MESSAGE_LIST_SCROLL);
      this.fetchPreviousMessages(e.target.scrollTop);
    },

    makeMessagesRead() {
      this.$store.dispatch('markMessagesRead', { id: this.currentChat.id });
    },
    async handleMessageRetry(message) {
      if (!message) return;
      const payload = useSnakeCase(message);
      await this.$store.dispatch('sendMessageWithData', payload);
    },
    messagePlainText(message) {
      return this.getPlainText(message.content || '').trim();
    },
    messageAttachments(message) {
      const inlineAttachments = message.attachments || [];
      const inlineAttachmentIds = new Set(
        inlineAttachments
          .map(attachment => Number(attachment.id))
          .filter(Number.isFinite)
      );
      const messageId = Number(message.id || message.message_id);
      const chatAttachments = this.selectedChatAttachments || [];
      const storedAttachments = chatAttachments.filter(attachment => {
        const attachmentMessageId = Number(
          attachment.message_id || attachment.messageId
        );
        const attachmentId = Number(attachment.id);
        return (
          attachmentMessageId === messageId &&
          !inlineAttachmentIds.has(attachmentId)
        );
      });

      return [...inlineAttachments, ...storedAttachments];
    },
    messageCopyText(message) {
      const text = this.messagePlainText(message);
      const attachmentLines = this.messageAttachments(message)
        .map((attachment, index) => {
          const fileName = this.attachmentFileName(attachment, index);
          const url = this.attachmentUrl(attachment);
          return url ? `${fileName}: ${url}` : fileName;
        })
        .filter(Boolean);

      return [text, ...attachmentLines].filter(Boolean).join('\n');
    },
    isForwardableMessage(message) {
      return (
        this.messagePlainText(message).length ||
        this.messageAttachments(message).length
      );
    },
    attachmentUrl(attachment) {
      return (
        attachment.data_url ||
        attachment.dataUrl ||
        attachment.download_url ||
        attachment.downloadUrl ||
        attachment.file_url ||
        attachment.fileUrl ||
        attachment.url
      );
    },
    attachmentFileName(attachment, fallbackIndex = 0) {
      const configuredName =
        attachment.file_name ||
        attachment.fileName ||
        attachment.filename ||
        attachment.name;
      if (configuredName) return configuredName;

      const url = this.attachmentUrl(attachment);
      if (url) {
        try {
          const parsedUrl = new URL(url, window.location.origin);
          const pathName = decodeURIComponent(parsedUrl.pathname);
          const fileName = pathName.split('/').filter(Boolean).pop();
          if (fileName) return fileName;
        } catch {
          // Fall back to a generated filename below.
        }
      }

      const extension = attachment.extension
        ? `.${attachment.extension.replace(/^\./, '')}`
        : '';
      return `forwarded-attachment-${fallbackIndex + 1}${extension}`;
    },
    attachmentContentType(attachment, blob) {
      return (
        attachment.content_type ||
        attachment.contentType ||
        blob.type ||
        'application/octet-stream'
      );
    },
    async attachmentToFile(attachment, fallbackIndex = 0) {
      const url = this.attachmentUrl(attachment);
      if (!url) throw new Error('Attachment URL not available');

      const response = await fetch(url, { credentials: 'include' });
      if (!response.ok) throw new Error('Attachment download failed');

      const blob = await response.blob();
      const fileName = this.attachmentFileName(attachment, fallbackIndex);
      const contentType = this.attachmentContentType(attachment, blob);

      return new File([blob], fileName, { type: contentType });
    },
    saveAttachmentBlob(blob, fileName) {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.hidden = true;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
    async sendForwardedMessagePayload({ conversationId, message, file }) {
      const payload = {
        conversationId,
        message,
        private: false,
      };

      if (file) {
        payload.file = file;
        payload.files = [file];
      }

      await this.$store.dispatch('createPendingMessageAndSend', payload);
    },
    async forwardMessageToConversation(conversationId, message) {
      const text = this.messagePlainText(message);
      const attachments = this.messageAttachments(message);

      if (!attachments.length) {
        await this.sendForwardedMessagePayload({
          conversationId,
          message: text,
        });
        return;
      }

      const files = await Promise.all(
        attachments.map((attachment, index) =>
          this.attachmentToFile(attachment, index)
        )
      );

      await files.reduce((promise, file, index) => {
        const caption = index === 0 ? text : '';
        return promise.then(() =>
          this.sendForwardedMessagePayload({
            conversationId,
            message: caption,
            file,
          })
        );
      }, Promise.resolve());
    },
    isPortugueseLocale() {
      return String(this.$i18n?.locale || '')
        .toLowerCase()
        .startsWith('pt');
    },
    messageSelectionText(key) {
      if (this.isPortugueseLocale()) {
        if (key === 'COPIED') return 'Mensagens copiadas';
        if (key === 'DELETED') return 'Mensagens apagadas';
        if (key === 'FORWARDED') return 'Mensagens encaminhadas';
        if (key === 'FORWARD_FAILED') {
          return 'Não foi possível encaminhar as mensagens';
        }
        if (key === 'NO_FORWARDABLE') {
          return 'Selecione mensagens com texto, mídia ou anexo';
        }
        if (key === 'DELETE_TITLE') return 'Apagar mensagens selecionadas?';
        if (key === 'DELETE_MESSAGE') {
          return 'As mensagens selecionadas serão apagadas desta conversa.';
        }
        if (key === 'DELETE') return 'Apagar';
        if (key === 'CANCEL') return 'Cancelar';
      }

      if (key === 'COPIED') {
        return this.$t('CONVERSATION.MESSAGE_SELECTION.COPIED');
      }
      if (key === 'DELETED') {
        return this.$t('CONVERSATION.MESSAGE_SELECTION.DELETED');
      }
      if (key === 'FORWARDED') {
        return this.$t('CONVERSATION.MESSAGE_SELECTION.FORWARDED');
      }
      if (key === 'FORWARD_FAILED') {
        return this.$t('CONVERSATION.MESSAGE_SELECTION.FORWARD_FAILED');
      }
      if (key === 'NO_FORWARDABLE') {
        return this.$t('CONVERSATION.MESSAGE_SELECTION.NO_FORWARDABLE');
      }
      if (key === 'DELETE_TITLE') {
        return this.$t('CONVERSATION.MESSAGE_SELECTION.DELETE_TITLE');
      }
      if (key === 'DELETE_MESSAGE') {
        return this.$t('CONVERSATION.MESSAGE_SELECTION.DELETE_MESSAGE');
      }
      if (key === 'DELETE') {
        return this.$t('CONVERSATION.MESSAGE_SELECTION.DELETE');
      }

      return this.$t('CONVERSATION.MESSAGE_SELECTION.CANCEL');
    },
    toggleMessageSelection(message) {
      const messageIds = message.mediaGroupMessageIds || [message.id];
      if (!messageIds[0]) return;

      this.isMessageSelectionMode = true;
      if (messageIds.every(id => this.selectedMessageIds.includes(id))) {
        this.selectedMessageIds = this.selectedMessageIds.filter(
          selectedId => !messageIds.includes(selectedId)
        );
      } else {
        this.selectedMessageIds = [
          ...new Set([...this.selectedMessageIds, ...messageIds]),
        ];
      }

      if (!this.selectedMessageIds.length) {
        this.clearMessageSelection();
      }
    },
    clearMessageSelection() {
      this.isMessageSelectionMode = false;
      this.selectedMessageIds = [];
      this.galleryForwardMessage = null;
      this.showBulkDeleteModal = false;
      this.isForwardModalOpen = false;
    },
    async copySelectedMessages() {
      const text = this.selectedMessages
        .map(message => this.messageCopyText(message))
        .filter(Boolean)
        .join('\n\n');

      if (!text) {
        useAlert(this.messageSelectionText('NO_FORWARDABLE'));
        return;
      }

      await copyTextToClipboard(text);
      useAlert(this.messageSelectionText('COPIED'));
    },
    async downloadSelectedAttachments() {
      const attachments = this.downloadableSelectedAttachments;
      if (!attachments.length || this.isDownloadingSelection) return;

      this.isDownloadingSelection = true;
      try {
        if (attachments.length === 1) {
          const file = await this.attachmentToFile(attachments[0]);
          this.saveAttachmentBlob(file, file.name);
        } else {
          const files = await Promise.all(
            attachments.map((attachment, index) =>
              this.attachmentToFile(attachment, index)
            )
          );
          const contents = await Promise.all(
            files.map(file => file.arrayBuffer())
          );
          const entries = Object.fromEntries(
            files.map((file, index) => [
              `${index + 1}-${file.name.replace(/[\\/]/g, '_')}`,
              new Uint8Array(contents[index]),
            ])
          );
          const archive = await new Promise((resolve, reject) => {
            zip(entries, { level: 0 }, (error, data) => {
              if (error) reject(error);
              else resolve(data);
            });
          });
          this.saveAttachmentBlob(
            new Blob([archive], { type: 'application/zip' }),
            'anexos-chatwoot.zip'
          );
        }
        useAlert(this.$t('CONVERSATION.MESSAGE_SELECTION.DOWNLOADED'));
      } catch {
        useAlert(this.$t('CONVERSATION.MESSAGE_SELECTION.DOWNLOAD_FAILED'));
      } finally {
        this.isDownloadingSelection = false;
      }
    },
    openBulkDeleteModal() {
      if (!this.selectedMessages.length) return;
      this.showBulkDeleteModal = true;
    },
    closeBulkDeleteModal() {
      if (this.isBulkDeleting) return;
      this.showBulkDeleteModal = false;
    },
    async confirmBulkDeletion() {
      if (!this.selectedMessages.length || this.isBulkDeleting) return;

      this.isBulkDeleting = true;
      try {
        await Promise.all(
          this.selectedMessages.map(message =>
            this.$store.dispatch('deleteMessage', {
              conversationId: this.currentChat.id,
              messageId: message.id,
            })
          )
        );
        useAlert(this.messageSelectionText('DELETED'));
        this.clearMessageSelection();
      } catch {
        useAlert(this.$t('CONVERSATION.FAIL_DELETE_MESSSAGE'));
      } finally {
        this.isBulkDeleting = false;
      }
    },
    openForwardModal() {
      if (!this.canForwardSelectedMessages) {
        useAlert(this.messageSelectionText('NO_FORWARDABLE'));
        return;
      }
      this.isForwardModalOpen = true;
    },
    openGalleryForward(attachment) {
      const messageId = Number(attachment.message_id || attachment.messageId);
      if (!messageId) return;
      this.clearMessageSelection();
      this.galleryForwardMessage = this.getMessages.find(
        message => message.id === messageId
      ) || {
        id: messageId,
        content: '',
        attachments: [attachment],
      };
      this.selectedMessageIds = [messageId];
      this.isMessageSelectionMode = true;
      this.openForwardModal();
    },
    async conversationIdForForwardTarget(target) {
      if (target.type === 'conversation') return target.conversationId;

      const response = await InboxesAPI.createWhatsmeowDirectConversation(
        this.inboxId,
        {
          participant_phone: target.phoneNumber,
          participant_name: target.label,
        }
      );
      return response.data?.conversation_id || response.data?.display_id;
    },
    async forwardSelectedMessages(targets) {
      if (!targets.length || this.isForwardingMessages) return;

      this.isForwardingMessages = true;
      try {
        const conversationIds = await Promise.all(
          targets.map(target => this.conversationIdForForwardTarget(target))
        );

        const validConversationIds = [
          ...new Set(conversationIds.filter(Boolean)),
        ];
        const sendTasks = validConversationIds.flatMap(conversationId =>
          this.forwardableSelectedMessages.map(message => ({
            conversationId,
            message,
          }))
        );

        await sendTasks.reduce(
          (promise, { conversationId, message }) =>
            promise.then(() =>
              this.forwardMessageToConversation(conversationId, message)
            ),
          Promise.resolve()
        );

        useAlert(this.messageSelectionText('FORWARDED'));
        this.clearMessageSelection();
      } catch (error) {
        useAlert(
          error?.response?.data?.message ||
            error?.response?.data?.error ||
            this.messageSelectionText('FORWARD_FAILED')
        );
      } finally {
        this.isForwardingMessages = false;
      }
    },
    toggleReplyEditorSize() {
      this.resizableEditorWrapperRef?.toggleEditorExpand?.();
    },
    resetReplyEditorHeight() {
      this.resizableEditorWrapperRef?.resetEditorHeight?.();
    },
  },
};
</script>

<template>
  <div
    ref="messagesViewRef"
    class="flex flex-col justify-between flex-grow h-full min-w-0 m-0"
  >
    <div ref="topBannerRef">
      <Banner
        v-if="isInstagramRestrictionBannerVisible"
        color-scheme="warning"
        class="mx-2 mt-2 min-h-12 !h-auto rounded-lg"
        :banner-message="$t('CONVERSATION.INSTAGRAM_RESTRICTION_BANNER')"
        :href-link="instagramRestrictionStatusUrl"
        :href-link-text="$t('CONVERSATION.INSTAGRAM_RESTRICTION_STATUS_LINK')"
      />
      <Banner
        v-if="currentChat.anonymous_caller"
        color-scheme="alert"
        class="mx-2 mt-2 overflow-hidden rounded-lg"
        :banner-message="$t('CONVERSATION.ANONYMOUS_CALLER_CANNOT_REPLY')"
      />
      <Banner
        v-else-if="!currentChat.can_reply"
        color-scheme="alert"
        class="mx-2 mt-2 overflow-hidden rounded-lg"
        :banner-message="replyWindowBannerMessage"
        :href-link="replyWindowLink"
        :href-link-text="replyWindowLinkText"
      />
      <Banner
        v-if="hasDuplicateInstagramInbox"
        color-scheme="alert"
        class="mx-2 mt-2 overflow-hidden rounded-lg"
        :banner-message="$t('CONVERSATION.OLD_INSTAGRAM_INBOX_REPLY_BANNER')"
      />
    </div>
    <MessageList
      ref="conversationPanelRef"
      class="conversation-panel flex-shrink flex-grow basis-px flex flex-col overflow-y-auto relative h-full m-0 transition-[padding]"
      :class="[foldMotion, isReplyFolded ? 'pb-16' : 'pb-4']"
      :current-user-id="currentUserId"
      :first-unread-id="unReadMessages[0]?.id"
      :is-an-email-channel="isAnEmailChannel"
      :inbox-supports-reply-to="inboxSupportsReplyTo"
      :is-selection-mode="isMessageSelectionMode"
      :selected-message-ids="selectedMessageIds"
      :messages="timelineMessages"
      :campaign-history="visibleCampaignHistory"
      @retry="handleMessageRetry"
      @select="toggleMessageSelection"
      @forward="openGalleryForward"
    >
      <template #beforeAll>
        <transition name="slide-up">
          <!-- eslint-disable-next-line vue/require-toggle-inside-transition -->
          <li
            class="min-h-[4rem] flex flex-shrink-0 flex-grow-0 items-center flex-auto justify-center max-w-full mt-0 mr-0 mb-1 ml-0 relative first:mt-auto last:mb-0"
          >
            <Spinner v-if="shouldShowSpinner" class="text-n-brand" />
          </li>
        </transition>
        <ContactConversationLink
          v-if="olderConversation && listLoadingStatus"
          direction="older"
          :conversation="olderConversation"
          :to="
            buildConversationPath(olderConversation.id, {
              keepFolderScope: false,
            })
          "
          @navigate="openConversation(olderConversation)"
        />
        <ReferralBubble v-if="referralData" :referral="referralData" />
        <li v-if="hasMoreCampaignHistory" class="flex justify-center py-3">
          <NextButton
            :label="$t('CAMPAIGN.HISTORY.LOAD_MORE')"
            :disabled="isCampaignHistoryLoading"
            sm
            ghost
            @click="loadCampaignHistory"
          />
        </li>
      </template>
      <template #unreadBadge>
        <li
          v-show="unreadMessageCount != 0"
          class="list-none flex justify-center items-center"
        >
          <span
            class="shadow-lg rounded-full bg-n-brand text-white text-xs font-medium my-2.5 mx-auto px-2.5 py-1.5"
          >
            {{ unreadMessageLabel }}
          </span>
        </li>
      </template>
      <template #after>
        <ContactConversationLink
          v-if="newerConversation"
          direction="newer"
          :conversation="newerConversation"
          :to="
            buildConversationPath(newerConversation.id, {
              keepFolderScope: false,
            })
          "
          @navigate="openConversation(newerConversation)"
        />
      </template>
    </MessageList>
    <Transition
      enter-active-class="transition-all duration-200 ease-out motion-reduce:transition-none"
      enter-from-class="translate-y-full opacity-0"
      leave-active-class="transition-all duration-150 ease-in motion-reduce:transition-none"
      leave-to-class="translate-y-full opacity-0"
    >
      <MessageSelectionToolbar
        v-if="isMessageSelectionMode"
        :selected-count="selectedMessageIds.length"
        :can-forward="canForwardSelectedMessages"
        :can-download="downloadableSelectedAttachments.length > 0"
        :is-downloading="isDownloadingSelection"
        :is-deleting="isBulkDeleting"
        :is-forwarding="isForwardingMessages"
        @clear="clearMessageSelection"
        @copy="copySelectedMessages"
        @download="downloadSelectedAttachments"
        @delete="openBulkDeleteModal"
        @forward="openForwardModal"
      />
    </Transition>
    <ForwardMessagesModal
      :is-open="isForwardModalOpen"
      :conversations="allConversations"
      :current-user-id="currentUserId"
      :selected-count="selectedMessageIds.length"
      :is-forwarding="isForwardingMessages"
      @close="isForwardModalOpen = false"
      @send="forwardSelectedMessages"
    />
    <Teleport to="body">
      <woot-delete-modal
        v-if="showBulkDeleteModal"
        v-model:show="showBulkDeleteModal"
        class="context-menu--delete-modal"
        :on-close="closeBulkDeleteModal"
        :on-confirm="confirmBulkDeletion"
        :title="messageSelectionText('DELETE_TITLE')"
        :message="messageSelectionText('DELETE_MESSAGE')"
        :confirm-text="messageSelectionText('DELETE')"
        :reject-text="messageSelectionText('CANCEL')"
      />
    </Teleport>
    <div
      class="flex relative flex-col bg-n-surface-1 transition-[padding] duration-200 ease-out motion-reduce:transition-none"
      :class="{ 'pb-14': isMessageSelectionMode }"
    >
      <div
        v-if="isAnyoneTyping"
        class="absolute flex items-center w-full h-0"
        :class="isReplyFolded ? '-top-[5.5rem]' : '-top-7'"
      >
        <div
          class="flex py-2 pr-4 pl-5 shadow-md rounded-full bg-white dark:bg-n-solid-3 text-n-teal-11 text-xs font-semibold my-2.5 mx-auto"
        >
          <span
            v-if="isAnyoneRecordingAudio"
            class="i-lucide-mic mr-1.5 size-4"
          />
          {{ typingUserNames }}
          <img
            class="w-6 ltr:ml-2 rtl:mr-2"
            src="assets/images/typing.gif"
            alt=""
          />
        </div>
      </div>
      <Transition v-bind="foldTransition">
        <div
          v-if="isReplyFolded"
          class="absolute inset-x-0 bottom-0 z-10 grid grid-rows-[var(--fold-rows,1fr)]"
        >
          <div class="min-h-0 min-w-0">
            <CollapsedReplyBar
              class="m-2"
              :reply-label="
                isReadingHistory
                  ? $t('CONVERSATION.CONTACT_HISTORY.REPLY_TO_OLDER')
                  : $t('CONVERSATION.REPLYBOX.REPLY')
              "
              :has-latest="isReadingHistory && Boolean(latestConversation)"
              :can-reply="canSendPublicReply"
              @open="revealReplyBox"
              @go-to-latest="openConversation(latestConversation)"
            />
          </div>
        </div>
      </Transition>
      <Transition v-bind="foldTransition">
        <div
          v-show="!isReplyFolded"
          class="grid grid-rows-[var(--fold-rows,1fr)]"
        >
          <div class="min-h-0 min-w-0">
            <ResizableEditorWrapper
              ref="resizableEditorWrapperRef"
              :container-height="Math.max(0, containerHeight - topBannerHeight)"
              @collapse="collapseReplyBox"
            >
              <ReplyBox
                ref="replyBoxRef"
                @toggle-editor-size="toggleReplyEditorSize"
              />
            </ResizableEditorWrapper>
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>

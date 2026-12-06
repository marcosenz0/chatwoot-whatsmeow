<script setup>
import { onMounted, onBeforeUnmount, computed, ref, toRefs, watch } from 'vue';
import { useStore } from 'vuex';
import { useTimeoutFn } from '@vueuse/core';
import { useAlert, useTrack } from 'dashboard/composables';
import { isContactSide } from 'dashboard/store/modules/conversations/helpers';
import { useMapGetter } from 'dashboard/composables/store';
import { emitter } from 'shared/helpers/mitt';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { LocalStorage } from 'shared/helpers/localStorage';
import { ACCOUNT_EVENTS } from 'dashboard/helper/AnalyticsHelper/events';
import { LOCAL_STORAGE_KEYS } from 'dashboard/constants/localStorage';
import { getInboxIconByType } from 'dashboard/helper/inbox';
import { BUS_EVENTS } from 'shared/constants/busEvents';
import Avatar from 'next/avatar/Avatar.vue';
import ContextMenu from 'dashboard/modules/conversations/components/MessageContextMenu.vue';
import { useBranding } from 'shared/composables/useBranding';
import { isWhatsmeowSticker } from 'dashboard/helper/whatsmeowStickerHelper';
import { getInstagramPreviewUrl } from 'dashboard/helper/instagramMediaHelper';
import { useTranslations } from 'dashboard/composables/useTranslations';
import { provideMessageContext } from './provider.js';
import {
  MESSAGE_TYPES,
  ATTACHMENT_TYPES,
  MESSAGE_VARIANTS,
  SENDER_TYPES,
  ORIENTATION,
  MESSAGE_STATUS,
  CONTENT_TYPES,
} from './constants';

import TextBubble from './bubbles/Text/Index.vue';
import ActivityBubble from './bubbles/Activity.vue';
import ImageBubble from './bubbles/Image.vue';
import StickerBubble from './bubbles/Sticker.vue';
import FileBubble from './bubbles/File.vue';
import AudioBubble from './bubbles/Audio.vue';
import VideoBubble from './bubbles/Video.vue';
import EmbedBubble from './bubbles/Embed.vue';
import FallbackBubble from './bubbles/Fallback.vue';
import InstagramStoryBubble from './bubbles/InstagramStory.vue';
import InstagramMediaBubble from './bubbles/InstagramMedia.vue';
import EmailBubble from './bubbles/Email/Index.vue';
import UnsupportedBubble from './bubbles/Unsupported.vue';
import ContactBubble from './bubbles/Contact.vue';
import DyteBubble from './bubbles/Dyte.vue';
import LocationBubble from './bubbles/Location.vue';
import CSATBubble from './bubbles/CSAT.vue';
import FormBubble from './bubbles/Form.vue';
import VoiceCallBubble from './bubbles/VoiceCall.vue';
import WhatsmeowCallBubble from './bubbles/WhatsmeowCall.vue';
import WhatsmeowPixBubble from './bubbles/WhatsmeowPix.vue';
import WhatsmeowParticipantActions from './WhatsmeowParticipantActions.vue';
import MessageReactionButton from './MessageReactionButton.vue';
import MessageReactionPopover from './MessageReactionPopover.vue';
import WhatsappFlowResponseBubble from './bubbles/WhatsappFlowResponse.vue';
import WhatsappReferral from './bubbles/Text/WhatsappReferral.vue';

import MessageError from './MessageError.vue';
import ForwardEmailPanel from './forward/ForwardEmailPanel.vue';
import ForwardedEmailBanner from './forward/ForwardedEmailBanner.vue';

/**
 * @typedef {Object} Attachment
 * @property {number} id - Unique identifier for the attachment
 * @property {number} messageId - ID of the associated message
 * @property {'image'|'audio'|'video'|'file'|'location'|'fallback'|'share'|'story_mention'|'contact'|'ig_reel'} fileType - Type of the attachment (file or image)
 * @property {number} accountId - ID of the associated account
 * @property {string|null} extension - File extension
 * @property {string} dataUrl - URL to access the full attachment data
 * @property {string} thumbUrl - URL to access the thumbnail version
 * @property {number} fileSize - Size of the file in bytes
 * @property {number|null} width - Width of the image if applicable
 * @property {number|null} height - Height of the image if applicable
 */

/**
 * @typedef {Object} Sender
 * @property {Object} additional_attributes - Additional attributes of the sender
 * @property {Object} custom_attributes - Custom attributes of the sender
 * @property {string} email - Email of the sender
 * @property {number} id - ID of the sender
 * @property {string|null} identifier - Identifier of the sender
 * @property {string} name - Name of the sender
 * @property {string|null} phone_number - Phone number of the sender
 * @property {string} thumbnail - Thumbnail URL of the sender
 * @property {string} type - Type of sender
 */

/**
 * @typedef {Object} ContentAttributes
 * @property {string} externalError - an error message to be shown if the message failed to send
 */

/**
 * @typedef {Object} Props
 * @property {('sent'|'delivered'|'read'|'failed'|'progress')} status - The delivery status of the message
 * @property {ContentAttributes} [contentAttributes={}] - Additional attributes of the message content
 * @property {Attachment[]} [attachments=[]] - The attachments associated with the message
 * @property {Sender|null} [sender=null] - The sender information
 * @property {boolean} [private=false] - Whether the message is private
 * @property {number|null} [senderId=null] - The ID of the sender
 * @property {number} createdAt - Timestamp when the message was created
 * @property {number} currentUserId - The ID of the current user
 * @property {number} id - The unique identifier for the message
 * @property {number} messageType - The type of message (must be one of MESSAGE_TYPES)
 * @property {string|null} [error=null] - Error message if the message failed to send
 * @property {string|null} [senderType=null] - The type of the sender
 * @property {string} content - The message content
 * @property {boolean} [groupWithNext=false] - Whether the message should be grouped with the next message
 * @property {Object|null} [inReplyTo=null] - The message to which this message is a reply
 * @property {boolean} [isEmailInbox=false] - Whether the message is from an email inbox
 * @property {number} conversationId - The ID of the conversation to which the message belongs
 * @property {number} inboxId - The ID of the inbox to which the message belongs
 */

// eslint-disable-next-line vue/define-macros-order
const props = defineProps({
  id: { type: Number, required: true },
  messageType: {
    type: Number,
    required: true,
    validator: value => Object.values(MESSAGE_TYPES).includes(value),
  },
  status: {
    type: String,
    required: true,
    validator: value => Object.values(MESSAGE_STATUS).includes(value),
  },
  attachments: { type: Array, default: () => [] },
  // eslint-disable-next-line vue/no-unused-properties
  mediaGroup: { type: Array, default: () => [] },
  call: { type: Object, default: null }, // eslint-disable-line vue/no-unused-properties
  content: { type: String, default: null },
  contentAttributes: { type: Object, default: () => ({}) },
  contentType: {
    type: String,
    default: 'text',
    validator: value => Object.values(CONTENT_TYPES).includes(value),
  },
  conversationId: { type: Number, required: true },
  createdAt: { type: Number, required: true }, // eslint-disable-line vue/no-unused-properties
  currentUserId: { type: Number, required: true }, // eslint-disable-line vue/no-unused-properties
  groupWithNext: { type: Boolean, default: false },
  inboxId: { type: Number, default: null }, // eslint-disable-line vue/no-unused-properties
  inboxSupportsReplyTo: { type: Object, default: () => ({}) },
  inReplyTo: { type: Object, default: null }, // eslint-disable-line vue/no-unused-properties
  isEmailInbox: { type: Boolean, default: false },
  private: { type: Boolean, default: false },
  additionalAttributes: { type: Object, default: () => ({}) }, // eslint-disable-line vue/no-unused-properties
  sender: { type: Object, default: null },
  senderId: { type: Number, default: null },
  senderType: { type: String, default: null },
  sourceId: { type: String, default: '' }, // eslint-disable-line vue/no-unused-properties
  isSelectionMode: { type: Boolean, default: false },
  isSelected: { type: Boolean, default: false },
  isPreview: { type: Boolean, default: false },
});

const emit = defineEmits(['retry', 'select', 'forward']);

const AUDIO_FILE_EXTENSIONS = [
  'aac',
  'm4a',
  'mp3',
  'oga',
  'ogg',
  'opus',
  'wav',
  'webm',
];

const contextMenuPosition = ref({});
const showBackgroundHighlight = ref(false);
const showContextMenu = ref(false);
const showForwardEmail = ref(false);
const forwardEmailPosition = ref({});
const { t } = useI18n();
const route = useRoute();
const store = useStore();
const inboxGetter = useMapGetter('inboxes/getInbox');
const inbox = computed(() => inboxGetter.value(props.inboxId) || {});
const isOnChatwootCloud = useMapGetter('globalConfig/isOnChatwootCloud');
const { replaceInstallationName } = useBranding();
const autoTranslate = useMapGetter('getAutoTranslate');
const translationState = useMapGetter('getMessageTranslationState');
const showingOriginal = ref(false);
const contactSide = computed(() =>
  isContactSide(props.messageType, props.sender?.type ?? props.senderType)
);
const { translationContent } = useTranslations(
  computed(() => props.contentAttributes),
  contactSide
);
const displayedContent = computed(() =>
  showingOriginal.value || !translationContent.value
    ? props.content
    : translationContent.value
);

const isAutoTranslated = computed(() => {
  const { pending } = translationState.value(props.id);
  return (
    !!autoTranslate.value.language && (!!translationContent.value || pending)
  );
});

const isCaptainMessage = computed(() => {
  const senderType = props.sender?.type ?? props.senderType;
  return senderType === SENDER_TYPES.CAPTAIN_ASSISTANT;
});

const isMarcoxMessage = computed(
  () =>
    (props.sender?.type ?? props.senderType) ===
      SENDER_TYPES.MARCOX_ASSISTANT ||
    props.additionalAttributes?.marcosxAi === true
);

/**
 * Computes the message variant based on props
 * @type {import('vue').ComputedRef<'user'|'agent'|'activity'|'private'|'bot'|'template'>}
 */
const variant = computed(() => {
  if (props.private) return MESSAGE_VARIANTS.PRIVATE;

  if (props.isEmailInbox) {
    const emailInboxTypes = [MESSAGE_TYPES.INCOMING, MESSAGE_TYPES.OUTGOING];
    if (emailInboxTypes.includes(props.messageType)) {
      return MESSAGE_VARIANTS.EMAIL;
    }
  }

  if (props.contentType === CONTENT_TYPES.INCOMING_EMAIL) {
    return MESSAGE_VARIANTS.EMAIL;
  }

  if (props.status === MESSAGE_STATUS.FAILED) return MESSAGE_VARIANTS.ERROR;
  if (props.contentAttributes?.isUnsupported)
    return MESSAGE_VARIANTS.UNSUPPORTED;

  if (props.contentAttributes?.externalEcho) {
    return MESSAGE_VARIANTS.AGENT;
  }

  const isBot =
    props.sender?.type === SENDER_TYPES.AGENT_BOT ||
    props.senderType === SENDER_TYPES.AGENT_BOT ||
    (!props.sender && !props.additionalAttributes?.senderName);
  if (isBot && props.messageType === MESSAGE_TYPES.OUTGOING) {
    return MESSAGE_VARIANTS.BOT;
  }

  const variants = {
    [MESSAGE_TYPES.INCOMING]: MESSAGE_VARIANTS.USER,
    [MESSAGE_TYPES.ACTIVITY]: MESSAGE_VARIANTS.ACTIVITY,
    [MESSAGE_TYPES.OUTGOING]: MESSAGE_VARIANTS.AGENT,
    [MESSAGE_TYPES.TEMPLATE]: MESSAGE_VARIANTS.TEMPLATE,
  };

  return variants[props.messageType] || MESSAGE_VARIANTS.USER;
});

const isBotOrAgentMessage = computed(() => {
  if (props.messageType === MESSAGE_TYPES.ACTIVITY) {
    return false;
  }
  // if an outgoing message is still processing, then it's definitely a
  // message sent by the current user
  if (
    props.status === MESSAGE_STATUS.PROGRESS &&
    props.messageType === MESSAGE_TYPES.OUTGOING
  ) {
    return true;
  }
  const senderId = props.senderId ?? props.sender?.id;
  const senderType = props.sender?.type ?? props.senderType;

  if (!senderType || !senderId) {
    return true;
  }

  if (
    [
      SENDER_TYPES.AGENT_BOT,
      SENDER_TYPES.CAPTAIN_ASSISTANT,
      SENDER_TYPES.MARCOX_ASSISTANT,
    ].includes(senderType)
  ) {
    return true;
  }

  return senderType.toLowerCase() === SENDER_TYPES.USER.toLowerCase();
});

/**
 * Computes the message orientation based on sender type and message type
 * @returns {import('vue').ComputedRef<'left'|'right'|'center'>} The computed orientation
 */
const orientation = computed(() => {
  if (isBotOrAgentMessage.value) {
    return ORIENTATION.RIGHT;
  }

  if (props.messageType === MESSAGE_TYPES.ACTIVITY) return ORIENTATION.CENTER;

  return ORIENTATION.LEFT;
});

const flexOrientationClass = computed(() => {
  const map = {
    [ORIENTATION.LEFT]: 'justify-start',
    [ORIENTATION.RIGHT]: 'justify-end',
    [ORIENTATION.CENTER]: 'justify-center',
  };

  return map[orientation.value];
});

const gridClass = computed(() => {
  const map = {
    [ORIENTATION.LEFT]: 'grid grid-cols-1fr',
    [ORIENTATION.RIGHT]: 'grid grid-cols-[1fr_24px]',
  };

  return map[orientation.value];
});

const gridTemplate = computed(() => {
  const map = {
    [ORIENTATION.LEFT]: `
      "bubble"
      "meta"
    `,
    [ORIENTATION.RIGHT]: `
      "bubble avatar"
      "meta spacer"
    `,
  };

  return map[orientation.value];
});

const shouldGroupWithNext = computed(() => {
  if (props.status === MESSAGE_STATUS.FAILED) return false;

  return props.groupWithNext;
});

const shouldShowAvatar = computed(() => {
  if (props.messageType === MESSAGE_TYPES.ACTIVITY) return false;
  if (orientation.value === ORIENTATION.LEFT) return false;

  return true;
});

const showInstagramLink = ref(false);
const instagramPreview = computed(() => {
  if (props.attachments.length === 1) {
    return getInstagramPreviewUrl(props.attachments[0].dataUrl);
  }
  if (!props.attachments.length && props.contentType === 'text') {
    return getInstagramPreviewUrl(props.content);
  }
  return null;
});

const componentToRender = computed(() => {
  if (props.isEmailInbox && !props.private) {
    const emailInboxTypes = [MESSAGE_TYPES.INCOMING, MESSAGE_TYPES.OUTGOING];
    if (emailInboxTypes.includes(props.messageType)) return EmailBubble;
  }

  if (props.contentAttributes?.whatsappFlowResponse) {
    return WhatsappFlowResponseBubble;
  }

  if (props.contentType === CONTENT_TYPES.INPUT_CSAT) {
    return CSATBubble;
  }

  if (
    [CONTENT_TYPES.INPUT_SELECT, CONTENT_TYPES.FORM].includes(props.contentType)
  ) {
    return FormBubble;
  }

  if (props.contentType === CONTENT_TYPES.VOICE_CALL) {
    if (
      props.contentAttributes.whatsmeowCall ||
      props.contentAttributes.whatsmeow_call
    )
      return WhatsmeowCallBubble;
    return VoiceCallBubble;
  }

  if (props.contentType === CONTENT_TYPES.INCOMING_EMAIL) {
    return EmailBubble;
  }

  if (props.contentAttributes?.isUnsupported) {
    return UnsupportedBubble;
  }

  if (
    props.contentAttributes?.whatsmeowPix ||
    props.contentAttributes?.whatsmeow_pix
  ) {
    return WhatsmeowPixBubble;
  }

  if (props.contentAttributes.type === 'dyte') {
    return DyteBubble;
  }

  if (instagramPreview.value) {
    return InstagramMediaBubble;
  }

  if (
    props.attachments?.length === 1 &&
    props.attachments[0].fileType === ATTACHMENT_TYPES.IG_POST
  ) {
    const { contentType } = props.attachments[0];
    if (contentType?.startsWith('image/')) return ImageBubble;
    if (contentType?.startsWith('video/')) return VideoBubble;
  }

  const instagramSharedTypes = [
    ATTACHMENT_TYPES.STORY_MENTION,
    ATTACHMENT_TYPES.IG_STORY,
    ATTACHMENT_TYPES.IG_STORY_REPLY,
    ATTACHMENT_TYPES.IG_POST,
  ];
  if (instagramSharedTypes.includes(props.contentAttributes.imageType)) {
    return InstagramStoryBubble;
  }

  if (
    props.attachments?.length > 1 &&
    props.attachments.every(
      item =>
        item.fileType === ATTACHMENT_TYPES.IMAGE && !isWhatsmeowSticker(item)
    )
  ) {
    return ImageBubble;
  }

  if (Array.isArray(props.attachments) && props.attachments.length === 1) {
    const attachment = props.attachments[0];
    const { fileType } = attachment;

    if (fileType === ATTACHMENT_TYPES.FALLBACK) return FallbackBubble;

    if (fileType === ATTACHMENT_TYPES.IMAGE && !isWhatsmeowSticker(attachment))
      return ImageBubble;

    if ([ATTACHMENT_TYPES.VIDEO, ATTACHMENT_TYPES.IG_REEL].includes(fileType))
      return VideoBubble;

    if (!props.content) {
      if (fileType === ATTACHMENT_TYPES.IMAGE) return StickerBubble;
      if (fileType === ATTACHMENT_TYPES.FILE) return FileBubble;
      if (fileType === ATTACHMENT_TYPES.AUDIO) return AudioBubble;
      if (fileType === ATTACHMENT_TYPES.EMBED) return EmbedBubble;
      if (fileType === ATTACHMENT_TYPES.LOCATION) return LocationBubble;
    }
    // Attachment content is the name of the contact
    if (fileType === ATTACHMENT_TYPES.CONTACT) return ContactBubble;
  }

  return TextBubble;
});

const shouldShowContextMenu = computed(
  () => !props.isPreview && !props.contentAttributes?.isUnsupported
);

const isBubble = computed(
  () =>
    props.messageType !== MESSAGE_TYPES.ACTIVITY &&
    !props.contentAttributes.whatsmeowCall &&
    !props.contentAttributes.whatsmeow_call
);

const isMessageDeleted = computed(() => props.contentAttributes?.deleted);

const isLocallyDeleted = computed(() => {
  const deletedBy =
    props.contentAttributes?.deletedBy || props.contentAttributes?.deleted_by;

  return !!isMessageDeleted.value && !!deletedBy;
});
const isForwardedEmail = computed(
  () => !!props.contentAttributes?.forwardedMessageId && !isMessageDeleted.value
);

const shouldShowWhatsappReferral = computed(
  () =>
    variant.value === MESSAGE_VARIANTS.USER &&
    !!props.contentAttributes?.referral
);

const payloadForContextMenu = computed(() => ({
  id: props.id,
  attachments: props.attachments,
  content_attributes: props.contentAttributes,
  content: displayedContent.value,
  conversation_id: props.conversationId,
  source_id: props.sourceId,
  inbox_id: props.inboxId,
  private: props.private,
  additional_attributes: props.additionalAttributes,
  message_type: props.messageType,
}));

const isWhatsmeowInbox = computed(
  () =>
    inbox.value.channel_type === 'Channel::Whatsmeow' ||
    inbox.value.channelType === 'Channel::Whatsmeow'
);

const isFailedOrProcessing = computed(
  () =>
    props.status === MESSAGE_STATUS.FAILED ||
    props.status === MESSAGE_STATUS.PROGRESS
);

const isSelectableMessage = computed(
  () =>
    !props.isPreview &&
    isBubble.value &&
    !isMessageDeleted.value &&
    !isFailedOrProcessing.value
);

const canReactToMessage = computed(
  () =>
    !props.isPreview &&
    isWhatsmeowInbox.value &&
    isBubble.value &&
    !props.private &&
    !isMessageDeleted.value &&
    !isFailedOrProcessing.value &&
    !!props.sourceId
);

const whatsmeowReactions = computed(() => {
  const reactions =
    props.contentAttributes?.whatsmeowReactions ||
    props.contentAttributes?.whatsmeow_reactions;
  const latestReaction =
    props.contentAttributes?.whatsmeowReaction ||
    props.contentAttributes?.whatsmeow_reaction;

  if (Array.isArray(reactions) && reactions.length) {
    return reactions;
  }

  return latestReaction ? [latestReaction] : [];
});

const reactionEmoji = reaction => {
  if (typeof reaction === 'string') return reaction;

  return reaction?.emoji || reaction?.reaction || '';
};

const isCurrentUserReaction = reaction => {
  if (!reaction || typeof reaction === 'string') return false;

  return reaction.from_me || reaction.fromMe || reaction.sender === 'chatwoot';
};

const currentUserReaction = computed(() =>
  whatsmeowReactions.value.find(reaction => isCurrentUserReaction(reaction))
);

const currentUserReactionEmoji = computed(() =>
  reactionEmoji(currentUserReaction.value)
);

const displayedReactionEmojis = computed(() => {
  const emojis = whatsmeowReactions.value
    .map(reactionEmoji)
    .filter(emoji => typeof emoji === 'string' && emoji.length);
  return [...new Set(emojis)].slice(-3).join(' ');
});

const canDeleteForEveryone = computed(
  () =>
    isWhatsmeowInbox.value &&
    props.messageType === MESSAGE_TYPES.OUTGOING &&
    !props.private &&
    !isMessageDeleted.value &&
    !isFailedOrProcessing.value &&
    !!props.sourceId
);

const canEditMessage = computed(() => {
  const hasAttachments = !!(props.attachments && props.attachments.length > 0);

  return (
    isWhatsmeowInbox.value &&
    props.messageType === MESSAGE_TYPES.OUTGOING &&
    !props.private &&
    !isMessageDeleted.value &&
    !isFailedOrProcessing.value &&
    !!props.sourceId &&
    !!props.content &&
    !hasAttachments
  );
});

const isAudioAttachment = attachment => {
  const fileType = attachment.fileType || attachment.file_type;
  const contentType = (
    attachment.contentType ||
    attachment.content_type ||
    ''
  ).toLowerCase();
  const extension = (attachment.extension || '').toLowerCase();

  return (
    fileType === ATTACHMENT_TYPES.AUDIO ||
    contentType.startsWith('audio/') ||
    AUDIO_FILE_EXTENSIONS.includes(extension)
  );
};

const hasAudioAttachment = computed(() =>
  props.attachments?.some(attachment => isAudioAttachment(attachment))
);

const actionRailClass = computed(() => {
  const sideClass =
    orientation.value === ORIENTATION.RIGHT
      ? 'right-full mr-1.5'
      : 'left-full ml-1.5';
  const verticalClass = hasAudioAttachment.value
    ? 'top-1'
    : 'top-1/2 -translate-y-1/2';

  return `${sideClass} ${verticalClass}`;
});

const contextMenuEnabledOptions = computed(() => {
  const hasText = !!props.content;
  const hasAttachments = !!(props.attachments && props.attachments.length > 0);

  const isOutgoing = props.messageType === MESSAGE_TYPES.OUTGOING;

  return {
    instagramPreview: !!instagramPreview.value && !isMessageDeleted.value,
    instagramLinkVisible: showInstagramLink.value,
    copy: hasText,
    delete:
      (hasText || hasAttachments) &&
      !isFailedOrProcessing.value &&
      !isMessageDeleted.value,
    permanentDelete:
      (hasText || hasAttachments) &&
      !isFailedOrProcessing.value &&
      isLocallyDeleted.value,
    cannedResponse: isOutgoing && hasText && !isMessageDeleted.value,
    copyLink: !isFailedOrProcessing.value,
    select: isSelectableMessage.value,
    translate:
      !isFailedOrProcessing.value &&
      !isMessageDeleted.value &&
      hasText &&
      !isAutoTranslated.value,
    replyTo:
      !props.private &&
      props.inboxSupportsReplyTo.outgoing &&
      !isFailedOrProcessing.value,
    downloadAudio:
      hasAudioAttachment.value &&
      !isFailedOrProcessing.value &&
      !isMessageDeleted.value,
    reaction: canReactToMessage.value,
    edit: canEditMessage.value,
    deleteForEveryone: canDeleteForEveryone.value,
    forwardEmail:
      props.isEmailInbox &&
      !props.private &&
      !isFailedOrProcessing.value &&
      !isMessageDeleted.value,
    report:
      isOnChatwootCloud.value &&
      isCaptainMessage.value &&
      !isMessageDeleted.value,
  };
});

const shouldRenderMessage = computed(() => {
  const hasAttachments = !!(props.attachments && props.attachments.length > 0);
  const isEmailContentType = props.contentType === CONTENT_TYPES.INCOMING_EMAIL;
  const isUnsupported = props.contentAttributes?.isUnsupported;
  const isAnIntegrationMessage =
    props.contentType === CONTENT_TYPES.INTEGRATIONS;
  const hasWhatsappFlowResponse =
    !!props.contentAttributes?.whatsappFlowResponse;
  const isFailedMessage = props.status === MESSAGE_STATUS.FAILED;
  const hasExternalError = !!props.contentAttributes?.externalError;

  return (
    hasAttachments ||
    props.content ||
    isMessageDeleted.value ||
    isEmailContentType ||
    isUnsupported ||
    isAnIntegrationMessage ||
    hasWhatsappFlowResponse ||
    shouldShowWhatsappReferral.value ||
    isFailedMessage ||
    hasExternalError
  );
});

function openContextMenu(e) {
  const { target } = e;
  const isWhatsmeowStickerContextTarget = target?.closest?.(
    '[data-whatsmeow-sticker-context]'
  );
  const isAudioContextTarget = target?.closest?.('[data-bubble-name="audio"]');
  const shouldSkipContextMenu =
    !isAudioContextTarget &&
    !isWhatsmeowStickerContextTarget &&
    target?.classList.contains('skip-context-menu');
  if (shouldSkipContextMenu || getSelection().toString()) {
    return;
  }

  e.preventDefault();
  if (e.type === 'contextmenu') {
    useTrack(ACCOUNT_EVENTS.OPEN_MESSAGE_CONTEXT_MENU);
  }
  contextMenuPosition.value = {
    x: e.pageX || e.clientX,
    y: e.pageY || e.clientY,
  };
  showContextMenu.value = true;
}

function closeContextMenu() {
  showContextMenu.value = false;
  contextMenuPosition.value = { x: null, y: null };
}

function openForwardEmail() {
  forwardEmailPosition.value = { ...contextMenuPosition.value };
  showForwardEmail.value = true;
}

function handleReplyTo() {
  const replyStorageKey = LOCAL_STORAGE_KEYS.MESSAGE_REPLY_TO;
  const { conversationId, id: replyTo } = props;

  LocalStorage.updateJsonStore(replyStorageKey, conversationId, replyTo);
  emitter.emit(BUS_EVENTS.TOGGLE_REPLY_TO_MESSAGE, props);
}

function handleSelect() {
  emit('select', payloadForContextMenu.value);
}

function isInteractiveSelectionTarget(target) {
  return target?.closest?.(
    'a,button,input,textarea,select,audio,video,[role="button"],[data-selection-ignore]'
  );
}

const HOLD_DURATION_MS = 500;
const isHolding = ref(false);
let holdTimer;
let holdStart;
let suppressHoldClick = false;

function cancelHold() {
  clearTimeout(holdTimer);
  holdTimer = undefined;
  holdStart = undefined;
  isHolding.value = false;
}

function startHold(event) {
  if (
    props.isSelectionMode ||
    !isSelectableMessage.value ||
    event.button !== 0 ||
    isInteractiveSelectionTarget(event.target)
  )
    return;
  suppressHoldClick = false;
  cancelHold();
  holdStart = { x: event.clientX, y: event.clientY };
  isHolding.value = true;
  holdTimer = setTimeout(() => {
    holdTimer = undefined;
    holdStart = undefined;
    isHolding.value = false;
    suppressHoldClick = true;
    handleSelect();
    window.getSelection()?.removeAllRanges();
  }, HOLD_DURATION_MS);
}

function moveHold(event) {
  if (!holdStart) return;
  if (
    Math.abs(event.clientX - holdStart.x) > 12 ||
    Math.abs(event.clientY - holdStart.y) > 12
  ) {
    cancelHold();
  }
}

function handleHoldClick(event) {
  if (!suppressHoldClick) return;
  suppressHoldClick = false;
  event.preventDefault();
  event.stopImmediatePropagation();
  event.stopPropagation();
}

onBeforeUnmount(cancelHold);

function handleSelectionModeClick(event) {
  if (!props.isSelectionMode || !isSelectableMessage.value) return;
  if (isInteractiveSelectionTarget(event.target)) return;

  handleSelect();
}

async function handleReactToMessage(emoji) {
  const selectedEmoji = (emoji || '').toString().trim();
  const nextEmoji =
    selectedEmoji && selectedEmoji === currentUserReactionEmoji.value
      ? ''
      : selectedEmoji;

  try {
    await store.dispatch('reactToMessage', {
      conversationId: props.conversationId,
      messageId: props.id,
      emoji: nextEmoji,
    });
  } catch (error) {
    useAlert(error?.response?.data?.error || t('CONVERSATION.SEND_FAILED'));
  }
}

async function removeCurrentUserReaction() {
  if (!currentUserReaction.value) return;

  try {
    await store.dispatch('reactToMessage', {
      conversationId: props.conversationId,
      messageId: props.id,
      emoji: '',
    });
  } catch (error) {
    useAlert(error?.response?.data?.error || t('CONVERSATION.SEND_FAILED'));
  }
}

const avatarInfo = computed(() => {
  if (props.contentAttributes?.externalEcho) {
    const { name, avatar_url, channel_type, medium, voice_enabled } =
      inbox.value;
    const iconName = avatar_url
      ? null
      : getInboxIconByType(channel_type, medium, 'fill', voice_enabled);
    return {
      name: iconName ? '' : name || t('CONVERSATION.NATIVE_APP'),
      src: avatar_url || '',
      iconName,
    };
  }

  // If no sender, check for Slack (or other integration) sender info
  if (!props.sender) {
    const { senderName, senderAvatarUrl } = props.additionalAttributes || {};
    if (senderName) {
      return { name: senderName, src: senderAvatarUrl ?? '' };
    }
    return { name: t('CONVERSATION.BOT'), src: '' };
  }

  const { sender } = props;
  const { name, type, avatarUrl, thumbnail } = sender || {};

  // If sender type is agent bot, use avatarUrl
  if ([SENDER_TYPES.AGENT_BOT, SENDER_TYPES.CAPTAIN_ASSISTANT].includes(type)) {
    return {
      name: name ?? '',
      src: avatarUrl ?? '',
    };
  }

  // For all other senders, use thumbnail
  return {
    name: name ?? '',
    src: thumbnail ?? '',
  };
});

const avatarTooltip = computed(() => {
  if (props.contentAttributes?.externalEcho) {
    return replaceInstallationName(t('CONVERSATION.NATIVE_APP_ADVISORY'));
  }
  if (avatarInfo.value.name === '') return '';
  return `${t('CONVERSATION.SENT_BY')} ${avatarInfo.value.name}`;
});

const groupParticipantName = computed(
  () => props.contentAttributes?.participantName || props.sender?.name || ''
);

const groupParticipantPhone = computed(
  () =>
    props.contentAttributes?.participantPhone || props.sender?.phoneNumber || ''
);

const groupParticipantJid = computed(
  () => props.contentAttributes?.participantJid || ''
);

const groupParticipantLidJid = computed(
  () => props.contentAttributes?.participantLidJid || ''
);

const whatsmeowGroupJid = computed(
  () => props.contentAttributes?.groupJid || ''
);

const shouldShowGroupParticipant = computed(
  () =>
    props.contentAttributes?.whatsmeowGroup &&
    orientation.value === ORIENTATION.LEFT &&
    variant.value === MESSAGE_VARIANTS.USER &&
    !!groupParticipantName.value
);

const { start: restartHighlight } = useTimeoutFn(
  () => {
    showBackgroundHighlight.value = false;
  },
  2000,
  { immediate: false }
);
const highlightMessage = ({ messageId, conversationId } = {}) => {
  if (
    props.isPreview ||
    Number(messageId) !== props.id ||
    (conversationId && conversationId !== props.conversationId)
  )
    return;
  showBackgroundHighlight.value = true;
  restartHighlight();
};
watch(
  () => route.query.messageId,
  messageId => highlightMessage({ messageId })
);
onMounted(() => {
  highlightMessage({ messageId: route.query.messageId });
  emitter.on(BUS_EVENTS.SCROLL_TO_MESSAGE, highlightMessage);
});
onBeforeUnmount(() =>
  emitter.off(BUS_EVENTS.SCROLL_TO_MESSAGE, highlightMessage)
);

provideMessageContext({
  ...toRefs(props),
  instagramPreview,
  showInstagramLink,
  forwardMediaMessage: attachment => emit('forward', attachment),
  canReactToMessage,
  showingOriginal,
  contactSide,
  isCaptainMessage,
  isPrivate: computed(() => props.private),
  variant,
  orientation,
  isBotOrAgentMessage,
  isMarcoxMessage,
  shouldGroupWithNext,
});
</script>

<!-- eslint-disable-next-line vue/no-root-v-if -->
<template>
  <div
    v-if="shouldRenderMessage"
    :id="isPreview ? undefined : `message${props.id}`"
    class="group/message relative flex w-full mb-2 message-bubble-container transition-all duration-200 ease-out motion-reduce:transition-none"
    :data-message-id="props.id"
    :class="[
      flexOrientationClass,
      {
        'group-with-next': shouldGroupWithNext,
        'cursor-pointer rounded-lg px-10 py-1 transition-colors hover:bg-n-alpha-2':
          isSelectionMode && isSelectableMessage,
        'bg-n-alpha-2 ring-1 ring-n-weak': isSelectionMode && isSelected,
      },
    ]"
    @pointerdown="startHold"
    @pointermove="moveHold"
    @pointerup="cancelHold"
    @pointercancel="cancelHold"
    @pointerleave="cancelHold"
    @click.capture="handleHoldClick"
    @click="handleSelectionModeClick"
  >
    <div
      v-if="isSelectableMessage && !isSelectionMode"
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-0.5 overflow-hidden rounded-full"
    >
      <span
        class="block h-full origin-left bg-n-brand transition-transform ease-linear motion-reduce:transition-none"
        :class="isHolding ? 'scale-x-100 duration-500' : 'scale-x-0 duration-0'"
      />
    </div>
    <Transition
      enter-active-class="transition-all duration-200 ease-out motion-reduce:transition-none"
      enter-from-class="opacity-0 scale-75"
      leave-active-class="transition-all duration-150 ease-in motion-reduce:transition-none"
      leave-to-class="opacity-0 scale-75"
    >
      <button
        v-if="isSelectionMode && isSelectableMessage"
        type="button"
        data-selection-ignore
        class="absolute left-2 top-1/2 z-10 grid size-8 -translate-y-1/2 place-content-center rounded-full text-n-slate-11 opacity-90 transition hover:bg-n-alpha-2 group-hover/message:opacity-100"
        :aria-pressed="isSelected"
        @click.stop="handleSelect"
      >
        <span
          class="grid size-5 place-content-center rounded border transition-all duration-200 ease-out motion-reduce:transition-none"
          :class="
            isSelected
              ? 'border-n-brand bg-n-brand text-white shadow-sm'
              : 'border-n-slate-8 bg-n-solid-1'
          "
        >
          <Transition
            enter-active-class="transition-all duration-200 ease-out motion-reduce:transition-none"
            enter-from-class="opacity-0 scale-50"
            leave-active-class="transition-all duration-150 ease-in motion-reduce:transition-none"
            leave-to-class="opacity-0 scale-50"
          >
            <fluent-icon v-if="isSelected" icon="checkmark" size="12" />
          </Transition>
        </span>
      </button>
    </Transition>
    <div v-if="variant === MESSAGE_VARIANTS.ACTIVITY">
      <ActivityBubble :content="content" />
    </div>
    <div
      v-else
      :class="[
        gridClass,
        {
          'gap-y-2': contentAttributes.externalError,
          'w-full': variant === MESSAGE_VARIANTS.EMAIL,
        },
      ]"
      class="gap-x-2"
      :style="{
        gridTemplateAreas: gridTemplate,
      }"
    >
      <div
        v-if="!shouldGroupWithNext && shouldShowAvatar"
        v-tooltip.left-end="avatarTooltip"
        class="[grid-area:avatar] flex items-end"
      >
        <Avatar v-bind="avatarInfo" :size="24" />
      </div>
      <div
        class="[grid-area:bubble] relative flex min-w-0 items-end gap-1"
        :class="{
          'ltr:ml-8 rtl:mr-8 justify-end': orientation === ORIENTATION.RIGHT,
          'ltr:mr-8 rtl:ml-8': orientation === ORIENTATION.LEFT,
          'flex-col items-start gap-2':
            shouldShowWhatsappReferral || isForwardedEmail,
        }"
        @contextmenu="openContextMenu($event)"
      >
        <WhatsappReferral
          v-if="shouldShowWhatsappReferral"
          :referral="contentAttributes.referral"
        />
        <div
          class="flex min-w-0 flex-col rounded-xl transition-shadow duration-500 motion-reduce:transition-none"
          :class="{
            'items-end': orientation === ORIENTATION.RIGHT,
            'items-start': orientation === ORIENTATION.LEFT,
            'ring-2 ring-n-brand/60 ring-offset-4 ring-offset-n-background shadow-lg shadow-n-brand/10':
              showBackgroundHighlight,
          }"
        >
          <div v-if="shouldShowGroupParticipant" class="mb-1 max-w-lg px-1">
            <WhatsmeowParticipantActions
              :inbox-id="props.inboxId"
              :name="groupParticipantName"
              :phone-number="groupParticipantPhone"
              :jid="groupParticipantJid"
              :lid-jid="groupParticipantLidJid"
              :group-jid="whatsmeowGroupJid"
              :avatar-url="avatarInfo.src"
            />
          </div>
          <ForwardedEmailBanner v-if="isForwardedEmail" />
          <Component :is="componentToRender" />
          <div
            v-if="displayedReactionEmojis"
            class="-mt-1 flex"
            :class="{
              'justify-end pr-2': orientation === ORIENTATION.RIGHT,
              'justify-start pl-2': orientation === ORIENTATION.LEFT,
            }"
          >
            <MessageReactionPopover
              :reactions="whatsmeowReactions"
              :current-user-reaction="currentUserReaction"
              :display-label="displayedReactionEmojis"
              :orientation="orientation"
              @remove="removeCurrentUserReaction"
            />
          </div>
        </div>
        <div
          v-if="canReactToMessage || (shouldShowContextMenu && isBubble)"
          class="absolute z-20 flex flex-col items-center gap-1"
          :class="actionRailClass"
        >
          <ContextMenu
            v-if="shouldShowContextMenu && isBubble"
            :context-menu-position="contextMenuPosition"
            :is-open="showContextMenu"
            :enabled-options="contextMenuEnabledOptions"
            :message="payloadForContextMenu"
            @open="openContextMenu"
            @close="closeContextMenu"
            @reply-to="handleReplyTo"
            @forward-email="openForwardEmail"
            @react="handleReactToMessage"
            @select="handleSelect"
            @toggle-instagram-preview="showInstagramLink = !showInstagramLink"
          />
          <MessageReactionButton
            v-if="canReactToMessage"
            :orientation="orientation"
            @react="handleReactToMessage"
          />
        </div>
      </div>
      <MessageError
        v-if="contentAttributes.externalError"
        class="[grid-area:meta]"
        :class="flexOrientationClass"
        :error="contentAttributes.externalError"
        @retry="emit('retry')"
      />
    </div>
    <div v-if="showForwardEmail" class="context-menu-wrap">
      <ForwardEmailPanel
        v-if="showForwardEmail"
        :x="forwardEmailPosition.x"
        :y="forwardEmailPosition.y"
        @close="showForwardEmail = false"
      />
    </div>
  </div>
</template>

<style lang="scss">
.group-with-next + .message-bubble-container {
  .left-bubble {
    @apply ltr:rounded-tl-sm rtl:rounded-tr-sm;
  }

  .right-bubble {
    @apply ltr:rounded-tr-sm rtl:rounded-tl-sm;
  }
}
</style>

<script setup>
import { computed, nextTick, onUnmounted } from 'vue';
import { useToggle } from '@vueuse/core';
import { useStore } from 'vuex';
import { useAlert } from 'dashboard/composables';
import { useI18n } from 'vue-i18n';
import { emitter } from 'shared/helpers/mitt';
import ButtonV4 from 'dashboard/components-next/button/Button.vue';
import DropdownMenu from 'dashboard/components-next/dropdown-menu/DropdownMenu.vue';
import { useUISettings } from 'dashboard/composables/useUISettings';
import { whatsmeowGroupJid } from 'dashboard/helper/whatsmeowGroup';
import { BUS_EVENTS } from 'shared/constants/busEvents';

import {
  CMD_MUTE_CONVERSATION,
  CMD_SEND_TRANSCRIPT,
  CMD_UNMUTE_CONVERSATION,
} from 'dashboard/helper/commandbar/events';
import ResolveAction from '../../buttons/ResolveAction.vue';
import EmailTranscriptModal from './EmailTranscriptModal.vue';

// No props needed as we're getting currentChat from the store directly
const store = useStore();
const { t } = useI18n();
const { updateUISettings } = useUISettings();

const [showEmailActionsModal, toggleEmailModal] = useToggle(false);
const [showActionsDropdown, toggleDropdown] = useToggle(false);

const currentChat = computed(() => store.getters.getSelectedChat);
const autoTranslate = computed(() => store.getters.getAutoTranslate);

const actionMenuItems = computed(() => {
  const items = [];
  if (whatsmeowGroupJid(currentChat.value)) {
    [
      'group_info',
      'add',
      'settings',
      'search',
      'select_messages',
      'starred_messages',
      'deleted_messages',
      'invite',
      'leave',
    ].forEach(action => {
      items.push({
        icon: 'i-lucide-users',
        label: t(`WHATSMEOW_UI.${action.toUpperCase()}`),
        action: `group:${action}`,
        value: `group:${action}`,
      });
    });
  }

  if (!currentChat.value.muted) {
    items.push({
      icon: 'i-lucide-volume-off',
      label: t('CONTACT_PANEL.MUTE_CONTACT'),
      action: 'mute',
      value: 'mute',
    });
  } else {
    items.push({
      icon: 'i-lucide-volume-1',
      label: t('CONTACT_PANEL.UNMUTE_CONTACT'),
      action: 'unmute',
      value: 'unmute',
    });
  }

  items.push({
    icon: 'i-lucide-share',
    label: t('CONTACT_PANEL.SEND_TRANSCRIPT'),
    action: 'send_transcript',
    value: 'send_transcript',
  });

  const { enabled, disabledInConversation, language } = autoTranslate.value;
  if (enabled) {
    items.push({
      icon: 'i-lucide-languages',
      label: disabledInConversation
        ? t('CONVERSATION.HEADER.AUTO_TRANSLATE.TURN_ON')
        : t('CONVERSATION.HEADER.AUTO_TRANSLATE.TURN_OFF'),
      hint: disabledInConversation ? '' : language,
      action: 'auto_translate',
      value: 'auto_translate',
    });
  }

  return items;
});

const toggleAutoTranslate = async () => {
  const disabled = !autoTranslate.value.disabledInConversation;
  try {
    await store.dispatch('setConversationAutoTranslate', {
      conversationId: currentChat.value.id,
      disabled,
    });
    useAlert(
      disabled
        ? t('CONVERSATION.HEADER.AUTO_TRANSLATE.TURNED_OFF')
        : t('CONVERSATION.HEADER.AUTO_TRANSLATE.TURNED_ON')
    );
  } catch {
    useAlert(t('CONVERSATION.HEADER.AUTO_TRANSLATE.UPDATE_FAILED'));
  }
};

const handleActionClick = async ({ action }) => {
  toggleDropdown(false);
  if (action.startsWith('group:')) {
    const operation = action.slice(6);
    if (operation === 'starred_messages') {
      emitter.emit(BUS_EVENTS.WHATSMEOW_STARRED_MESSAGES, {
        conversationId: currentChat.value.id,
      });
      return;
    }
    if (operation === 'deleted_messages') {
      emitter.emit(BUS_EVENTS.WHATSMEOW_DELETED_MESSAGES, {
        conversationId: currentChat.value.id,
      });
      return;
    }
    if (operation === 'select_messages') {
      emitter.emit(BUS_EVENTS.WHATSMEOW_SELECT_MESSAGES, {
        conversationId: currentChat.value.id,
      });
      return;
    }
    await updateUISettings({ is_contact_sidebar_open: true });
    await nextTick();
    if (operation !== 'group_info')
      emitter.emit(BUS_EVENTS.WHATSMEOW_GROUP_ACTION, {
        conversationId: currentChat.value.id,
        operation,
      });
    return;
  }

  if (action === 'mute') {
    store.dispatch('muteConversation', currentChat.value.id);
    useAlert(t('CONTACT_PANEL.MUTED_SUCCESS'));
  } else if (action === 'unmute') {
    store.dispatch('unmuteConversation', currentChat.value.id);
    useAlert(t('CONTACT_PANEL.UNMUTED_SUCCESS'));
  } else if (action === 'send_transcript') {
    toggleEmailModal();
  } else if (action === 'auto_translate') {
    toggleAutoTranslate();
  }
};

// These functions are needed for the event listeners
const mute = () => {
  store.dispatch('muteConversation', currentChat.value.id);
  useAlert(t('CONTACT_PANEL.MUTED_SUCCESS'));
};

const unmute = () => {
  store.dispatch('unmuteConversation', currentChat.value.id);
  useAlert(t('CONTACT_PANEL.UNMUTED_SUCCESS'));
};

emitter.on(CMD_MUTE_CONVERSATION, mute);
emitter.on(CMD_UNMUTE_CONVERSATION, unmute);

const openEmailModal = () => toggleEmailModal(true);
emitter.on(CMD_SEND_TRANSCRIPT, openEmailModal);

onUnmounted(() => {
  emitter.off(CMD_MUTE_CONVERSATION, mute);
  emitter.off(CMD_UNMUTE_CONVERSATION, unmute);
  emitter.off(CMD_SEND_TRANSCRIPT, openEmailModal);
});
</script>

<template>
  <div class="relative flex items-center gap-2 actions--container">
    <ResolveAction
      :conversation-id="currentChat.id"
      :status="currentChat.status"
    />
    <div
      v-on-clickaway="() => toggleDropdown(false)"
      class="relative flex items-center group"
    >
      <ButtonV4
        v-tooltip="$t('CONVERSATION.HEADER.MORE_ACTIONS')"
        size="sm"
        variant="ghost"
        color="slate"
        icon="i-lucide-more-vertical"
        class="rounded-md group-hover:bg-n-alpha-2"
        @click="toggleDropdown()"
      />
      <DropdownMenu
        v-if="showActionsDropdown"
        :menu-items="actionMenuItems"
        class="mt-1 ltr:right-0 rtl:left-0 top-full"
        @action="handleActionClick"
      >
        <template #trailing-icon="{ item }">
          <span
            v-if="item.hint"
            class="flex-shrink-0 ms-auto ps-4 text-sm text-n-slate-11"
          >
            {{ item.hint }}
          </span>
        </template>
      </DropdownMenu>
    </div>
    <EmailTranscriptModal
      v-if="showEmailActionsModal"
      :show="showEmailActionsModal"
      :current-chat="currentChat"
      @cancel="toggleEmailModal"
    />
  </div>
</template>

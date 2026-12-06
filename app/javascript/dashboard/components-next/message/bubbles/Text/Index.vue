<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { usePreferredReducedMotion } from '@vueuse/core';
import { useMapGetter } from 'dashboard/composables/store';
import BaseBubble from 'next/message/bubbles/Base.vue';
import AttachmentChips from 'next/message/chips/AttachmentChips.vue';
import TranslationToggle from 'dashboard/components-next/message/TranslationToggle.vue';
import Icon from 'next/icon/Icon.vue';
import { MESSAGE_STATUS } from 'shared/constants/messages';
import { useTranslations } from 'dashboard/composables/useTranslations';
import { MESSAGE_TYPES } from '../../constants';
import { useMessageContext } from '../../provider.js';
import FormattedContent from './FormattedContent.vue';

defineProps({
  bubbleName: { type: String, default: 'text' },
});

const { t } = useI18n();
const TEXT_SHIMMER_CLASS =
  'bg-clip-text bg-gradient-to-r from-n-iris-9 from-25% via-n-iris-12 to-n-iris-9 to-75% dark:from-n-slate-12 dark:from-35% dark:via-n-iris-10 dark:to-n-slate-12 dark:to-65% bg-[length:300%_100%] animate-text-shimmer motion-reduce:animate-none [&_*]:!text-transparent [&_*]:!bg-transparent';
const HEIGHT_MORPH = {
  duration: 300,
  easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
};

const {
  id,
  content,
  attachments,
  contentAttributes,
  messageType,
  contactSide,
  status,
  showingOriginal,
  isCaptainMessage,
} = useMessageContext();

const showFullEditedContent = ref(false);

const EDITED_CONTENT_COLLAPSE_LENGTH = 280;
const EDITED_CONTENT_COLLAPSE_LINES = 5;

const getContentAttribute = (...keys) =>
  keys.find(key => contentAttributes.value?.[key] !== undefined);

const contentAttributeValue = (...keys) => {
  const key = getContentAttribute(...keys);
  return key ? contentAttributes.value[key] : null;
};

const textValue = value => (value ? value.toString() : '');

const originalEditedContent = computed(() =>
  textValue(
    contentAttributeValue(
      'whatsmeowOriginalContent',
      'whatsmeow_original_content'
    )
  )
);

const editedContent = computed(
  () =>
    textValue(
      contentAttributeValue(
        'whatsmeowEditedContent',
        'whatsmeow_edited_content'
      )
    ) || textValue(content.value)
);

const isWhatsmeowEdited = computed(
  () =>
    !!contentAttributeValue('whatsmeowEdited', 'whatsmeow_edited') &&
    !!editedContent.value
);

const editedTexts = computed(() =>
  [originalEditedContent.value, editedContent.value].filter(Boolean)
);

const shouldCollapseEditedContent = computed(() =>
  editedTexts.value.some(
    text =>
      text.length > EDITED_CONTENT_COLLAPSE_LENGTH ||
      text.split('\n').length > EDITED_CONTENT_COLLAPSE_LINES
  )
);

const editedTextClass = computed(() => ({
  'line-clamp-4':
    shouldCollapseEditedContent.value && !showFullEditedContent.value,
}));
const { hasTranslations, translationContent } = useTranslations(
  contentAttributes,
  contactSide
);
const reducedMotion = usePreferredReducedMotion();

const translationState = useMapGetter('getMessageTranslationState');
const isTranslating = computed(() => translationState.value(id.value).pending);

const contentWrapper = ref(null);
let heightBeforeChange = 0;

const renderContent = computed(() => {
  if (showingOriginal.value) {
    return content.value;
  }

  if (hasTranslations.value) {
    return translationContent.value;
  }

  return content.value;
});

const isTemplate = computed(() => messageType.value === MESSAGE_TYPES.TEMPLATE);

const contactInfoRequestState = computed(() => {
  if (status.value === MESSAGE_STATUS.FAILED) return null;

  return contentAttributes.value?.whatsappContactInfo?.state;
});

const isEmpty = computed(() => !content.value && !attachments.value?.length);

const handleSeeOriginal = () => {
  showingOriginal.value = !showingOriginal.value;
};

const measureHeight = () => {
  heightBeforeChange = contentWrapper.value.offsetHeight;
};

const morphHeight = () => {
  if (reducedMotion.value === 'reduce') return;

  const wrapper = contentWrapper.value;
  wrapper.animate(
    { height: [`${heightBeforeChange}px`, `${wrapper.offsetHeight}px`] },
    HEIGHT_MORPH
  );
};

const toggleEditedContent = () => {
  showFullEditedContent.value = !showFullEditedContent.value;
};
</script>

<template>
  <BaseBubble
    :class="$slots.media ? 'p-1.5' : 'px-4 py-3'"
    :data-bubble-name="bubbleName"
  >
    <slot name="media" />
    <div
      v-if="!$slots.media || renderContent || isWhatsmeowEdited"
      class="gap-3 flex flex-col"
      :class="{ 'px-2 pt-2 [overflow-wrap:anywhere]': $slots.media }"
    >
      <span v-if="isEmpty" class="text-n-slate-11">
        {{ $t('CONVERSATION.NO_CONTENT') }}
      </span>
      <template v-if="isWhatsmeowEdited">
        <div v-if="originalEditedContent" class="space-y-1.5">
          <div
            class="inline-flex items-center gap-1 text-[11px] font-medium leading-4 text-n-slate-11"
          >
            <Icon icon="i-lucide-history" class="size-3 shrink-0" />
            <span>{{ t('CONVERSATION.MESSAGE_ORIGINAL') }}</span>
          </div>
          <div
            class="rounded-lg border border-n-weak bg-n-alpha-black1 px-3 py-2 opacity-80"
            :class="editedTextClass"
          >
            <FormattedContent :content="originalEditedContent" />
          </div>
        </div>
        <div class="space-y-1.5">
          <div
            class="inline-flex items-center gap-1 text-[11px] font-medium leading-4 text-n-slate-11"
          >
            <Icon icon="i-lucide-pencil" class="size-3 shrink-0" />
            <span>{{ t('CONVERSATION.MESSAGE_EDITED') }}</span>
          </div>
          <div :class="editedTextClass">
            <FormattedContent :content="editedContent" />
          </div>
        </div>
        <button
          v-if="shouldCollapseEditedContent"
          type="button"
          class="inline-flex w-fit items-center gap-1 text-xs font-medium text-n-blue-11 hover:text-n-blue-12"
          @click="toggleEditedContent"
        >
          <Icon
            :icon="
              showFullEditedContent
                ? 'i-lucide-chevron-up'
                : 'i-lucide-chevron-down'
            "
            class="size-3"
          />
          <span>
            {{
              showFullEditedContent
                ? t('CONVERSATION.SHOW_LESS')
                : t('CONVERSATION.SHOW_MORE')
            }}
          </span>
        </button>
      </template>
      <div
        v-else-if="renderContent"
        ref="contentWrapper"
        class="overflow-hidden"
        :aria-busy="isTranslating"
      >
        <Transition
          mode="out-in"
          enter-from-class="opacity-0 blur-[0.125rem]"
          enter-active-class="transition duration-300 ease-out motion-reduce:transition-none"
          leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
          leave-to-class="opacity-0 blur-[0.125rem]"
          @before-leave="measureHeight"
          @enter="morphHeight"
        >
          <div :key="renderContent">
            <div :class="{ [TEXT_SHIMMER_CLASS]: isTranslating }">
              <FormattedContent :content="renderContent" />
            </div>
            <TranslationToggle
              v-if="!isCaptainMessage"
              class="mt-0.5"
              :showing-original="showingOriginal"
              @toggle="handleSeeOriginal"
            />
          </div>
        </Transition>
      </div>
      <span
        v-if="contactInfoRequestState === 'pending'"
        class="text-xs font-medium text-n-slate-11"
      >
        {{ $t('CONVERSATION.REQUEST_CONTACT_INFO.STATES.PENDING') }}
      </span>
      <span
        v-else-if="contactInfoRequestState === 'shared'"
        class="text-xs font-medium text-n-slate-11"
      >
        {{ $t('CONVERSATION.REQUEST_CONTACT_INFO.STATES.SHARED') }}
      </span>
      <span
        v-else-if="contactInfoRequestState === 'identity_conflict'"
        class="text-xs font-medium text-n-slate-11"
      >
        {{ $t('CONVERSATION.REQUEST_CONTACT_INFO.STATES.IDENTITY_CONFLICT') }}
      </span>
      <AttachmentChips
        v-if="!$slots.media"
        :attachments="attachments"
        class="gap-2"
      />
      <template v-if="isTemplate">
        <div
          v-if="contentAttributes.submittedEmail"
          class="px-2 py-1 rounded-lg bg-n-alpha-3"
        >
          {{ contentAttributes.submittedEmail }}
        </div>
      </template>
    </div>
  </BaseBubble>
</template>

<style>
p:last-child {
  margin-bottom: 0;
}
</style>

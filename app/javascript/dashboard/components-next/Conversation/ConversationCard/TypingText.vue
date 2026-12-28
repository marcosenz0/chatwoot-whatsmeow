<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { getTypingUsersText } from 'dashboard/helper/commons';

const props = defineProps({
  users: { type: Array, required: true },
});

const { t } = useI18n();
const dots = '...';
const label = computed(() => {
  const [key, params] = getTypingUsersText(props.users);
  // eslint-disable-next-line @intlify/vue-i18n/no-dynamic-keys
  return t(key, params);
});
</script>

<template>
  <span class="flex min-w-0">
    <span class="truncate">{{ label }}</span>
    <span
      v-if="users[0].typing_media !== 'audio'"
      aria-hidden="true"
      class="shrink-0 motion-safe:animate-typing-dots"
    >
      {{ dots }}
    </span>
  </span>
</template>

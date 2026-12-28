import { computed } from 'vue';
import { createSharedComposable, useNow } from '@vueuse/core';
import { startOfDay } from 'date-fns';
import { useLocale } from 'shared/composables/useLocale';

// Share the midnight rollover and locale formatters across visible rows.
export const useConversationClock = createSharedComposable(() => {
  const now = useNow({ interval: 60000 });
  const today = computed(() => startOfDay(now.value).getTime());
  const { resolvedLocale } = useLocale();
  const formatter = options =>
    computed(() => new Intl.DateTimeFormat(resolvedLocale.value, options));
  return {
    today,
    timeFormat: formatter({
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }),
    dateFormat: formatter({
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }),
  };
});

<script setup>
import { isSameDay } from 'date-fns';
import { computed } from 'vue';
import { useExactTimestamp } from 'shared/composables/useExactTimestamp';
import { useConversationClock } from './useConversationClock';

const props = defineProps({
  timestamp: { type: Number, required: true },
});

const { today, dateFormat, timeFormat } = useConversationClock();
const exactTimestamp = useExactTimestamp();
const label = computed(() => {
  const date = new Date(props.timestamp * 1000);
  const formatter = isSameDay(date, today.value) ? timeFormat : dateFormat;
  return formatter.value.format(date);
});
</script>

<template>
  <time
    v-tooltip.top="{
      content: exactTimestamp(timestamp),
      delay: { show: 800, hide: 0 },
    }"
    class="whitespace-nowrap tabular-nums text-n-slate-10 hover:text-n-slate-11"
  >
    {{ label }}
  </time>
</template>

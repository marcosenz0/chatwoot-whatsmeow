<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import InboxesAPI from 'dashboard/api/inboxes';
import Button from 'next/button/Button.vue';
import ToggleSwitch from 'next/switch/Switch.vue';

const props = defineProps({ inbox: { type: Object, required: true } });
const store = useStore();
const { t, locale } = useI18n();
const historyKey = 'INBOX_MGMT.SETTINGS_POPUP.WHATSMEOW.HISTORY';
const state = ref({});
const automatic = ref(true);
const days = ref(90);
const from = ref('');
const action = ref('');
const statusUnavailable = ref(false);
let interval;
let revision = 0;
let fetching = false;

const localDate = date => date.toLocaleDateString('en-CA');
const today = localDate(new Date());
const earliestDate = new Date();
earliestDate.setFullYear(earliestDate.getFullYear() - 10);
const earliest = localDate(earliestDate);
const busy = computed(() => Boolean(action.value));
const savedAutomatic = computed(() => props.inbox.history_sync_auto !== false);
const savedDays = computed(() => props.inbox.history_sync_days ?? 90);
const phase = computed(() => {
  const current = state.value.phase;
  if (!savedAutomatic.value && !state.value.manual && current !== 'paused') {
    return 'disabled';
  }
  return current || 'new';
});
const active = computed(() => ['syncing', 'waiting'].includes(phase.value));
const preferencesChanged = computed(
  () =>
    automatic.value !== savedAutomatic.value || days.value !== savedDays.value
);
const validDays = computed(
  () => Number.isInteger(days.value) && days.value >= 1 && days.value <= 3650
);
const validFrom = computed(
  () => from.value && from.value <= today && from.value >= earliest
);
const pending = computed(() =>
  Math.max((state.value.pending || 0) - (state.value.failed || 0), 0)
);
const phaseIcon = computed(
  () =>
    ({
      new: 'i-lucide-history',
      idle: 'i-lucide-circle-check',
      syncing: 'i-lucide-loader-circle',
      waiting: 'i-lucide-clock',
      partial: 'i-lucide-circle-alert',
      paused: 'i-lucide-pause',
      disabled: 'i-lucide-pause',
      error: 'i-lucide-circle-alert',
    })[phase.value]
);
const counts = computed(() => {
  const number = new Intl.NumberFormat(locale.value.replace('_', '-'));
  return {
    imported: number.format(state.value.imported || 0),
    pending: number.format(pending.value),
  };
});

const updateState = data => {
  state.value = data;
  store.commit('inboxes/UPDATE_WHATSMEOW_HISTORY', {
    id: props.inbox.id,
    history_sync_state: data,
  });
};

const refresh = async () => {
  if (fetching || busy.value || document.hidden) return;
  const current = revision;
  fetching = true;
  try {
    const { data } = await InboxesAPI.getWhatsmeowHistoryState(props.inbox.id);
    if (current !== revision) return;
    updateState(data);
    statusUnavailable.value = false;
  } catch {
    if (current === revision) statusUnavailable.value = true;
  } finally {
    fetching = false;
  }
};

const save = () =>
  store.dispatch('inboxes/updateInbox', {
    id: props.inbox.id,
    formData: false,
    channel: {
      history_sync_days: automatic.value ? days.value : savedDays.value,
      history_sync_auto: automatic.value,
    },
  });

const run = async operation => {
  if (busy.value) return;
  revision += 1;
  const current = revision;
  action.value = operation;

  try {
    if (operation === 'save') {
      await save();
      if (current === revision && !automatic.value)
        days.value = savedDays.value;
    } else {
      const pause = operation === 'pause';
      const { data } = await InboxesAPI.syncWhatsmeowHistory(props.inbox.id, {
        pause,
        ...(pause
          ? {}
          : { from: new Date(`${from.value}T00:00:00`).getTime() / 1000 }),
      });
      if (current !== revision) return;
      updateState({ ...state.value, ...data, manual: !pause });
    }
    if (current === revision)
      useAlert(t(`${historyKey}.${operation.toUpperCase()}_OK`));
  } catch (error) {
    if (current === revision) {
      useAlert(error.response?.data?.message || t(`${historyKey}.ERROR`));
    }
  } finally {
    if (current === revision) {
      action.value = '';
      refresh();
    }
  }
};

watch(
  () => props.inbox.id,
  () => {
    revision += 1;
    action.value = '';
    days.value = savedDays.value;
    automatic.value = savedAutomatic.value;
    statusUnavailable.value = false;
    state.value = props.inbox.history_sync_state || {};
    const date = new Date();
    date.setDate(date.getDate() - days.value);
    from.value = localDate(date);
    refresh();
  },
  { immediate: true }
);

onMounted(() => {
  interval = setInterval(refresh, 5000);
  document.addEventListener('visibilitychange', refresh);
});
onBeforeUnmount(() => {
  revision += 1;
  clearInterval(interval);
  document.removeEventListener('visibilitychange', refresh);
});
</script>

<template>
  <section class="space-y-4 rounded-xl border border-n-weak p-4">
    <header class="flex items-center gap-3">
      <span
        class="grid size-9 shrink-0 place-items-center rounded-lg bg-n-blue-3 text-n-blue-11"
      >
        <span class="i-lucide-history size-5" aria-hidden="true" />
      </span>
      <h3 class="text-heading-3 text-n-slate-12">
        {{ t(`${historyKey}.TITLE`) }}
      </h3>
    </header>

    <div class="space-y-3 rounded-lg bg-n-slate-2 p-3">
      <div class="flex items-center justify-between gap-3">
        <span class="text-sm font-medium text-n-slate-12">
          {{ t(`${historyKey}.AUTO`) }}
        </span>
        <ToggleSwitch
          v-model="automatic"
          :aria-label="t(`${historyKey}.AUTO`)"
          :disabled="busy"
        />
      </div>
      <div class="flex flex-wrap items-end justify-between gap-3">
        <label v-if="automatic" class="text-sm text-n-slate-12">
          {{ t(`${historyKey}.DAYS`) }}
          <input
            v-model.number="days"
            type="number"
            min="1"
            max="3650"
            step="1"
            :disabled="busy"
            class="mt-1 block w-28"
          />
        </label>
        <Button
          v-if="preferencesChanged"
          :label="t(`${historyKey}.SAVE`)"
          outline
          :is-loading="action === 'save'"
          :disabled="busy || (automatic && !validDays)"
          @click="run('save')"
        />
      </div>
    </div>

    <div
      class="space-y-1.5 rounded-lg border border-n-weak p-3 text-sm text-n-slate-11"
    >
      <div role="status" aria-live="polite" class="space-y-1">
        <div class="flex items-center gap-2 font-medium text-n-slate-12">
          <span
            class="size-4 shrink-0"
            :class="[phaseIcon, { 'animate-spin': phase === 'syncing' }]"
            aria-hidden="true"
          />
          {{ t(`${historyKey}.PHASE.${phase.toUpperCase()}`) }}
        </div>
        <p v-if="state.imported || pending">
          {{ t(`${historyKey}.PROCESSED`, { count: counts.imported }) }}
          <template v-if="pending">
            · {{ t(`${historyKey}.PENDING`, { count: counts.pending }) }}
          </template>
        </p>
      </div>
      <p v-if="statusUnavailable">
        {{ t(`${historyKey}.STATUS_UNAVAILABLE`) }}
      </p>
      <p v-if="state.unavailable && phase === 'partial'">
        {{ t(`${historyKey}.UNAVAILABLE`, { count: state.unavailable }) }}
      </p>
      <p v-if="state.failed && phase === 'error'">
        {{ t(`${historyKey}.FAILED`, { count: state.failed }) }}
      </p>
    </div>

    <div class="flex flex-wrap items-end justify-between gap-3">
      <label class="text-sm text-n-slate-12">
        {{ t(`${historyKey}.FROM`) }}
        <input
          v-model="from"
          type="date"
          :min="earliest"
          :max="today"
          :disabled="busy || active"
          class="mt-1 block w-full"
        />
      </label>
      <Button
        v-if="active"
        :label="t(`${historyKey}.PAUSE`)"
        icon="i-lucide-pause"
        outline
        :is-loading="action === 'pause'"
        :disabled="busy"
        @click="run('pause')"
      />
      <Button
        v-else
        :label="t(`${historyKey}.START`)"
        icon="i-lucide-refresh-cw"
        :is-loading="action === 'start'"
        :disabled="busy || !validFrom"
        @click="run('start')"
      />
    </div>
  </section>
</template>

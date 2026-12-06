import { flushPromises, shallowMount } from '@vue/test-utils';
import { REPLY_EDITOR_MODES } from 'dashboard/components/widgets/WootWriter/constants';
import { nextTick, reactive } from 'vue';
import { createStore } from 'vuex';
import { emitter } from 'shared/helpers/mitt';
import { BUS_EVENTS } from 'shared/constants/busEvents';
import { appendSignature } from 'dashboard/helper/editorHelper';
import WhatsappTemplates from '../WhatsappTemplates/Modal.vue';
import ReplyBox from '../ReplyBox.vue';

const CHANNELS = [
  { name: 'WhatsApp Cloud', inbox: { channel_type: 'Channel::Whatsapp' } },
  {
    name: 'Twilio WhatsApp',
    inbox: { channel_type: 'Channel::TwilioSms', medium: 'whatsapp' },
  },
  { name: 'API', inbox: { channel_type: 'Channel::Api' } },
  { name: 'Instagram', inbox: { channel_type: 'Channel::Instagram' } },
  { name: 'TikTok', inbox: { channel_type: 'Channel::Tiktok' } },
  { name: 'Facebook', inbox: { channel_type: 'Channel::FacebookPage' } },
  { name: 'Line', inbox: { channel_type: 'Channel::Line' } },
  { name: 'Telegram', inbox: { channel_type: 'Channel::Telegram' } },
  { name: 'Email', inbox: { channel_type: 'Channel::Email' } },
  { name: 'Web widget', inbox: { channel_type: 'Channel::WebWidget' } },
];

const exemptFromMessagingWindow = name =>
  ['WhatsApp Cloud', 'Twilio WhatsApp', 'API'].includes(name);

const REPLIABLE = {
  id: 1,
  inbox_id: 1,
  can_reply: true,
  status: 'open',
  meta: { sender: { id: 2 } },
  messages: [],
};

const buildStore = ({
  inbox,
  chat,
  templates,
  drafts = {},
  inboxes,
  isMetaMessageSendingDisabled = false,
  globalConfig = {},
  uiSettings = {},
  signature = '',
  lastEmail = null,
}) =>
  createStore({
    state: {
      chat: { ...REPLIABLE, ...chat },
      replyEditorMode: REPLY_EDITOR_MODES.REPLY,
      drafts: { ...drafts },
    },
    mutations: {
      selectChat: (s, c) => {
        s.chat = c;
      },
      setReplyEditorMode: (s, mode) => {
        s.replyEditorMode = mode;
      },
      setDraft: (s, { key, message }) => {
        s.drafts = { ...s.drafts, [key]: message };
      },
    },
    actions: {
      'draftMessages/setReplyEditorMode': ({ commit }, { mode }) =>
        commit('setReplyEditorMode', mode),
      'draftMessages/set': ({ commit }, payload) => commit('setDraft', payload),
    },
    getters: {
      getSelectedChat: s => s.chat,
      getCurrentUser: () => ({ id: 7, name: 'Agent', accounts: [] }),
      getCurrentAccountId: () => 1,
      'globalConfig/get': () => globalConfig,
      getMessageSignature: () => signature,
      getUISettings: () => uiSettings,
      getLastEmailInSelectedChat: () => lastEmail,
      'globalConfig/isMetaMessageSendingDisabled': () =>
        isMetaMessageSendingDisabled,
      'inboxes/getInbox': () => inboxId => ({
        id: inboxId,
        ...(inboxes?.[inboxId] || inbox),
      }),
      'inboxes/getWhatsAppTemplates': () => () => templates,
      'contacts/getContact': () => () => ({}),
      'draftMessages/get': s => key => s.drafts[key] || '',
      'draftMessages/getReplyEditorMode': s => s.replyEditorMode,
      'accounts/isFeatureEnabledonAccount': () => () => false,
      'accounts/getAccount': () => () => ({}),
      'portals/allPortals': () => [],
      'integrations/getUIFlags': () => ({ isFetching: false }),
    },
  });

const mountWith = ({
  inbox,
  chat,
  templates = [{ name: 'greeting' }],
  drafts,
  inboxes,
  isMetaMessageSendingDisabled,
  globalConfig,
  uiSettings,
  signature,
  lastEmail,
}) => {
  const store = buildStore({
    inbox,
    chat,
    templates,
    drafts,
    inboxes,
    isMetaMessageSendingDisabled,
    globalConfig,
    uiSettings,
    signature,
    lastEmail,
  });
  const wrapper = shallowMount(ReplyBox, {
    global: {
      plugins: [store],
      mocks: { $t: key => key, $route: { params: {} } },
      // The bottom panel sits inside a <Transition>, which shallowMount stubs
      // without rendering its children.
      stubs: {
        transition: false,
        AudioRecorder: {
          name: 'AudioRecorder',
          template: '<div />',
          methods: { stopRecording() {}, discardRecording() {} },
        },
      },
    },
  });
  return { wrapper, store };
};

const topPanel = wrapper =>
  wrapper.findComponent({ name: 'ReplyTopPanel' }).props();
const bottomPanel = wrapper =>
  wrapper.findComponent({ name: 'ReplyBottomPanel' }).props();
const editor = wrapper =>
  wrapper.findComponent({ name: 'WootMessageEditor' }).props();

describe('ReplyBox', () => {
  describe('Microphone recordings', () => {
    let wrapper;
    let send;
    let recorder;
    let globalConfig;

    const startRecording = async () => {
      bottomPanel(wrapper).toggleAudioRecorder();
      await nextTick();
      recorder = wrapper.findComponent({ name: 'AudioRecorder' });
      expect(bottomPanel(wrapper).isSendDisabled).toBe(true);
      recorder.vm.$emit('recordStarted');
      await nextTick();
      expect(topPanel(wrapper).showDiscardRecording).toBe(true);
      expect(bottomPanel(wrapper).isSendDisabled).toBe(false);
    };

    const audioFile = name => {
      const file = new File([name], name, { type: 'audio/mp3' });
      return { file, name, type: file.type, size: file.size };
    };

    beforeEach(() => {
      globalConfig = reactive({ directUploadsEnabled: false });
      ({ wrapper } = mountWith({
        inbox: { channel_type: 'Channel::Whatsmeow' },
        globalConfig,
      }));
      send = vi.spyOn(wrapper.vm, 'sendMessage').mockResolvedValue();
    });

    afterEach(() => wrapper.unmount());

    it('sends just the final recording after multiple discards', async () => {
      await startRecording();
      bottomPanel(wrapper).toggleAudioRecorderPlayPause();
      await wrapper.vm.onFinishRecorder(audioFile('discard-first.mp3'));
      expect(wrapper.vm.attachedFiles).toHaveLength(1);
      bottomPanel(wrapper).toggleAudioRecorder();

      await startRecording();
      bottomPanel(wrapper).toggleAudioRecorderPlayPause();
      wrapper
        .findComponent({ name: 'ReplyTopPanel' })
        .vm.$emit('discardRecording');
      await wrapper.vm.onFinishRecorder(audioFile('discard-second.mp3'));

      await startRecording();
      const finalFile = audioFile('send-this.mp3');
      const stop = vi.spyOn(recorder.vm, 'stopRecording');
      await bottomPanel(wrapper).onSend();
      await bottomPanel(wrapper).onSend();
      expect(stop).toHaveBeenCalledOnce();
      expect(send).not.toHaveBeenCalled();

      await wrapper.vm.onFinishRecorder(finalFile);

      expect(send).toHaveBeenCalledOnce();
      expect(send.mock.calls[0][0]).toMatchObject({
        files: [finalFile.file],
        contentAttributes: { whatsmeow_recorded_audio: true },
      });
      expect(topPanel(wrapper).showDiscardRecording).toBe(false);
      expect(wrapper.vm.attachedFiles).toEqual([]);
    });

    it('ignores a discarded direct upload that finishes during the next recording', async () => {
      globalConfig.directUploadsEnabled = true;
      let completeUpload;
      vi.spyOn(wrapper.vm, 'onFileUpload').mockImplementationOnce(
        (file, attach) =>
          new Promise(resolve => {
            completeUpload = () => {
              attach({ file, blob: { signed_id: 'discarded-upload' } });
              resolve(true);
            };
          })
      );

      await startRecording();
      await bottomPanel(wrapper).onSend();
      const finishing = wrapper.vm.onFinishRecorder(audioFile('discard.mp3'));
      wrapper
        .findComponent({ name: 'ReplyTopPanel' })
        .vm.$emit('discardRecording');
      await startRecording();
      completeUpload();
      await finishing;

      expect(wrapper.vm.attachedFiles).toEqual([]);
      expect(wrapper.vm.recordingAudioState).toBe('recording');
      expect(send).not.toHaveBeenCalled();
    });

    it('preserves manually attached audio when the recorded preview is discarded', async () => {
      const manual = {
        resource: audioFile('manual.mp3'),
        sendAsRecordedAudio: true,
      };
      await wrapper.setData({ attachedFiles: [manual] });
      await startRecording();
      bottomPanel(wrapper).toggleAudioRecorderPlayPause();
      await wrapper.vm.onFinishRecorder(audioFile('discard.mp3'));
      wrapper
        .findComponent({ name: 'ReplyTopPanel' })
        .vm.$emit('discardRecording');

      expect(wrapper.vm.attachedFiles).toEqual([manual]);
      expect(send).not.toHaveBeenCalled();
    });

    it('keeps send disabled until the stopped recording finishes uploading', async () => {
      globalConfig.directUploadsEnabled = true;
      let completeUpload;
      vi.spyOn(wrapper.vm, 'onFileUpload').mockImplementationOnce(
        (file, attach) =>
          new Promise(resolve => {
            completeUpload = () => {
              attach({ file, blob: { signed_id: 'recorded-upload' } });
              resolve(true);
            };
          })
      );
      await startRecording();
      bottomPanel(wrapper).toggleAudioRecorderPlayPause();
      const file = audioFile('preview.mp3');
      const finishing = wrapper.vm.onFinishRecorder(file);
      await nextTick();
      expect(bottomPanel(wrapper).isSendDisabled).toBe(true);
      completeUpload();
      await finishing;
      expect(bottomPanel(wrapper).isSendDisabled).toBe(false);
      expect(send).not.toHaveBeenCalled();

      await bottomPanel(wrapper).onSend();
      expect(send).toHaveBeenCalledOnce();
      expect(send.mock.calls[0][0].files).toEqual(['recorded-upload']);
    });
  });

  describe('Telegram personal audio send button', () => {
    it.each([true, false])(
      'sends selected audio with recorded mode %s through the send button',
      async recorded => {
        const { wrapper } = mountWith({
          inbox: { channel_type: 'Channel::TelegramPersonal' },
        });
        const file = new File(['audio fixture'], 'test.ogg', {
          type: 'audio/ogg',
        });
        const send = vi.spyOn(wrapper.vm, 'sendMessage').mockResolvedValue();
        await wrapper.setData({
          attachedFiles: [{ resource: { file }, isAudio: true }],
        });
        if (recorded) {
          wrapper
            .findComponent({ name: 'AttachmentPreview' })
            .vm.$emit('toggleRecordedAudio', 0);
          await nextTick();
        }

        await bottomPanel(wrapper).onSend();

        expect(send).toHaveBeenCalledOnce();
        const payload = send.mock.calls[0][0];
        expect(payload.files).toEqual([file]);
        expect(payload.private).toBe(false);
        expect(
          payload.contentAttributes?.telegram_personal_recorded_audio
        ).toBe(recorded ? true : undefined);
      }
    );

    it('keeps audio in a private note without Telegram voice attributes', async () => {
      const { wrapper } = mountWith({
        inbox: { channel_type: 'Channel::TelegramPersonal' },
      });
      const file = new File(['audio fixture'], 'test.ogg', {
        type: 'audio/ogg',
      });
      const send = vi.spyOn(wrapper.vm, 'sendMessage').mockResolvedValue();
      wrapper
        .findComponent({ name: 'ReplyTopPanel' })
        .vm.$emit('setReplyMode', REPLY_EDITOR_MODES.NOTE);
      await nextTick();
      await wrapper.setData({
        attachedFiles: [{ resource: { file }, isRecordedAudio: true }],
      });

      await bottomPanel(wrapper).onSend();

      expect(send).toHaveBeenCalledOnce();
      expect(send.mock.calls[0][0]).toMatchObject({
        files: [file],
        private: true,
      });
      expect(
        send.mock.calls[0][0].contentAttributes
          ?.telegram_personal_recorded_audio
      ).toBeUndefined();
    });
  });

  describe('Instagram incident restriction', () => {
    it('opens in note mode and restores only the private-note draft', async () => {
      const { wrapper, store } = mountWith({
        inbox: { channel_type: 'Channel::Instagram' },
        isMetaMessageSendingDisabled: true,
        drafts: {
          'draft-1-REPLY': 'unsent public reply',
          'draft-1-NOTE': 'incident note',
        },
      });
      await nextTick();

      expect(topPanel(wrapper).mode).toBe(REPLY_EDITOR_MODES.NOTE);
      expect(topPanel(wrapper).isReplyRestricted).toBe(true);
      expect(bottomPanel(wrapper).isOnPrivateNote).toBe(true);
      expect(editor(wrapper).editorId).toBe('draft-1-NOTE');
      expect(wrapper.vm.message).toBe('incident note');
      expect(store.getters['draftMessages/getReplyEditorMode']).toBe(
        REPLY_EDITOR_MODES.NOTE
      );
      expect(store.getters['draftMessages/get']('draft-1-REPLY')).toBe(
        'unsent public reply'
      );
    });

    it('preserves draft ownership when switching to a restricted conversation', async () => {
      const drafts = {
        'draft-1-REPLY': 'conversation A reply',
        'draft-1-NOTE': 'conversation A note',
        'draft-2-REPLY': 'conversation B reply',
        'draft-2-NOTE': 'conversation B note',
      };
      const { wrapper, store } = mountWith({
        inbox: { channel_type: 'Channel::WebWidget' },
        inboxes: {
          1: { channel_type: 'Channel::WebWidget' },
          2: { channel_type: 'Channel::Instagram' },
        },
        drafts,
        isMetaMessageSendingDisabled: true,
      });
      await nextTick();

      store.commit('selectChat', { ...REPLIABLE, id: 2, inbox_id: 2 });
      await nextTick();

      expect(editor(wrapper)).toMatchObject({
        editorId: 'draft-2-NOTE',
        modelValue: 'conversation B note',
      });
      Object.entries(drafts).forEach(([key, message]) => {
        expect(store.getters['draftMessages/get'](key)).toBe(message);
      });
    });
  });

  describe.each(CHANNELS)('$name', ({ name, inbox }) => {
    it('locks the composer and hides template sends when the conversation has an AI assignee', () => {
      const { wrapper } = mountWith({
        inbox,
        chat: {
          status: 'pending',
          meta: { sender: { id: 2 }, assignee_type: 'AgentBot' },
        },
      });

      expect(topPanel(wrapper).isReplyRestricted).toBe(true);
      expect(bottomPanel(wrapper).enableWhatsAppTemplates).toBe(false);
      expect(bottomPanel(wrapper).enableContentTemplates).toBe(false);
      // The note composer stays usable — this is a restriction, not a lockout.
      expect(topPanel(wrapper).isEditorDisabled).toBe(false);
    });

    it('opens directly in note mode when the conversation has an AI assignee', () => {
      const { wrapper, store } = mountWith({
        inbox,
        chat: {
          can_reply: false,
          status: 'pending',
          meta: { sender: { id: 2 }, assignee_type: 'AgentBot' },
        },
      });

      expect(bottomPanel(wrapper).isOnPrivateNote).toBe(true);
      expect(store.getters['draftMessages/getReplyEditorMode']).toBe(
        REPLY_EDITOR_MODES.NOTE
      );
      expect(topPanel(wrapper).isEditorDisabled).toBe(false);
    });

    it('opens in reply mode for every other conversation', () => {
      const { wrapper, store } = mountWith({ inbox });

      expect(bottomPanel(wrapper).isOnPrivateNote).toBe(false);
      expect(store.getters['draftMessages/getReplyEditorMode']).toBe(
        REPLY_EDITOR_MODES.REPLY
      );
    });

    it.each(['open', 'resolved', 'snoozed'])(
      'keeps the composer available when a %s conversation has an AI assignee',
      status => {
        const { wrapper } = mountWith({
          inbox,
          chat: {
            status,
            meta: { sender: { id: 2 }, assignee_type: 'AgentBot' },
          },
        });

        expect(topPanel(wrapper).isReplyRestricted).toBe(false);
        expect(bottomPanel(wrapper).enableWhatsAppTemplates).toBe(true);
      }
    );

    it('leaves the composer open when a human owns a pending conversation', () => {
      const { wrapper } = mountWith({
        inbox,
        chat: {
          status: 'pending',
          meta: { sender: { id: 2 }, assignee_type: 'User' },
        },
      });

      expect(topPanel(wrapper).isReplyRestricted).toBe(false);
      expect(bottomPanel(wrapper).enableWhatsAppTemplates).toBe(true);
    });

    it('matches the existing messaging-window rule when no bot is involved', () => {
      const { wrapper } = mountWith({
        inbox,
        chat: { can_reply: false, status: 'resolved' },
      });

      const stillRepliable = exemptFromMessagingWindow(name);
      expect(topPanel(wrapper).isReplyRestricted).toBe(!stillRepliable);
      expect(bottomPanel(wrapper).enableWhatsAppTemplates).toBe(stillRepliable);
      // WhatsApp/API disable the editor and steer to templates; everywhere
      // else the composer falls back to a usable private note.
      expect(topPanel(wrapper).isEditorDisabled).toBe(stillRepliable);
    });
  });

  it('locks the composer when the conversation has a Captain assistant assignee', () => {
    const { wrapper } = mountWith({
      inbox: { channel_type: 'Channel::WebWidget' },
      chat: {
        status: 'pending',
        meta: {
          sender: { id: 2 },
          assignee_type: 'Captain::Assistant',
        },
      },
    });

    expect(topPanel(wrapper).isReplyRestricted).toBe(true);
    expect(bottomPanel(wrapper).isOnPrivateNote).toBe(true);
  });

  it('hides the template action when the inbox has no templates synced', () => {
    const { wrapper } = mountWith({
      inbox: { channel_type: 'Channel::Whatsapp' },
      chat: { can_reply: false, status: 'open' },
      templates: [],
    });

    expect(bottomPanel(wrapper).enableWhatsAppTemplates).toBe(false);
    expect(topPanel(wrapper).isReplyRestricted).toBe(false);
  });

  describe('drafts', () => {
    const DRAFTS = {
      'draft-1-REPLY': 'half typed reply',
      'draft-1-NOTE': 'a note',
    };

    it('loads the note draft while the conversation has an AI assignee', async () => {
      const { wrapper } = mountWith({
        inbox: { channel_type: 'Channel::WebWidget' },
        chat: {
          status: 'pending',
          meta: { sender: { id: 2 }, assignee_type: 'AgentBot' },
        },
        drafts: DRAFTS,
      });
      await nextTick();

      expect(editor(wrapper)).toMatchObject({
        editorId: 'draft-1-NOTE',
        modelValue: 'a note',
      });
    });

    it('leaves the saved reply draft intact and restores it on takeover', async () => {
      const { wrapper, store } = mountWith({
        inbox: { channel_type: 'Channel::WebWidget' },
        chat: {
          status: 'pending',
          meta: { sender: { id: 2 }, assignee_type: 'AgentBot' },
        },
        drafts: DRAFTS,
      });
      await nextTick();
      expect(store.getters['draftMessages/get']('draft-1-REPLY')).toBe(
        'half typed reply'
      );

      store.commit('selectChat', {
        ...REPLIABLE,
        status: 'open',
        meta: { sender: { id: 2 }, assignee_type: 'User' },
      });
      await nextTick();

      expect(editor(wrapper)).toMatchObject({
        editorId: 'draft-1-REPLY',
        modelValue: 'half typed reply',
      });
    });
  });

  it('offers content templates on Twilio WhatsApp when the conversation has no AI assignee', () => {
    const { wrapper } = mountWith({
      inbox: { channel_type: 'Channel::TwilioSms', medium: 'whatsapp' },
      chat: { can_reply: true, status: 'open' },
    });

    expect(bottomPanel(wrapper).enableContentTemplates).toBe(true);
  });

  describe('on selecting a conversation', () => {
    const selectChat = async chat => {
      const { wrapper, store } = mountWith({
        inbox: { channel_type: 'Channel::WebWidget' },
      });
      store.commit('selectChat', { ...REPLIABLE, id: 99, ...chat });
      await nextTick();
      return { wrapper, store };
    };

    it('switches to note mode when a pending conversation has an AI assignee', async () => {
      const { wrapper } = await selectChat({
        status: 'pending',
        meta: { sender: { id: 2 }, assignee_type: 'AgentBot' },
      });

      expect(bottomPanel(wrapper).isOnPrivateNote).toBe(true);
    });

    it('stays in reply mode when a human owns a pending conversation', async () => {
      const { wrapper } = await selectChat({
        status: 'pending',
        meta: { sender: { id: 2 }, assignee_type: 'User' },
      });

      expect(bottomPanel(wrapper).isOnPrivateNote).toBe(false);
    });

    it('closes an open template modal when a bot takes over the conversation', async () => {
      const { wrapper, store } = mountWith({
        inbox: { channel_type: 'Channel::Whatsapp' },
      });
      wrapper
        .findComponent({ name: 'ReplyBottomPanel' })
        .vm.$emit('selectWhatsappTemplate');
      await nextTick();
      expect(wrapper.findComponent(WhatsappTemplates).props('show')).toBe(true);

      store.commit('selectChat', {
        ...REPLIABLE,
        status: 'pending',
        meta: { sender: { id: 2 }, assignee_type: 'AgentBot' },
      });
      await nextTick();

      expect(wrapper.findComponent(WhatsappTemplates).props('show')).toBe(
        false
      );
    });

    it('returns to reply mode once the agent takes over', async () => {
      const { wrapper, store } = await selectChat({
        status: 'pending',
        meta: { sender: { id: 2 }, assignee_type: 'AgentBot' },
      });
      expect(bottomPanel(wrapper).isOnPrivateNote).toBe(true);

      store.commit('selectChat', {
        ...REPLIABLE,
        id: 99,
        status: 'open',
        meta: { sender: { id: 2 }, assignee_type: 'User' },
      });
      await nextTick();

      expect(bottomPanel(wrapper).isOnPrivateNote).toBe(false);
      expect(topPanel(wrapper).isReplyRestricted).toBe(false);
      expect(store.getters['draftMessages/getReplyEditorMode']).toBe(
        REPLY_EDITOR_MODES.REPLY
      );
    });

    it('keeps the agent in note mode after they chose it themselves', async () => {
      const { wrapper } = await selectChat({});
      wrapper
        .findComponent({ name: 'ReplyTopPanel' })
        .vm.$emit('setReplyMode', REPLY_EDITOR_MODES.NOTE);
      await nextTick();

      expect(bottomPanel(wrapper).isOnPrivateNote).toBe(true);
    });

    it('mirrors the forced note mode into the draftMessages store', async () => {
      const { store } = await selectChat({
        status: 'pending',
        meta: { sender: { id: 2 }, assignee_type: 'AgentBot' },
      });

      expect(store.getters['draftMessages/getReplyEditorMode']).toBe(
        REPLY_EDITOR_MODES.NOTE
      );
    });
  });

  describe('send shortcut', () => {
    const pressEnter = init =>
      document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', ...init })
      );

    it('ignores Enter while an IME composition is active', async () => {
      const { wrapper } = mountWith({
        inbox: { channel_type: 'Channel::WebWidget' },
        uiSettings: { editor_message_key: 'enter' },
      });
      await flushPromises();
      wrapper.vm.isFocused = true;
      const onSendReply = vi
        .spyOn(wrapper.vm, 'onSendReply')
        .mockImplementation(() => {});

      pressEnter({ key: 'Process', isComposing: true });
      expect(onSendReply).not.toHaveBeenCalled();

      pressEnter({});
      expect(onSendReply).toHaveBeenCalledTimes(1);

      wrapper.unmount();
    });
  });

  describe('inserting content while a Copilot draft is open', () => {
    it('dismisses the draft and appends the text to the reply', async () => {
      const { wrapper } = mountWith({ chat: REPLIABLE });
      await flushPromises();
      wrapper.vm.message = 'Hello';
      wrapper.vm.copilot.showEditor.value = true;

      emitter.emit(BUS_EVENTS.INSERT_INTO_RICH_EDITOR, 'Thanks for writing');
      await nextTick();

      expect(wrapper.vm.copilot.isActive.value).toBe(false);
      expect(wrapper.vm.message).toBe('Hello\nThanks for writing');
      wrapper.unmount();
    });

    it('keeps the signature after the inserted text', async () => {
      const signature = 'Regards, Agent';
      const { wrapper } = mountWith({
        chat: REPLIABLE,
        inbox: { channel_type: 'Channel::WebWidget' },
        uiSettings: { channel_webwidget_signature_enabled: true },
        signature,
      });
      await flushPromises();
      wrapper.vm.message = appendSignature(
        'Hello',
        signature,
        'Channel::WebWidget'
      );
      wrapper.vm.copilot.showEditor.value = true;

      emitter.emit(BUS_EVENTS.INSERT_INTO_RICH_EDITOR, 'Thanks for writing');
      await nextTick();

      expect(wrapper.vm.message).toBe(
        appendSignature(
          'Hello\nThanks for writing',
          signature,
          'Channel::WebWidget'
        )
      );
      wrapper.unmount();
    });

    it('strips formatting the channel cannot carry', async () => {
      const { wrapper } = mountWith({
        chat: REPLIABLE,
        inbox: { channel_type: 'Channel::Api' },
      });
      await flushPromises();
      wrapper.vm.copilot.showEditor.value = true;

      emitter.emit(
        BUS_EVENTS.INSERT_INTO_RICH_EDITOR,
        'See [the docs](https://example.com) for `details`'
      );
      await nextTick();

      expect(wrapper.vm.message).toBe(
        'See the docs: https://example.com for details'
      );
      wrapper.unmount();
    });

    it('leaves the reply alone when the editor is showing', async () => {
      const { wrapper } = mountWith({ chat: REPLIABLE });
      await flushPromises();
      wrapper.vm.message = 'Hello';

      emitter.emit(BUS_EVENTS.INSERT_INTO_RICH_EDITOR, 'Thanks for writing');
      await nextTick();

      expect(wrapper.vm.message).toBe('Hello');
      wrapper.unmount();
    });
  });

  describe('email quote flag', () => {
    const EMAIL_INBOX = {
      channel_type: 'Channel::Email',
      email: 'support@acme.inc',
    };
    const LAST_EMAIL = {
      id: 5,
      message_type: 0,
      content: 'Where is my order?',
      created_at: 1700000000,
      content_attributes: { email: { from: ['priya@example.com'] } },
    };
    const mountEmail = () =>
      mountWith({
        inbox: EMAIL_INBOX,
        chat: REPLIABLE,
        lastEmail: LAST_EMAIL,
        uiSettings: { channel_email_quoted_reply_enabled: true },
      });

    it('flags a reply that ends with the appended thread', () => {
      const { wrapper } = mountEmail();

      const payload = wrapper.vm.getMessagePayload('It ships today.');

      expect(payload.message).toContain('> Where is my order?');
      expect(payload.contentAttributes).toEqual({ email_quote_appended: true });
      wrapper.unmount();
    });

    it('marks the reply as unquoted when the agent removed the thread', () => {
      const { wrapper } = mountEmail();
      wrapper.vm.isQuoteRemoved = true;

      const payload = wrapper.vm.getMessagePayload('It ships today.');

      expect(payload.message).toBe('It ships today.');
      expect(payload.contentAttributes).toEqual({
        email_quote_appended: false,
      });
      wrapper.unmount();
    });

    it('sends no flag on a private note', async () => {
      const { wrapper } = mountEmail();
      wrapper
        .findComponent({ name: 'ReplyTopPanel' })
        .vm.$emit('setReplyMode', REPLY_EDITOR_MODES.NOTE);
      await nextTick();

      const payload = wrapper.vm.getMessagePayload('Internal note');

      expect(payload.contentAttributes).toBeUndefined();
      wrapper.unmount();
    });
  });
});

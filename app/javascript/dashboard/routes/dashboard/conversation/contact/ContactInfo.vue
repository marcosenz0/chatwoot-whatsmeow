<script>
import { mapGetters } from 'vuex';
import { dynamicTime } from 'shared/helpers/timeHelper';
import { FEATURE_FLAGS } from 'dashboard/featureFlags';
import { useAlert } from 'dashboard/composables';
import {
  DuplicateContactException,
  ExceptionWithMessage,
} from 'shared/helpers/CustomErrors';
import { useExactTimestamp } from 'shared/composables/useExactTimestamp';
import { useAdmin } from 'dashboard/composables/useAdmin';
import ProfilePhotoAvatar from 'next/avatar/ProfilePhotoAvatar.vue';
import SocialProfileLinks from 'dashboard/components-next/social-profiles/SocialProfileLinks.vue';
import ContactMergeModal from 'dashboard/modules/contact/ContactMergeModal.vue';
import ContactDeleteModal from 'dashboard/modules/contact/ContactDeleteModal.vue';
import ComposeConversation from 'dashboard/components-next/NewConversation/ComposeConversation.vue';
import NextButton from 'dashboard/components-next/button/Button.vue';
import VoiceCallButton from 'dashboard/components-next/Contacts/VoiceCallButton.vue';
import InlineInput from 'dashboard/components-next/inline-input/InlineInput.vue';
import Flag from 'dashboard/components-next/flag/Flag.vue';
import WhatsmeowGroupMembersModal from './WhatsmeowGroupMembersModal.vue';
import EditContact from './EditContact.vue';
import ViewAllConversations from './ViewAllConversations.vue';
import ContactInfoRow from './ContactInfoRow.vue';

export default {
  components: {
    NextButton,
    ContactInfoRow,
    ViewAllConversations,
    EditContact,
    ProfilePhotoAvatar,
    ComposeConversation,
    SocialProfileLinks,
    ContactMergeModal,
    ContactDeleteModal,
    VoiceCallButton,
    InlineInput,
    WhatsmeowGroupMembersModal,
    Flag,
  },
  props: {
    contact: {
      type: Object,
      default: () => ({}),
    },
    showAvatar: {
      type: Boolean,
      default: true,
    },
    channelType: {
      type: String,
      default: '',
    },
  },
  emits: ['panelClose'],
  setup() {
    const { isAdmin } = useAdmin();
    return {
      isAdmin,
      exactTimestamp: useExactTimestamp(),
    };
  },
  data() {
    return {
      showEditModal: false,
      showGroupMembersModal: false,
      isEditingName: false,
      editName: '',
    };
  },
  computed: {
    ...mapGetters({
      uiFlags: 'contacts/getUIFlags',
      currentChat: 'getSelectedChat',
      isFeatureEnabledOnAccount: 'accounts/isFeatureEnabledonAccount',
    }),
    hasCompaniesFeature() {
      return this.isFeatureEnabledOnAccount(
        Number(this.$route.params.accountId),
        FEATURE_FLAGS.COMPANIES
      );
    },
    contactProfileLink() {
      return `/app/accounts/${this.$route.params.accountId}/contacts/${this.contact.id}`;
    },
    companyLink() {
      return this.hasCompaniesFeature && this.contact.company_id
        ? `/app/accounts/${this.$route.params.accountId}/companies/${this.contact.company_id}`
        : '';
    },
    additionalAttributes() {
      return this.contact.additional_attributes || {};
    },
    location() {
      const { country = '', city = '' } = this.additionalAttributes;
      const cityAndCountry = [city, country].filter(item => !!item).join(', ');

      if (!cityAndCountry) {
        return '';
      }
      return this.countryCode ? cityAndCountry : `${cityAndCountry} 🌎`;
    },
    countryCode() {
      const { country_code: countryCode } = this.additionalAttributes;
      const isValid =
        typeof countryCode === 'string' && /^[a-z]{2}$/i.test(countryCode);
      return isValid ? countryCode : '';
    },
    socialProfiles() {
      const {
        social_profiles: socialProfiles,
        screen_name: twitterScreenName,
        social_telegram_user_name: telegramUsername,
      } = this.additionalAttributes;

      const telegram = socialProfiles?.telegram || telegramUsername || '';
      const twitter = socialProfiles?.twitter || twitterScreenName || '';

      return {
        ...(socialProfiles || {}),
        twitter,
        telegram,
      };
    },
    groupMessageAttributes() {
      const messages = this.currentChat?.messages || [];
      const lastMessage =
        this.currentChat?.last_non_activity_message ||
        this.currentChat?.lastNonActivityMessage ||
        {};
      const contentAttributeList = [
        lastMessage.content_attributes || lastMessage.contentAttributes || {},
        ...messages
          .slice()
          .reverse()
          .map(
            message =>
              message.content_attributes || message.contentAttributes || {}
          ),
      ];

      return (
        contentAttributeList.find(
          attributes =>
            attributes.whatsmeow_group ||
            attributes.whatsmeowGroup ||
            attributes.group_jid ||
            attributes.groupJid
        ) || {}
      );
    },
    groupJid() {
      const senderAttributes =
        this.currentChat?.meta?.sender?.additional_attributes || {};
      const chatAttributes = this.currentChat?.additional_attributes || {};
      const sender = this.currentChat?.meta?.sender || {};
      const contactInbox =
        this.contact.contact_inbox || this.contact.contactInbox || {};
      const chatContactInbox =
        this.currentChat?.contact_inbox || this.currentChat?.contactInbox || {};
      const { groupMessageAttributes } = this;
      const candidates = [
        this.additionalAttributes.whatsmeow_group_jid,
        this.additionalAttributes.whatsmeowGroupJid,
        this.additionalAttributes.group_jid,
        this.additionalAttributes.groupJid,
        chatAttributes.whatsmeow_group_jid,
        chatAttributes.whatsmeowGroupJid,
        chatAttributes.group_jid,
        chatAttributes.groupJid,
        senderAttributes.whatsmeow_group_jid,
        senderAttributes.whatsmeowGroupJid,
        senderAttributes.group_jid,
        senderAttributes.groupJid,
        groupMessageAttributes.group_jid,
        groupMessageAttributes.groupJid,
        groupMessageAttributes.source_id,
        groupMessageAttributes.sourceId,
        this.contact.identifier,
        this.contact.source_id,
        this.contact.sourceId,
        contactInbox.source_id,
        contactInbox.sourceId,
        this.currentChat?.source_id,
        this.currentChat?.sourceId,
        this.currentChat?.identifier,
        chatContactInbox.source_id,
        chatContactInbox.sourceId,
        sender.identifier,
        sender.source_id,
        sender.sourceId,
      ];

      return candidates.map(this.canonicalGroupJid).find(Boolean) || '';
    },
    groupName() {
      return (
        this.contact.name ||
        this.groupMessageAttributes.group_name ||
        this.groupMessageAttributes.groupName ||
        ''
      );
    },
    currentInboxId() {
      return Number(this.currentChat?.inbox_id || this.currentChat?.inboxId);
    },
    isWhatsmeowGroup() {
      const { groupMessageAttributes } = this;
      return (
        this.channelType === 'Channel::Whatsmeow' &&
        !!(
          this.additionalAttributes.whatsmeow_group ||
          this.additionalAttributes.whatsmeowGroup ||
          groupMessageAttributes.whatsmeow_group ||
          groupMessageAttributes.whatsmeowGroup ||
          this.groupJid
        ) &&
        !!this.groupJid &&
        !!this.currentInboxId
      );
    },
    whatsappUsername() {
      const username =
        this.socialProfiles.whatsapp ||
        this.additionalAttributes.social_whatsapp_user_name ||
        '';

      return username.toString().replace(/^@+/, '');
    },
    formattedWhatsappUsername() {
      return this.whatsappUsername ? `@${this.whatsappUsername}` : '';
    },
  },
  watch: {
    'contact.id': {
      handler(id) {
        this.$store.dispatch('contacts/fetchContactableInbox', id);
      },
      immediate: true,
    },
  },
  methods: {
    dynamicTime,
    canonicalGroupJid(value) {
      if (value === null || value === undefined) return '';

      const match = String(value).match(/([0-9-]+@g\.us)/i);
      return match ? match[1].toLowerCase() : '';
    },
    toggleEditModal() {
      this.showEditModal = !this.showEditModal;
    },
    startEditingName() {
      this.editName = this.contact.name || '';
      this.isEditingName = true;
      this.$nextTick(() => {
        this.$refs.nameInput?.focus();
      });
    },
    saveNameEdit() {
      if (!this.isEditingName) return;
      this.isEditingName = false;
      const trimmed = this.editName.trim();
      if (trimmed && trimmed !== this.contact.name) {
        this.updateContactField({ name: trimmed });
      }
    },
    cancelNameEdit() {
      this.isEditingName = false;
    },
    onFieldUpdate(field, value) {
      this.updateContactField({ [field]: value });
    },
    async updateContactField(attrs) {
      const contactId = this.contact.id;
      try {
        await this.$store.dispatch('contacts/update', {
          id: contactId,
          ...attrs,
        });
        useAlert(this.$t('CONTACT_FORM.SUCCESS_MESSAGE'));
        await this.$store.dispatch('contacts/fetchContactableInbox', contactId);
      } catch (error) {
        if (error instanceof DuplicateContactException) {
          const detail = error.contactErrorDetail;
          if (detail) {
            useAlert(detail);
          } else {
            const invalidAttrs = Array.isArray(error.data) ? error.data : [];
            if (invalidAttrs.includes('email')) {
              useAlert(this.$t('CONTACT_FORM.FORM.EMAIL_ADDRESS.DUPLICATE'));
            } else if (invalidAttrs.includes('phone_number')) {
              useAlert(this.$t('CONTACT_FORM.FORM.PHONE_NUMBER.DUPLICATE'));
            } else {
              useAlert(this.$t('CONTACT_FORM.ERROR_MESSAGE'));
            }
          }
        } else if (error instanceof ExceptionWithMessage) {
          useAlert(error.data);
        } else {
          useAlert(error.message || this.$t('CONTACT_FORM.ERROR_MESSAGE'));
        }
      }
    },
  },
};
</script>

<template>
  <div class="relative items-center w-full p-4">
    <div class="flex flex-col w-full gap-2 text-left rtl:text-right">
      <div class="flex flex-row justify-between">
        <ProfilePhotoAvatar
          v-if="showAvatar"
          :src="contact.thumbnail"
          :name="contact.name"
          :contact-id="contact.id"
          :inbox-id="currentInboxId"
          :status="contact.availability_status"
          :size="48"
          hide-offline-status
        />
      </div>

      <div class="flex flex-col items-start gap-1.5 min-w-0 w-full">
        <div v-if="showAvatar" class="flex items-center w-full min-w-0 gap-2">
          <div class="group/name flex items-center min-w-0 gap-2">
            <InlineInput
              v-if="isEditingName"
              ref="nameInput"
              v-model="editName"
              custom-input-class="!text-base !font-medium !w-auto max-w-full [field-sizing:content]"
              class="!w-fit min-w-0"
              @enter-press="saveNameEdit"
              @escape-press="cancelNameEdit"
              @blur="saveNameEdit"
            />
            <h3
              v-else
              class="flex-shrink max-w-full min-w-0 my-0 text-base capitalize break-words text-n-slate-12 cursor-pointer hover:text-n-slate-12/80"
              :title="$t('CONTACT_PANEL.CLICK_TO_EDIT')"
              @click="startEditingName"
            >
              {{ contact.name }}
            </h3>
            <NextButton
              ghost
              xs
              slate
              icon="i-lucide-pencil"
              :title="$t('CONTACT_PANEL.CLICK_TO_EDIT')"
              class="flex-shrink-0 -mx-1 opacity-0 transition-opacity"
              :class="
                isEditingName
                  ? 'invisible'
                  : 'group-hover/name:opacity-100 focus-visible:opacity-100'
              "
              @click="startEditingName"
            />
          </div>
          <div class="flex flex-row items-center gap-2">
            <span
              v-if="contact.created_at"
              v-tooltip.left="
                `${$t('CONTACT_PANEL.CREATED_AT_LABEL')} ${exactTimestamp(
                  contact.created_at
                )}`
              "
              class="i-lucide-info text-sm text-n-slate-10"
            />
            <a
              :href="contactProfileLink"
              target="_blank"
              rel="noopener nofollow noreferrer"
              class="leading-3"
            >
              <span class="i-lucide-external-link text-sm text-n-slate-10" />
            </a>
          </div>
        </div>

        <p v-if="additionalAttributes.description" class="break-words mb-0.5">
          {{ additionalAttributes.description }}
        </p>
        <div class="flex flex-col items-start w-full gap-2">
          <ContactInfoRow
            :href="contact.email ? `mailto:${contact.email}` : ''"
            :value="contact.email"
            icon="mail"
            emoji="✉️"
            :title="$t('CONTACT_PANEL.EMAIL_ADDRESS')"
            show-copy
            editable
            @update="value => onFieldUpdate('email', value)"
          />
          <ContactInfoRow
            :href="contact.phone_number ? `tel:${contact.phone_number}` : ''"
            :value="contact.phone_number"
            icon="call"
            emoji="📞"
            :title="$t('CONTACT_PANEL.PHONE_NUMBER')"
            show-copy
            editable
            @update="value => onFieldUpdate('phone_number', value)"
          />
          <ContactInfoRow
            v-if="formattedWhatsappUsername"
            :value="formattedWhatsappUsername"
            icon="brand-whatsapp"
            emoji="💬"
            :title="$t('CONTACT_PANEL.WHATSAPP_USERNAME')"
            show-copy
          />
          <ContactInfoRow
            v-if="contact.identifier"
            :value="contact.identifier"
            icon="contact-identify"
            emoji="🪪"
            :title="$t('CONTACT_PANEL.IDENTIFIER')"
          />
          <ContactInfoRow
            :href="companyLink"
            :value="additionalAttributes.company_name"
            icon="building-bank"
            emoji="🏢"
            :title="$t('CONTACT_PANEL.COMPANY')"
            :editable="!hasCompaniesFeature"
            @update="
              value =>
                updateContactField({
                  additional_attributes: {
                    ...additionalAttributes,
                    company_name: value,
                  },
                })
            "
          />
          <ContactInfoRow
            v-if="location || additionalAttributes.location"
            :value="location || additionalAttributes.location"
            icon="map"
            emoji="🌍"
            :title="$t('CONTACT_PANEL.LOCATION')"
          >
            <Flag
              v-if="location && countryCode"
              :country="countryCode"
              class="size-3.5"
            />
          </ContactInfoRow>
          <SocialProfileLinks :profiles="socialProfiles" class="my-2" />
        </div>
      </div>
      <div class="flex items-center w-full mt-0.5 gap-2">
        <ComposeConversation :contact-id="String(contact.id)">
          <template #trigger>
            <NextButton
              v-tooltip.top-end="$t('CONTACT_PANEL.NEW_MESSAGE')"
              icon="i-ph-chat-circle-dots"
              slate
              faded
              sm
            />
          </template>
        </ComposeConversation>
        <ViewAllConversations />
        <VoiceCallButton
          :phone="contact.phone_number"
          :contact-id="contact.id"
          :conversation-id="currentChat?.id"
          icon="i-ph-phone"
          sm
          faded
          slate
          :tooltip-label="$t('CONTACT_PANEL.CALL')"
        />
        <NextButton
          v-tooltip.top-end="$t('EDIT_CONTACT.BUTTON_LABEL')"
          icon="i-ph-pencil-simple"
          slate
          faded
          sm
          @click="toggleEditModal"
        />
        <ContactMergeModal :primary-contact="contact">
          <template #trigger>
            <NextButton
              v-tooltip.top-end="$t('CONTACT_PANEL.MERGE_CONTACT')"
              icon="i-ph-arrows-merge"
              slate
              faded
              sm
              :disabled="uiFlags.isMerging"
            />
          </template>
        </ContactMergeModal>
        <NextButton
          v-if="isWhatsmeowGroup"
          v-tooltip.top-end="$t('CONTACT_PANEL.VIEW_GROUP_MEMBERS')"
          icon="i-lucide-users"
          slate
          faded
          sm
          @click="showGroupMembersModal = true"
        />
        <ContactDeleteModal
          v-if="isAdmin"
          :contact="contact"
          @deleted="$emit('panelClose')"
        >
          <template #trigger>
            <NextButton
              v-tooltip.top-end="$t('DELETE_CONTACT.BUTTON_LABEL')"
              icon="i-ph-trash"
              slate
              faded
              sm
              ruby
              :disabled="uiFlags.isDeleting"
            />
          </template>
        </ContactDeleteModal>
      </div>
      <EditContact
        :show="showEditModal"
        :contact="contact"
        @cancel="toggleEditModal"
      />
      <WhatsmeowGroupMembersModal
        v-if="isWhatsmeowGroup"
        :show="showGroupMembersModal"
        :inbox-id="currentInboxId"
        :group-jid="groupJid"
        :group-name="groupName"
        @close="showGroupMembersModal = false"
      />
    </div>
  </div>
</template>

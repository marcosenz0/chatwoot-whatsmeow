/* global axios */
import CacheEnabledApiClient from './CacheEnabledApiClient';

class Inboxes extends CacheEnabledApiClient {
  constructor() {
    super('inboxes', { accountScoped: true });
  }

  // eslint-disable-next-line class-methods-use-this
  get cacheModelName() {
    return 'inbox';
  }

  getCampaigns(inboxId) {
    return axios.get(`${this.url}/${inboxId}/campaigns`);
  }

  deleteInboxAvatar(inboxId) {
    return axios.delete(`${this.url}/${inboxId}/avatar`);
  }

  getAgentBot(inboxId) {
    return axios.get(`${this.url}/${inboxId}/agent_bot`);
  }

  setAgentBot(inboxId, botId) {
    return axios.post(`${this.url}/${inboxId}/set_agent_bot`, {
      agent_bot: botId,
    });
  }

  syncTemplates(inboxId) {
    return axios.post(`${this.url}/${inboxId}/sync_templates`);
  }

  getMessageTemplates(inboxId, params = {}, config = {}) {
    return axios.get(`${this.url}/${inboxId}/message_templates`, {
      ...config,
      params,
    });
  }

  updateWhatsappBusinessManagementToken(inboxId, businessManagementToken) {
    return axios.put(
      `${this.url}/${inboxId}/whatsapp_business_management_token`,
      {
        business_management_token: businessManagementToken,
      }
    );
  }

  createCSATTemplate(inboxId, template) {
    return axios.post(`${this.url}/${inboxId}/csat_template`, {
      template,
    });
  }

  getCSATTemplateStatus(inboxId) {
    return axios.get(`${this.url}/${inboxId}/csat_template`);
  }

  analyzeCSATTemplateUtility(inboxId, template) {
    return axios.post(`${this.url}/${inboxId}/csat_template/analyze`, {
      template,
    });
  }

  resetSecret(inboxId) {
    return axios.post(`${this.url}/${inboxId}/reset_secret`);
  }

  getWhatsmeowHistoryState(inboxId) {
    return axios.get(`${this.url}/${inboxId}/whatsmeow_history_sync`, {
      timeout: 10000,
    });
  }

  syncWhatsmeowHistory(inboxId, payload) {
    return axios.post(
      `${this.url}/${inboxId}/whatsmeow_history_sync`,
      payload,
      { timeout: 30000 }
    );
  }

  getWhatsmeowStatus(inboxId, config = {}) {
    const { params = {}, ...requestConfig } = config;

    return axios.get(`${this.url}/${inboxId}/whatsmeow_status`, {
      ...requestConfig,
      params: { ...params, status_refresh: Date.now() },
    });
  }

  getTelegramPersonalStatus(inboxId) {
    return axios.get(`${this.url}/${inboxId}/telegram_personal`);
  }

  connectTelegramPersonal(inboxId) {
    return axios.post(`${this.url}/${inboxId}/telegram_personal`);
  }

  disconnectTelegramPersonal(inboxId) {
    return axios.delete(`${this.url}/${inboxId}/telegram_personal`);
  }

  submitTelegramPersonalPassword(inboxId, password) {
    return axios.post(`${this.url}/${inboxId}/telegram_personal/password`, {
      password,
    });
  }

  checkWhatsmeowNumber(inboxId, phoneNumber) {
    return axios.get(`${this.url}/${inboxId}/whatsmeow_number`, {
      params: { phone: phoneNumber },
    });
  }

  createWhatsmeowSession(inboxId, payload = {}, config = {}) {
    return axios.post(
      `${this.url}/${inboxId}/whatsmeow_session`,
      payload,
      config
    );
  }

  deleteWhatsmeowSession(inboxId, config = {}) {
    return axios.delete(`${this.url}/${inboxId}/whatsmeow_session`, config);
  }

  getWhatsmeowGroupMembers(inboxId, groupJid) {
    return axios.get(`${this.url}/${inboxId}/whatsmeow_group_members`, {
      params: { group_jid: groupJid },
    });
  }

  addWhatsmeowGroupMember(inboxId, payload) {
    return axios.post(`${this.url}/${inboxId}/whatsmeow_group_member`, payload);
  }

  getWhatsmeowGroups(inboxId) {
    return axios.get(`${this.url}/${inboxId}/whatsmeow_groups`);
  }

  getWhatsmeowGroupInvite(inboxId, payload) {
    return axios.get(`${this.url}/${inboxId}/whatsmeow_group_invite`, {
      params: payload,
    });
  }

  joinWhatsmeowGroupInvite(inboxId, payload) {
    return axios.post(`${this.url}/${inboxId}/whatsmeow_group_invite`, payload);
  }

  createWhatsmeowGroupConversation(inboxId, payload) {
    return axios.post(
      `${this.url}/${inboxId}/whatsmeow_group_conversation`,
      payload
    );
  }

  createWhatsmeowDirectConversation(inboxId, payload) {
    return axios.post(
      `${this.url}/${inboxId}/whatsmeow_direct_conversation`,
      payload
    );
  }

  rotateHmacToken(inboxId) {
    return axios.post(`${this.url}/${inboxId}/rotate_hmac_token`);
  }

  enableWhatsappCalling(inboxId) {
    return axios.post(`${this.url}/${inboxId}/enable_whatsapp_calling`);
  }

  getWhatsappCallHours(inboxId) {
    return axios.get(`${this.url}/${inboxId}/whatsapp_call_hours`);
  }

  applyWhatsappCallHours(inboxId) {
    return axios.patch(`${this.url}/${inboxId}/whatsapp_call_hours`);
  }

  disableWhatsappCalling(inboxId) {
    return axios.post(`${this.url}/${inboxId}/disable_whatsapp_calling`);
  }

  setInboundCalls(inboxId, enabled) {
    return axios.post(`${this.url}/${inboxId}/set_inbound_calls`, {
      inbound_calls_enabled: enabled,
    });
  }

  setWhatsappCallbackPermission(inboxId, enabled) {
    return axios.post(
      `${this.url}/${inboxId}/set_whatsapp_callback_permission`,
      { enabled }
    );
  }

  setCallRecording(inboxId, { recordingEnabled, transcriptionEnabled }) {
    return axios.post(`${this.url}/${inboxId}/set_call_recording`, {
      recording_enabled: recordingEnabled,
      transcription_enabled: transcriptionEnabled,
    });
  }

  setCallRouting(
    inboxId,
    {
      ringStrategy,
      ringStepSeconds,
      assigneeRingsFirst,
      callCooldownSeconds,
      businessHoursCallsEnabled,
    }
  ) {
    return axios.patch(`${this.url}/${inboxId}/call_routing`, {
      ring_strategy: ringStrategy,
      ring_step_seconds: ringStepSeconds,
      assignee_rings_first: assigneeRingsFirst,
      call_cooldown_seconds: callCooldownSeconds,
      business_hours_calls_enabled: businessHoursCallsEnabled,
    });
  }

  // kind: 'greeting' | 'unanswered'; only 'unanswered' carries a ring time
  setCallAnnouncement(inboxId, kind, { enabled, message, timeoutSeconds }) {
    return axios.patch(`${this.url}/${inboxId}/call_announcements/${kind}`, {
      enabled,
      message,
      timeout_seconds: timeoutSeconds,
    });
  }
}

export default new Inboxes();

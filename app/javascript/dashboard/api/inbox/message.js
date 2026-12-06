/* eslint no-console: 0 */
/* global axios */
import ApiClient from '../ApiClient';

export const buildCreatePayload = ({
  message,
  isPrivate,
  contentAttributes,
  echoId,
  files,
  ccEmails = '',
  bccEmails = '',
  toEmails = '',
  subject,
  templateParams,
  isVoiceMessage = false,
  emailHtmlContent,
  forwardedAttachmentIds,
}) => {
  let payload;
  if (files && files.length !== 0) {
    payload = new FormData();
    if (message) {
      payload.append('content', message);
    }
    files.forEach(file => {
      payload.append('attachments[]', file);
    });
    payload.append('private', isPrivate);
    payload.append('echo_id', echoId);
    payload.append('cc_emails', ccEmails);
    payload.append('bcc_emails', bccEmails);

    if (toEmails) {
      payload.append('to_emails', toEmails);
    }
    if (subject) {
      payload.append('subject', subject);
    }
    if (contentAttributes) {
      payload.append('content_attributes', JSON.stringify(contentAttributes));
    }
    if (isVoiceMessage) {
      payload.append('is_voice_message', true);
    }
    if (emailHtmlContent) {
      payload.append('email_html_content', emailHtmlContent);
    }
    forwardedAttachmentIds?.forEach(id => {
      payload.append('forwarded_attachment_ids[]', id);
    });
  } else {
    payload = {
      content: message,
      private: isPrivate,
      echo_id: echoId,
      content_attributes: contentAttributes,
      cc_emails: ccEmails,
      bcc_emails: bccEmails,
      to_emails: toEmails,
      subject,
      template_params: templateParams,
      email_html_content: emailHtmlContent,
      forwarded_attachment_ids: forwardedAttachmentIds,
    };
  }
  return payload;
};

class MessageApi extends ApiClient {
  constructor() {
    super('conversations', { accountScoped: true });
  }

  instagramPreview(conversationId, messageId, url) {
    return axios.get(
      `${this.url}/${conversationId}/messages/${messageId}/instagram_preview`,
      { params: { url } }
    );
  }

  create({
    conversationId,
    message,
    private: isPrivate,
    contentAttributes,
    echo_id: echoId,
    files,
    ccEmails = '',
    bccEmails = '',
    toEmails = '',
    subject,
    templateParams,
    isVoiceMessage = false,
    emailHtmlContent,
    forwardedAttachmentIds,
  }) {
    return axios({
      method: 'post',
      url: `${this.url}/${conversationId}/messages`,
      data: buildCreatePayload({
        message,
        isPrivate,
        contentAttributes,
        echoId,
        files,
        ccEmails,
        bccEmails,
        toEmails,
        subject,
        templateParams,
        isVoiceMessage,
        emailHtmlContent,
        forwardedAttachmentIds,
      }),
    });
  }

  delete(conversationID, messageId) {
    return axios.delete(`${this.url}/${conversationID}/messages/${messageId}`);
  }

  deleteForEveryone(conversationID, messageId) {
    return axios.post(
      `${this.url}/${conversationID}/messages/${messageId}/delete_for_everyone`
    );
  }

  retry(conversationID, messageId) {
    return axios.post(
      `${this.url}/${conversationID}/messages/${messageId}/retry`
    );
  }

  react(conversationID, messageId, emoji) {
    return axios.post(
      `${this.url}/${conversationID}/messages/${messageId}/reaction`,
      { emoji }
    );
  }

  edit(conversationID, messageId, content) {
    return axios.post(
      `${this.url}/${conversationID}/messages/${messageId}/edit`,
      { content }
    );
  }

  star(conversationId, messageId, starred) {
    return axios.post(
      `${this.url}/${conversationId}/messages/${messageId}/star`,
      { starred }
    );
  }

  search(conversationId, q) {
    return axios.get(`${this.url}/${conversationId}/messages`, {
      params: { q },
    });
  }

  groupChanges(conversationId) {
    return axios.get(`${this.url}/${conversationId}/messages`, {
      params: { group_changes: true },
    });
  }

  exportConversation(conversationId) {
    return axios.get(
      `${this.baseUrl()}/whatsmeow_conversations/${conversationId}/export`
    );
  }

  getPreviousMessages({ conversationId, after, before, around }) {
    const params = { before, around };
    if (after && Number(after) !== Number(before)) {
      params.after = after;
    }
    return axios.get(`${this.url}/${conversationId}/messages`, { params });
  }

  translateMessage(conversationId, messageId, targetLanguage) {
    return axios.post(
      `${this.url}/${conversationId}/messages/${messageId}/translate`,
      {
        target_language: targetLanguage,
      }
    );
  }

  transcribeAudio(conversationId, messageId, attachmentId) {
    return axios.post(
      `${this.url}/${conversationId}/messages/${messageId}/transcribe_audio`,
      { attachment_id: attachmentId }
    );
  }

  summarizeAudio(conversationId, messageId, attachmentId, summaryType) {
    const payload = { attachment_id: attachmentId };
    if (summaryType) payload.summary_type = summaryType;
    return axios.post(
      `${this.url}/${conversationId}/messages/${messageId}/summarize_audio`,
      payload
    );
  }

  autoTranslate(conversationId, messageIds) {
    return axios.post(`${this.url}/${conversationId}/messages/auto_translate`, {
      message_ids: messageIds,
    });
  }
}

export default new MessageApi();

class Webhooks::WhatsmeowController < ActionController::API
  EVENT_HANDLERS = {
    'message' => :process_message,
    'contact_changed' => :process_contact_change,
    'status' => :process_status,
    'status_published' => :process_status_published,
    'status_view' => :process_status_view,
    'receipt' => :process_receipt,
    'chat_read' => :process_chat_read,
    'star' => :process_star,
    'group_change' => :process_group_change,
    'reaction' => :process_reaction,
    'edit' => :process_edit,
    'delete' => :process_delete,
    'typing' => :process_typing,
    'status_delete' => :delete_status,
    'paired' => :process_paired,
    'call_started' => :process_call,
    'call_connected' => :process_call,
    'call_ended' => :process_call
  }.freeze

  before_action :verify_webhook_token

  def process_payload
    if inbox.blank? || inbox.channel_type != 'Channel::Whatsmeow'
      render json: { error: 'Channel not found' }, status: :not_found
      return
    end

    process_event
    head :ok
  end

  private

  def verify_webhook_token
    expected_token = ENV.fetch('WHATSMEOW_SHARED_SECRET', '')
    return if expected_token.blank?

    provided_token = request.headers['X-Whatsmeow-Internal-Token'].to_s
    head :unauthorized unless ActiveSupport::SecurityUtils.secure_compare(provided_token, expected_token)
  end

  def inbox
    @inbox ||= Inbox.find_by(id: params[:channel_id], account_id: params[:account_id])
  end

  def channel
    inbox.channel
  end

  def process_event
    handler = EVENT_HANDLERS[params[:event]]
    handler.present? ? send(handler) : update_status
  end

  def process_message
    return process_status if status_payload?

    payload = params.to_unsafe_hash
    inbox.with_lock do
      Whatsmeow::IncomingMessageService.new(inbox: inbox, params: payload).perform
    end
    return if ActiveModel::Type::Boolean.new.cast(payload['historical'])

    Whatsmeow::TypingStatusService.apply_incoming(inbox: inbox, params: payload.merge(state: 'paused'))
  end

  def process_status
    Whatsmeow::IncomingStatusService.new(inbox: inbox, params: params.to_unsafe_hash).perform
  end

  def process_status_published
    Whatsmeow::StatusPublicationConfirmationService.new(inbox: inbox, params: params.to_unsafe_hash).perform
  end

  def process_status_view
    Whatsmeow::StatusViewReceiptService.new(inbox: inbox, params: params.to_unsafe_hash).perform
  end

  def process_receipt
    Whatsmeow::ReceiptService.new(inbox: inbox, params: params.to_unsafe_hash).perform
  end

  def process_chat_read
    Whatsmeow::ChatReadService.new(inbox: inbox, params: params.to_unsafe_hash).perform
  end

  def process_star
    Whatsmeow::MessageStarService.apply_incoming(inbox: inbox, params: params.to_unsafe_hash)
  end

  def process_group_change
    inbox.with_lock { Whatsmeow::GroupChangeService.new(inbox: inbox, params: params.to_unsafe_hash).perform }
  end

  def process_reaction
    Whatsmeow::ReactionService.apply_incoming(inbox: inbox, params: params.to_unsafe_hash)
  end

  def process_edit
    Whatsmeow::EditMessageService.apply_incoming(inbox: inbox, params: params.to_unsafe_hash)
  end

  def process_delete
    return delete_status if status_payload?

    Whatsmeow::DeleteMessageService.apply_incoming(inbox: inbox, params: params.to_unsafe_hash)
  end

  def process_typing
    Whatsmeow::TypingStatusService.apply_incoming(inbox: inbox, params: params.to_unsafe_hash)
  end

  def process_paired
    channel.update!(status: 'connected')
    Whatsmeow::ContactProfileSyncJob.perform_later(inbox.id)
    Rails.logger.info("Whatsmeow Channel #{channel.id} paired successfully!")
  end

  def process_contact_change
    ids = Array(params[:jids]).compact_blank
    return if ids.empty?

    if params[:field] == 'picture'
      inbox.contact_inboxes.where(source_id: ids).distinct.pluck(:contact_id).each do |contact_id|
        Whatsmeow::ProfilePictureSyncJob.perform_later(contact_id, inbox.id, nil, force: true)
      end
    else
      Whatsmeow::ContactProfileSyncJob.perform_later(inbox.id, ids, params[:previous_name])
    end
  end

  def process_call
    inbox.with_lock { Whatsmeow::CallEventService.new(inbox: inbox, params: params.to_unsafe_hash).perform }
  end

  def delete_status
    inbox.whatsmeow_statuses.find_by(source_id: params[:message_id])&.destroy!
  end

  def status_payload?
    return true if %w[status status_delete].include?(params[:event].to_s)

    [params[:chat], params[:sender], params[:sender_alt], params[:recipient_alt], params[:group_jid]].compact.any? do |jid|
      user, server = jid.to_s.downcase.split('@', 2)
      user.to_s.split(':').first == 'status' && server == 'broadcast'
    end
  end

  def update_status
    channel.update!(status: params[:status]) if params[:status].present?
  end
end

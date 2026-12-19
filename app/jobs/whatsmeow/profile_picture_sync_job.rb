class Whatsmeow::ProfilePictureSyncJob < ApplicationJob
  self.queue_adapter = :sidekiq unless Rails.env.test?
  queue_as :low

  REFRESH_INTERVAL = 4.hours

  def perform(contact_id, inbox_id, source_id = nil, force: false, photo: nil)
    @contact = Contact.find_by(id: contact_id)
    @inbox = Inbox.find_by(id: inbox_id)
    @source_id = source_id
    @force = force

    return unless syncable?
    return if photo.nil? && recently_checked?

    result = photo || fetch_profile_picture
    return unless result

    url = result['photo_url'].presence
    if url
      previous_id = @contact.avatar.blob&.id
      force_download = force_avatar_download?(url)
      ::Avatar::AvatarFromUrlJob.perform_now(@contact, url, force: force_download)
      @contact.reload
      return if @contact.avatar.blob&.id == previous_id && force_download
    end
    update_check_metadata(url)
  end

  private

  def syncable?
    @contact.present? && @inbox&.channel_type == 'Channel::Whatsmeow' && @contact.account_id == @inbox.account_id &&
      contact_inbox_source_ids.any? && !@contact.contact_inboxes.where.not(inbox_id: @inbox.id).exists?
  end

  def recently_checked?
    return false if @force
    return false if !@contact.avatar.attached? && stored_profile_picture_url.present?

    checked_at = additional_attributes['whatsmeow_profile_picture_checked_at']
    checked_at.present? && Time.zone.parse(checked_at) > (@contact.avatar.attached? ? REFRESH_INTERVAL : 30.minutes).ago
  rescue ArgumentError
    false
  end

  def fetch_profile_picture
    client = Whatsmeow::SessionClient.new(inbox: @inbox)
    result = nil
    profile_picture_candidates.each do |jid|
      result = client.full_profile_photo(jid)
      return result if result['photo_url'].present? || result['photo_status'] == 'hidden'
    rescue Whatsmeow::SessionClient::Error
      Rails.logger.info("Whatsmeow profile picture unavailable for contact #{@contact.id} on inbox #{@inbox.id}")
      return nil
    end
    result
  end

  def profile_picture_candidates
    sources = contact_inbox_source_ids
    preferred = "#{@contact.phone_number.to_s.delete_prefix('+')}@s.whatsapp.net"
    ([preferred, @source_id] + sources).uniq & sources
  end

  def contact_inbox_source_ids
    @contact_inbox_source_ids ||= @contact.contact_inboxes.where(inbox_id: @inbox.id).pluck(:source_id)
  end

  def force_avatar_download?(profile_picture_url)
    @force || !@contact.avatar.attached? || profile_picture_url != stored_profile_picture_url
  end

  def update_check_metadata(url)
    @contact.with_lock do
      attrs = @contact.additional_attributes.to_h.dup
      attrs['whatsmeow_profile_picture_checked_at'] = Time.current.iso8601
      attrs['whatsmeow_profile_picture_url'] = url
      if url
        attrs['whatsmeow_avatar_blob_id'] = @contact.avatar.blob&.id
      elsif attrs['whatsmeow_avatar_blob_id'] && @contact.avatar.blob&.id == attrs.delete('whatsmeow_avatar_blob_id')
        @contact.avatar.purge_later
      end
      @contact.update_columns(additional_attributes: attrs.compact) # rubocop:disable Rails/SkipsModelValidations
    end
  end

  def stored_profile_picture_url
    additional_attributes['whatsmeow_profile_picture_url']
  end

  def additional_attributes
    @additional_attributes ||= (@contact.additional_attributes || {})
  end
end

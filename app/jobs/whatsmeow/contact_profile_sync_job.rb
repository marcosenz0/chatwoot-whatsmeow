class Whatsmeow::ContactProfileSyncJob < ApplicationJob
  self.queue_adapter = :sidekiq unless Rails.env.test?
  queue_as :low

  def perform(inbox_id = nil, source_ids = nil, previous_name = nil)
    @previous_name = previous_name.presence
    unless inbox_id
      Channel::Whatsmeow.where(status: 'connected').includes(:inbox).find_each do |channel|
        self.class.perform_later(channel.inbox.id) if channel.inbox
      end
      return
    end

    @inbox = Inbox.find_by(id: inbox_id, channel_type: 'Channel::Whatsmeow')
    return unless @inbox&.channel&.status == 'connected'

    links = @inbox.contact_inboxes
    links = links.where(source_id: source_ids) if source_ids
    contacts = @inbox.account.contacts.where(id: links.select(:contact_id)).preload(:contact_inboxes)
    contacts.find_in_batches(batch_size: 150) { |batch| sync_batch(batch) }
  end

  private

  def sync_batch(batch)
    peers = batch.index_by { |contact| peer_jid(contact) }
    peers.delete(nil)
    return if peers.empty?

    response = Whatsmeow::SessionClient.new(inbox: @inbox).lookup_contacts(peers.keys)
    response.fetch('contacts').each do |entry|
      jid = entry['input_jid']
      contact = peers[jid]
      next unless contact && entry['jid'] == jid

      sync_name(contact, entry, response['account_push_name'])
    end
  end

  def peer_jid(contact)
    links = contact.contact_inboxes
    return if links.any? { |link| link.inbox_id != @inbox.id }
    return if contact.additional_attributes&.dig('whatsmeow_group') || contact.phone_number.blank?

    jid = "#{contact.phone_number.delete_prefix('+')}@s.whatsapp.net"
    jid if links.any? { |link| link.source_id == jid }
  end

  def sync_name(contact, entry, owner)
    name = preferred_name(contact, entry, owner)
    return if name.blank? || name == contact.name

    previous_name = contact.name
    phone = contact.phone_number
    contact.with_lock do
      next if contact.name != previous_name || contact.phone_number != phone || peer_jid(contact).blank?

      attrs = contact.additional_attributes.to_h.merge('whatsmeow_synced_name' => name)
      contact.update!(name: name, additional_attributes: attrs)
    end
  rescue ActiveRecord::RecordInvalid => e
    Rails.logger.warn("Whatsmeow name sync failed for contact #{contact.id}: #{e.record.errors.attribute_names.join(',')}")
  end

  def preferred_name(contact, entry, owner)
    return if contact.name.present? && contact.additional_attributes&.dig('whatsmeow_manual_name') == contact.name

    previous = contact.additional_attributes&.dig('whatsmeow_synced_name')
    return if previous.present? && previous != contact.name

    saved = entry['full_name'].presence || entry['first_name'].presence
    return saved.strip if saved.present?

    public_name = entry['business_name'].presence || entry['push_name'].presence
    fallback = contact.name.blank? || contact.name == contact.phone_number || contact.name.end_with?('@lid', '@s.whatsapp.net')
    return public_name&.strip if previous || fallback || @previous_name == contact.name
    return unless owner.present? && owner == contact.name
    return public_name.strip if public_name.present?

    # An old linked-device echo could carry the owner's name instead of the recipient's.
    first = Message.where(inbox_id: @inbox.id, conversation_id: contact.conversations.select(:id),
                          message_type: %i[incoming outgoing]).order(:id).first
    contact.phone_number if first&.outgoing?
  end
end

require 'rails_helper'

RSpec.describe Whatsmeow::ContactProfileSyncJob do
  let(:inbox) { create(:channel_whatsmeow).inbox }
  let(:contact) { create(:contact, account: inbox.account, phone_number: '+15550001111', name: 'Owner') }
  let(:jid) { '15550001111@s.whatsapp.net' }
  let(:client) { instance_double(Whatsmeow::SessionClient) }
  let(:entry) { { 'input_jid' => jid, 'jid' => jid, 'push_name' => 'Peer' } }

  before do
    create(:contact_inbox, inbox: inbox, contact: contact, source_id: jid)
    allow(Whatsmeow::SessionClient).to receive(:new).with(inbox: inbox).and_return(client)
    allow(client).to receive(:lookup_contacts).with([jid]).and_return('contacts' => [entry], 'account_push_name' => 'Owner')
  end

  it 'repairs an echo, prefers a later phone rename and respects a manual edit' do
    described_class.perform_now(inbox.id)
    expect(contact.reload.name).to eq('Peer')
    entry['full_name'] = 'Address Book'
    described_class.perform_now(inbox.id, [jid])
    expect(contact.reload.name).to eq('Address Book')
    contact.update!(name: 'Manual')
    described_class.perform_now(inbox.id)
    expect(contact.reload.name).to eq('Manual')
  end

  it 'does not borrow a different identity or an unrelated inbox name' do
    entry['jid'] = '12223334444@s.whatsapp.net'
    entry['full_name'] = 'Unrelated'
    described_class.perform_now(inbox.id)
    expect(contact.reload.name).to eq('Owner')
    entry['jid'] = jid
    other = create(:channel_whatsmeow, account: inbox.account).inbox
    create(:contact_inbox, inbox: other, contact: contact, source_id: jid)
    described_class.perform_now(inbox.id)
    expect(contact.reload.name).to eq('Owner')
  end

  it 'does not delete a manual avatar on a privacy response' do
    contact.avatar.attach(io: StringIO.new('fixture'), filename: 'image.jpg', content_type: 'image/jpeg', identify: false)
    allow(client).to receive(:full_profile_photo).with(jid).and_return('photo_status' => 'hidden')
    Whatsmeow::ProfilePictureSyncJob.perform_now(contact.id, inbox.id, jid, force: true)
    expect(contact.reload.avatar).to be_attached
  end
end

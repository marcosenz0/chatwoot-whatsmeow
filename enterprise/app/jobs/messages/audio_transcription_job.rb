class Messages::AudioTranscriptionJob < ApplicationJob
  queue_as :low

  retry_on ActiveStorage::FileNotFoundError, wait: 2.seconds, attempts: 3

  def perform(_attachment_id)
    Rails.logger.info('[audio-transcription] Skipping automatic transcription job; audio processing is manual only')
  end
end

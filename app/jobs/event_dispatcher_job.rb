class EventDispatcherJob < ApplicationJob
  self.queue_adapter = :sidekiq if Rails.env.production?

  queue_as :critical

  def perform(event_name, timestamp, data)
    Rails.configuration.dispatcher.async_dispatcher.publish_event(event_name, timestamp, data)
  end
end

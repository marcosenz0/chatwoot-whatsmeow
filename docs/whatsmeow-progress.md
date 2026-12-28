# Whatsmeow Fork Progress

## Atualização de 28/12/2026

A principal, o MX e a MD receberam a lista por última mensagem pública, o horário único, os pontos animados de digitação e a tradução do cartão de anúncio. O processamento de eventos, webhooks e respostas em produção usa o Sidekiq. Consulte o [registro da troca gradual, da validação do funil e dos limites do vídeo](conversations-list-funnel-2026-12-28.md).

## Atualização de 19/12/2026

A principal, o MX e a MD receberam a recuperação de mensagens ao retomar a aba, a conferência da agenda e das fotos e as correções de Status e ligações. Consulte o [registro da publicação, validações e limites](whatsmeow-realtime-profiles-2026-12-19.md). As versões abaixo são históricas.

Atualização posterior em 02/10/2026: principal, MX e MD usam `fork-9fe40d2c82c7499696b42f945ca4afa6fcbb4704` nos seis serviços web/Sidekiq. Links nas descrições, nove membros na lateral e janela pesquisável com menu de contato/conversa foram publicados. Go e sessões preservados. Leia [whatsmeow-group-links-members-2026-10-02.md](whatsmeow-group-links-members-2026-10-02.md) para a validação atual e a limitação do código de segurança. As imagens abaixo registram a entrega anterior.

## Estado atual: correções de favoritas e grupos (02/10/2026)

Principal, MX e MD executam a imagem comum `fork-10280d21bc22b3f2be29d9de6135e1b92c5fdcf0` nos seis serviços web/Sidekiq, Chatwoot 4.18.0. Os três Go mantêm `whatsmeow-54aae63ad477bc6d5bf0077a091a1a9ac7c0efa2`, com configurações e sessões independentes. Imagens, migrações e saúde foram conferidas por destino. O Chatwoot oficial está fora do escopo.

O seletor extra de listas/favoritos de conversas e os temas foram removidos. Mensagens favoritas continuam sincronizadas; o salto destaca a mensagem com contorno suave. Dados do grupo têm ações compactas e descrição com Ler mais/Ler menos, inclusive sem permissão de edição. Português brasileiro incluído. A sessão pessoal MX permanece conectada. As três instâncias estão autorizadas, com implementação e validação inicial na principal.

Leia primeiro [whatsmeow-ui-corrections-2026-10-02.md](whatsmeow-ui-corrections-2026-10-02.md): imagens/digests, limpeza das preferências antigas, 104 testes JS e 330 Rails e validação visual. O [handoff de favoritas e grupos](whatsmeow-stars-groups-2026-10-01.md) preserva os backups e limites dos recursos; suas descrições anteriores de listas, temas e destaque verde foram substituídas. Checkpoints de setembro sobre escopo, imagens e desconexão pessoal são históricos.

This file records the important project context for future sessions. Do not add tokens, passwords, personal access keys, customer PII, or private phone/message contents here.

For the complete September 29 calls architecture, deployment map, tests, limitations, and resume checklist, see [whatsmeow-calls-handoff-2026-09-29.md](whatsmeow-calls-handoff-2026-09-29.md).

## Current Goal

Make the Chatwoot fork behave like official Chatwoot in the conversation UI while keeping the direct WhatsApp connection through `whatsmeow-service`.

Previous principal-only scope is historical; the latest request authorizes the common upgrade on all three custom instances, as recorded above.

## September 29 video, search and selector corrections: principal only (historical)

- Principal web/worker now use `calls-eeaf61d3149e465af71eac50f4805ce2acc6c6d9`; Go uses `bd474b7328d428b714faf3f20544f1df957d98e7`, deployed successfully at September 30 01:00:48 UTC. Both health endpoints returned HTTP 200. MX/MD remain unchanged.
- Calls search is a single rounded input, and explicit microphone/camera chevrons are visible in the published UI. Remote video carries per-frame orientation; the decoder requests recovery on errors/stalls and suppresses undecodable delta frames. A bounded RTP reorder buffer prevents normal network reordering from constantly resetting H264.
- With the phone screen locked, portrait was upright but landscape transition kept the same orientation. After the owner enabled automatic screen rotation, the final 2 min 49 s call correctly showed portrait, both landscape directions and return to portrait. Canvas dimensions followed 424 x 640 / 640 x 360. The owner confirmed continuous video with no perceived freezes. Final counters showed 2,478 complete frames, 644 reordered packets and one recovery, with no persistent IDR wait.
- The owner reported intelligible phone audio. Old MX logs show paired preaccept events consistent with the reproduced duplicate-offer/busy-rejection bug now fixed in the principal. The precise cause of every former linked-client rejection remains uncertain; MX's personal session stays disconnected. See the handoff for exact evidence and limits.

## September 29 calls continuation before video corrections (historical evidence)

- Principal web/worker use `calls-bfd636ad8b58e788e1f90108cdabd1f0651ea45a`, with confirmed successful deployments. Go `f242823347` for manual desktop decline passed CI and was deployed at 23:34:24 UTC; web/Go health returned HTTP 200. See the handoff for exact revisions and deployment evidence.
- Conversation call cards, Portuguese dates, device menus, window movement/resizing and local camera preview are visible. Incoming video lasted 5 min 46 s and 2 min 27 s. After competing linked sessions were removed, outgoing voice-to-video lasted 2 min 44 s and direct video lasted 1 min 50 s, answered by the agent in Windows without the phone. Distinct cameras rendered both ways; camera off/on, mute and device changes worked. Audio packets were decoded both ways; intelligibility was not independently heard.
- The implementation binds all offered relays for individual calls, orders camera signaling after acceptance and records answered duration separately from media readiness. It preserves voice-to-video history, starts the camera for an incoming video offer and releases capture on hangup. Ring timeout applies only before answer.
- MX's personal-number inbox was disconnected under the owner's specific authorization; Reject Calls was off. A second linked client still rejected before the owner removed other sessions. The outgoing tests then worked. The precise MX backend trigger is not proven; a busy/pending call-manager rejection is a hypothesis. Do not reconnect MX automatically or generalize this exception into authorization to deploy there.
- A manual Windows decline was incorrectly ignored when the phone was also ringing. `f242823347` honors a preaccepted device's decline even with an empty reason; it removes the earlier rejection delay. After deploy, the agent explicitly declined in Windows and Chatwoot immediately ended/recorded Ligacao recusada (20:35). The next call was answered in Windows, held for 1 min 1 s, ended from Chatwoot and recorded with duration (20:36). Local Go service tests/vet, all call-library subpackages and clean patch application passed.
- Remaining validation: audio intelligibility, links/calendar export and experimental participant invitation; broad PR CI is not fully green. MX/MD tests and publication require a later explicit request.

## September 29, 2026: initial calls revisions (historical evidence)

- Branch `codex/whatsmeow-voice-calls` adds voice and video buttons to eligible direct Whatsmeow conversations, a floating call panel with microphone and camera controls, a short-lived session token issued by Rails, and an authenticated Go WebSocket media bridge.
- The Go service uses pinned `meowcaller` and `hypermeow` revisions for call signaling and media, with the existing Status receipt patch adapted to the fork. The call listener is separate on port `8081` and disabled until `WHATSMEOW_CALLS_ENABLED=true` is configured. Each custom instance needs a `/calls` route on its own Chatwoot HTTPS host and matching origin setting; see `docs/whatsmeow-installation.md`.
- The same Chatwoot call image `ghcr.io/marcosenz0/chatwoot-whatsmeow:calls-2da34374b58ffcabce53c2914b44cd410b152fc2` was deployed to the principal, MX, and MD web/Sidekiq pairs. All six deployments showed success in EasyPanel. The matching Go branch `codex/whatsmeow-voice-calls` was deployed to `whatsmeow-staging`, `whatsmeow-mx`, and `whatsmeow-md`, each with its own call listener, origin, session store, and `/calls` route. All three Chatwoot `/health` endpoints returned HTTP 200 after startup; all three call routes returned 403 without Origin and 401 with their matching Origin but no token.
- A real inbound voice call from the owner's WhatsApp Desktop to the principal Pocobusinecl inbox was answered in Chatwoot without phone interaction. Chatwoot moved from Incoming to Connected, the Windows call timer advanced, the browser microphone mute control toggled, and ending from Chatwoot closed the Windows call window. A prior outbound voice call from Chatwoot was also accepted in WhatsApp Desktop and ended successfully. These observations verify signaling and call controls; intelligible two-way audio was not independently measured.
- The call UI now has Portuguese microphone, speaker/output and camera menus with live device switching. A real outbound voice call from Chatwoot was answered in WhatsApp Desktop and reached `Em ligação`; current Go logs showed the first browser microphone packet, first RTP sent to the relay, first RTP decoded from the relay and first decoded remote audio frame. This establishes packet flow in both directions, but intelligible audio was not independently heard. Later redials were immediately rejected by the WhatsApp peer; their history correctly says `Ligação recusada`.
- Go unit tests/build, Ruby syntax, Vue compilation/formatting, frontend CI checks, and canary publishing passed for prior revisions. Repository-wide Ruby lint and several backend shards still report failures; review each run before attributing them. The PC **does have a camera** (including a C922 webcam); the earlier assertion that it did not was incorrect. The latest video test remained in `Conectando` while awaiting camera capture, so video transmission and upgrading voice to video remain unverified. The browser video path was changed from `MediaStreamTrackProcessor` to `VideoFrame` capture in `07ff304571`; the late media cancellation bug was fixed in `2da34374b5`. The pinned call library describes video as experimental. Keep the PR in draft until two-way audio intelligibility and video are verified.

## September 28, 2026: Third Fork Instance (MD)

- Added `https://chatwootmd.marcoswt.com.br` as the third custom Chatwoot fork instance in Easypanel project `marcos-apps`, alongside the principal and MX instances. Hostinger DNS points the MD hostname to the Easypanel VPS, and the HTTPS proxy routes only to `chatwoot-md:3000`.
- MD services are `chatwoot-md`, `chatwoot-md-sidekiq`, `chatwoot-md-db`, `chatwoot-md-redis`, and `whatsmeow-md`. The MD database, Redis, application keys, Whatsmeow shared secret, WhatsApp sessions, and domain are separate from the principal and MX instances. Sidekiq and Go have no public domain.
- Web and Sidekiq use the same pinned fork image as MX: `ghcr.io/marcosenz0/chatwoot-whatsmeow@sha256:e421766a9452075212afb2df7aa37804afc76162789ec94de8d6188821f27eb7`. The MD Go service builds from `marcosenz0/chatwoot-whatsmeow` branch `develop`, directory `/whatsmeow-service`.
- The initial web boot using `db:migrate` failed on the legacy `AddCachedLabelsList` migration against a new database. The current schema and seeds were loaded once into the new MD database; the permanent web boot now runs `db:chatwoot_prepare` before Puma. Do not run `db:schema:load` again after user data exists.
- Validation: MD web `/health` returned HTTP 200 with `{"status":"woot"}`, the root URL opened the first administrator onboarding page, Sidekiq started and processed a scheduled job, and the Go container returned `{"status":"healthy"}` from its internal `/health`. The principal and MX web health endpoints also returned HTTP 200 during this deployment.
- The MD database has not yet had its first administrator created, and WhatsApp inbox pairing has not been performed. Complete the onboarding form in the live MD page, then create and pair a WhatsApp Direct inbox before testing real messages.

## Implemented Integration

- `Channel::Whatsmeow` exists as a Chatwoot inbox type and is routed through `SendReplyJob`.
- The Go `whatsmeow-service` owns the WhatsApp session, QR pairing, status checks, disconnects, incoming events, outgoing sends, receipts, group metadata, and profile picture lookup.
- The inbox configuration tab exposes connection status, QR generation, disconnect/connect controls, and persistence for Whatsmeow settings.
- Read/delivered receipts are synced from WhatsApp into Chatwoot message status where available.
- Groups are represented as one Chatwoot conversation per WhatsApp group JID, with the group participant stored on each message through `content_attributes`.
- Contact and group profile pictures are fetched from WhatsApp and synced into Chatwoot contacts when available.

## Latest Fixes Implemented

- Incoming WhatsApp media should no longer be discarded when there is no text caption.
- Stickers, images, videos, audio, and documents are downloaded by `whatsmeow-service`, sent to Rails as base64 attachments, and saved as real Chatwoot `Attachment` records.
- Outgoing Chatwoot attachments are sent from Rails to `whatsmeow-service`, uploaded to WhatsApp, and dispatched as media messages.
- The conversation composer treats `Channel::Whatsmeow` as WhatsApp-compatible, so the official file upload and audio recorder controls can appear.
- The missing message signature warning is hidden for Whatsmeow conversations, since the operator does not want to configure a profile signature for this channel.

## Latest Staging Validation

- Chatwoot fork primary URL `https://chatwoot.marcoswt.com.br` returned HTTP 200.
- Legacy alias `https://staging-crm.marcoswt.com.br` returned HTTP 200 and remains attached as a safe fallback.
- Whatsmeow API health returned healthy.
- Inbox 12 returned Whatsmeow status connected.
- A synthetic media-only Whatsmeow webhook created a Chatwoot message with one image attachment, proving that non-text media payloads are no longer dropped before Rails.
- The synthetic validation conversation was resolved after the check to avoid leaving a test conversation open.

## June 2026 Domain Migration

- The Chatwoot fork/staging web service is now the primary app at `https://chatwoot.marcoswt.com.br`.
- The official upstream Chatwoot instance was moved to `https://chatwootoficial.marcoswt.com.br`.
- Easypanel domains were moved so `chatwoot.marcoswt.com.br` and `www.chatwoot.marcoswt.com.br` route to `chatwoot-staging`, while `chatwootoficial.marcoswt.com.br` and `www.chatwootoficial.marcoswt.com.br` route to the official `chatwoot` service.
- The old staging domain `staging-crm.marcoswt.com.br` remains on `chatwoot-staging` as an alias.
- `FRONTEND_URL` was updated for `chatwoot`, `chatwoot-sidekiq`, and `chatwoot-staging`; all affected services were redeployed.
- The official `chatwoot` web app needed an explicit Rails server command in Easypanel after redeploy because an empty command produced HTTP 502 on the new domain.

## June 2026 Regression Fix

- The Whatsmeow configuration page briefly rendered blank because `Channel::Whatsmeow` was added to the generic WhatsApp helper and the settings page matched the official WhatsApp Cloud block first. The Whatsmeow configuration block now renders before the official WhatsApp block.
- Outgoing Chatwoot messages were failing with `Net::ReadTimeout` while waiting for `whatsmeow-service`; the Rails session client timeout was increased and can be overridden with `WHATSMEOW_SERVICE_TIMEOUT`.
- The Go send endpoint now wraps upload/send work in a 60 second context so slow WhatsApp acknowledgements do not leave HTTP requests hanging indefinitely.
- Chatwoot-recorded MP3 audio is no longer sent as WhatsApp push-to-talk. Only OGG/Opus audio is marked as PTT; MP3 is sent as normal audio so WhatsApp clients can play it correctly.
- Staging validation after deploy: Chatwoot returned HTTP 200, Whatsmeow API returned healthy, inbox 12 returned connected, a real API-created outbound text message in conversation 13 reached `delivered` with no external error, and a real MP3 audio attachment message also reached `delivered` with no external error.

## June 2026 Group / Voice Note Hardening

- `SendOnWhatsmeowService` now sends only real outgoing agent messages. Activity/system messages such as assignment notices must not be delivered to WhatsApp.
- Group conversations are isolated by `contact_inbox_id`, not just `contact_id`, so a contact that appears in a group and in a direct chat cannot route private replies into the group conversation.
- Group sends prefer the WhatsApp group JID (`@g.us`) from `contact_inbox.source_id`; the contact phone/name is no longer allowed to override the group target.
- Group contacts are kept phone-less and group participant metadata is removed from group profiles when future group events refresh them.
- Chatwoot-recorded audio is marked with `whatsmeow_recorded_audio`; `whatsmeow-service` transcodes recorded audio to OGG/Opus via `ffmpeg` and sends it as WhatsApp PTT/voice note. Uploaded audio files remain normal audio attachments.
- Voice notes must include the exact `audio/ogg; codecs=opus` mimetype, a duration, and a 64-byte waveform. Some WhatsApp clients acknowledge PTT media without rendering it when those fields are missing.
- Outgoing text bodies are stripped before sending to WhatsApp to avoid oversized WhatsApp bubbles caused by trailing newlines.
- Incoming display names prefer the names cached in the connected WhatsApp account through whatsmeow's contact store, then fall back to push name or phone.

## June 2026 Group Member Actions

- Group participant names in Whatsmeow group messages now open a compact click menu with actions to start/open a private WhatsApp conversation or copy the participant contact. The action only creates/opens the internal Chatwoot conversation; it must not send a WhatsApp message by itself.
- Rails exposes `whatsmeow_direct_conversation` to find or create a direct conversation for a group participant inside the same Whatsmeow inbox, while keeping the group `contact_inbox_id` isolated. It returns the Chatwoot `display_id` because the frontend conversation route uses display IDs, not database IDs.
- Direct conversation creation now isolates any mistakenly reused group contact before opening the private chat, clears the stale phone from the group profile, and moves empty direct conversations to the cleaned direct contact.
- `whatsmeow-service` exposes group members for a connected session through `GetGroupInfo`, sorted with owners/admins first, then saved contacts, then the remaining members by name.
- The contact sidebar shows a group members button for Whatsmeow group contacts. The modal lists members with avatars, total member/admin counts, concise owner/admin badges, search, refresh, and a private-message action.

## June 2026 Group Member Polish / Sticker Fallback

- Group member actions now carry the participant LID JID when WhatsApp provides one. Rails stores that alternate JID on the direct contact and `SendOnWhatsmeowService` can retry a 403 send against the alternate participant JID instead of only the phone JID.
- The group members button no longer depends only on contact-level attributes. It can infer the Whatsmeow group JID from the selected conversation's recent message attributes, which keeps the button visible across group conversations whose contact panel payload is stale.
- The group members modal resets its state when switching groups, keeps the refresh control away from the modal close button, and uses logical input padding so the search icon does not overlap the placeholder.
- Group member profile pictures are fetched live only for smaller groups; larger groups use cached pictures to avoid timing out while listing hundreds of members.
- Incoming stickers still try the full media download first. If WhatsApp refuses or expires the download but includes a PNG thumbnail, the service now sends that thumbnail to Chatwoot as an image attachment instead of dropping the sticker entirely.

## June 2026 QR Pairing / Inbox Creation Fix

- New Whatsmeow inbox creation sends `force_new` to the Rails session endpoint, and Rails forwards it to `whatsmeow-service`.
- `whatsmeow-service` no longer uses `GetFirstDevice()` when starting a QR pairing session. A newly created inbox gets a fresh device store, so it cannot inherit a previously paired phone from another inbox.
- The session creation endpoint now reports `connected` only when whatsmeow is both connected and logged in. A websocket connection waiting for QR scan returns `pairing` or `connecting` instead of prematurely advancing the Chatwoot setup wizard.
- The Whatsmeow channel card is first in the inbox channel picker, and the pt-BR inbox creation strings now include the WhatsApp Direct form, QR state, Brazilian phone placeholder, and channel labels.

## June 2026 Multi-Inbox Pairing / Disconnect Fix

- Whatsmeow inbox creation no longer asks for a manual WhatsApp number. The setup form only collects the inbox name and then generates a QR Code.
- `Channel::Whatsmeow#phone_number` is now optional during creation; after pairing, the real phone is saved from the connected device JID returned by `whatsmeow-service`.
- The Whatsmeow settings title no longer appends the phone number, avoiding stale or manually typed values in the inbox header.
- Disconnect now removes client mappings and calls whatsmeow outside the global client mutex, then marks the matching phone channels disconnected. This prevents the UI from timing out while disconnecting.
- Group conversation creation now runs under a contact lock and reuses the open group conversation by group contact, avoiding duplicate open conversations when history/webhook events arrive in parallel.

## June 2026 Contacts / Group Audio Fix

- Incoming Whatsmeow audio MIME values are normalized before saving attachments. `audio/opus` becomes `audio/ogg`, filenames use `.ogg`, and codec parameters are stripped so group voice notes can render in the browser like direct voice notes.
- Group participant resolution now compares the event sender against group metadata. It prefers saved/contact display names, then push names or real phone numbers, and only falls back to technical JIDs such as `@lid` when no friendlier value is available.
- `Contacts::ContactableInboxesService` includes connected `Channel::Whatsmeow` inboxes, allowing the Contacts page "send message" flow to start a private conversation through a selected Whatsmeow instance.
- The Contacts list default name sort now ranks human names first, then phone numbers, then technical WhatsApp identifiers, keeping `@lid` contacts lower in the list.
- Contact cards include a per-contact send action that opens a Whatsmeow-compatible inbox selector and creates/opens an empty Chatwoot conversation without sending a WhatsApp message automatically.
- Whatsmeow inbox list labels now use the localized channel name (`WhatsApp Direto` in pt-BR) instead of the missing `INBOX_MGMT.CHANNELS.undefined` key.

## June 2026 Profile Picture Refresh

- `whatsmeow-service` exposes `GET /sessions/:channel_id/profile_picture` to fetch a profile picture URL for a WhatsApp JID on demand, with optional forced refresh to bypass the in-memory cache.
- Rails uses `Whatsmeow::ProfilePictureSyncJob` to refresh missing or stale WhatsApp avatars asynchronously. The job prefers real phone JIDs and group JIDs before falling back to alternate/LID identifiers.
- Incoming messages and private conversations opened from group participants now enqueue profile picture refresh when the webhook payload does not already include an avatar URL.
- Group contacts without avatars can retry profile picture lookup on new group activity instead of being blocked by the 24-hour Rails check; blank WhatsApp lookups remain throttled by the Go service cache.
- `Avatar::AvatarFromUrlJob` accepts `force: true` for Whatsmeow refreshes so a changed WhatsApp photo can replace a previously attached avatar instead of being blocked by URL hash/rate-limit metadata.
- `bundle exec rails whatsmeow:sync_profile_pictures FORCE=true` backfills all Whatsmeow inbox contacts so old conversations and the Contacts page can receive updated profile photos too. In staging, where the ActiveJob adapter is `async`, the task runs inline; use `INLINE=true` to force the same behavior elsewhere.

## June 2026 Groups Directory

- The Contacts area now has a Groups tab for Whatsmeow inboxes. It lists groups directly from the connected WhatsApp session via `GetJoinedGroups`, instead of only showing group conversations Chatwoot already knows.
- The Groups tab can show a specific Whatsmeow inbox or all Whatsmeow inboxes together, supports group search, and can open/create the Chatwoot group conversation without sending any WhatsApp message automatically.
- The same `ignore_groups` inbox setting is exposed as a quick toggle in the Groups tab when a specific instance is selected, so group receiving can be enabled or disabled without opening the inbox configuration page.

## July 2026 Group Invite Links

- Whatsmeow message bubbles intercept `chat.whatsapp.com/...` links and open an in-Chatwoot invite preview modal instead of navigating to WhatsApp Web/Desktop.
- Rails exposes `whatsmeow_group_invite` for invite preview/join, and `whatsmeow-service` maps it to whatsmeow's `GetGroupInfoFromLink` and `JoinGroupWithLink`.
- After a successful join, Rails immediately creates/opens the Chatwoot group conversation through `Whatsmeow::GroupConversationBuilder`, so the group can appear in Chatwoot without waiting for the first incoming message.

## June 2026 WhatsApp Reactions

- `whatsmeow-service` now exposes `POST /messages/reaction`, using `Client.BuildReaction` to send real WhatsApp emoji reactions against an existing WhatsApp message ID.
- Incoming WhatsApp reaction events are forwarded to Rails as `event: reaction`, then persisted on the original Chatwoot message through `content_attributes.whatsmeow_reactions`.
- Chatwoot message bubbles for `Channel::Whatsmeow` show a hover reaction button, a compact quick-reaction picker, a small expanded emoji grid, and a reaction row in the right-click context menu.
- Reacted messages render the selected emoji below the message bubble in the conversation view. Blank WhatsApp reaction events remove the stored reaction instead of showing an empty marker.

## June 2026 Reactions / Quoted Replies Hardening

- The hover emoji button and right-click context menu now share the same reaction flow. Context-menu reactions fire on mouse down so the menu close/blur does not swallow the selected emoji.
- Clicking the same emoji already used by the current Chatwoot user sends `emoji: ""`, which removes that reaction locally and through WhatsApp. Rails and `whatsmeow-service` both preserve the empty emoji value for this removal contract.
- Reaction badges below message bubbles now open a compact popover showing who reacted. The current user's row shows a removal hint and can remove the reaction directly.
- Chatwoot replies sent through Whatsmeow now include a `quoted` payload. The Go service converts it into WhatsApp `ContextInfo`, so WhatsApp renders the real reply box instead of receiving a plain message.
- Incoming WhatsApp quoted replies now forward the quoted message ID, participant, content, and file type to Rails. Rails stores `in_reply_to_external_id` plus `content_attributes.whatsmeow_quoted_message`, and the message bubble shows a fallback preview even when the original message is not loaded in the current Chatwoot page.
- `Messages::InReplyToMessageBuilder` preserves external quoted message IDs when the original local message cannot be found, keeping old or unloaded WhatsApp replies linkable for future processing.

## June 2026 Message Deletes

- Incoming WhatsApp revoke/delete events are now forwarded by `whatsmeow-service` as `event: delete` and mark the matching Chatwoot message by `source_id`.
- Chatwoot keeps the original message content and attachments visible when a message is marked deleted, then shows a compact deleted indicator inside the bubble instead of replacing the text with a deleted-message placeholder.
- The message context menu exposes "Delete for everyone" for sent Whatsmeow messages that already have a WhatsApp `source_id`. Rails sends the revoke request to `whatsmeow-service`, which uses whatsmeow's native `BuildRevoke`.
- The existing local "Delete" action now only marks the message as deleted in Chatwoot and preserves the content, matching the operator's preference to keep a local audit trail.
- Local deletes are labelled "deleted by me" in the bubble so they are visually distinct from WhatsApp revoke/delete events initiated by the contact. A second context-menu action can permanently remove that locally deleted message from Chatwoot.

## June 2026 Message Edits

- Incoming WhatsApp edit events from whatsmeow are intercepted before normal message import and forwarded to Rails as `event: edit`, preserving the original WhatsApp `message_id`.
- Realtime WhatsApp Web edits can arrive as a normal message stanza with `Info.Edit = "1"` and the original message ID instead of the edited protocol wrapper, so `whatsmeow-service` treats that flag as an edit before the duplicate-message guard runs.
- Protocol edit events must prefer `ProtocolMessage.key.id` over the outer event ID when selecting the Chatwoot `source_id`; otherwise Rails can receive a valid edit webhook but look up the wrong message.
- Rails also treats an incoming Whatsmeow message with an already imported `source_id` and different text content as an edit fallback, which covers WhatsApp edit stanzas that arrive looking like ordinary duplicate messages.
- Rails updates the matching Chatwoot message by `source_id`, stores the first message body in `content_attributes.whatsmeow_original_content`, stores the latest edited body in `whatsmeow_edited_content`, and keeps the message content synced to the latest version for previews/search.
- The Chatwoot text bubble renders edited Whatsmeow messages as one message with the original version and the edited version together. Long edited histories are collapsed behind "show more/show less" controls.

## July 2026 Clickable Phone Numbers

- Whatsmeow text bubbles linkify phone-like numbers inside received/sent message text and open a compact action menu.
- The menu checks the connected Whatsmeow session through `GET /sessions/:channel_id/check_number`.
- WhatsApp-registered numbers can open a direct Chatwoot conversation, while all detected numbers can be copied.
- Brazilian local DDD numbers without country code are normalized to `+55` before the check and before direct-conversation creation.

## July 2026 LID Contact Reconciliation

- Direct messages and history sync now resolve WhatsApp LID identities through whatsmeow's persisted PN/LID mapping before creating Chatwoot contacts.
- Phone and LID source IDs are attached to one canonical contact. Existing duplicate contacts are merged while human names are preserved and technical names are replaced by the confirmed E.164 phone number.
- Duplicate non-resolved conversations for the same identity and Whatsmeow inbox are consolidated into the phone-backed conversation. Resolved conversations remain available in the previous-conversations panel.
- `bundle exec rails whatsmeow:reconcile_contact_identities ACCOUNT_ID=<id>` previews existing LID reconciliation; add `APPLY=true` to persist it.
- Opening the contact sidebar or its accordion sections no longer resets and reloads the full conversation list.

## July 2026 Direct-Message Identity Incident Hotfix

- Direct-message identity is now resolved as the external peer by direction. Incoming events use sender addresses; outgoing echoes use recipient/chat addresses and `DeviceSentMeta.DestinationJID`. The connected account's own PN/LID is never published as a contact alias.
- The Go webhook exposes explicit `contact_jid`, `contact_alt_jid`, `contact_phone`, and peer-only `contact_lid_jid` fields. Rails uses this contract instead of mixing raw sender, chat, and recipient fields.
- Rails only permits the canonical PN and an explicit peer LID from the new contract to participate in contact reconciliation. Raw legacy LIDs, unknown JID servers, conflicting phones, and the connected account's identity are rejected.
- Every direct send, reaction, edit, and revoke uses the selected conversation's `contact_inbox.source_id` as its authoritative destination. Contact-level phone/name/participant attributes cannot override it; invalid sources fail closed.
- The whatsmeow dependency is pinned at `v0.0.0-20260525144132-563bcaa0f632`, which removes stale inverse PN/LID cache entries when mappings change.
- The incident repair task is dry-run by default and splits an explicitly selected corrupted root contact across all account Whatsmeow inboxes. It preserves conversations/messages, realigns incoming senders, quarantines unverified aliases, refreshes names/avatars, and writes a restricted JSON snapshot before applying.
- Click-to-WhatsApp ad metadata is stored separately in `content_attributes.whatsmeow_ad`; it never participates in contact identity. The first attributed lead message renders a compact ad card with source, image/video thumbnail, copy, and an external details link when WhatsApp provides them.
- Session mutations and sensitive whatsmeow routes require the configured internal token and fail closed when it is absent. `/health`, session status, number checks, and profile-picture lookup stay public for existing monitoring and documented automations.

## July 2026 WhatsApp Status

- The conversation sidebar now has a Status workspace for each connected `Channel::Whatsmeow` inbox, with own Status publishing and the active updates WhatsApp delivers for that session.
- The Status workspace defaults to an all-inboxes view, shows each session's connection badge, and offers a Chatwoot-style inbox picker plus quick per-inbox Status toggles in the three-dot menu.
- Publishing from the all-inboxes view can target every connected inbox or a selected subset. The browser uploads once, receives `202 Accepted`, closes the composer, and leaves the durable publication sequence to Sidekiq.
- Incoming Status payloads are rejected by the normal message importer even if a webhook arrives with a generic message event, preventing `status@broadcast` from creating contacts or conversations outside the Status workspace.
- Text Status supports the WhatsApp background/font metadata; image, video, and recorded-audio Status use Active Storage and expire after 24 hours. An hourly housekeeping job removes expired records and media.
- The full-screen viewer advances text/images after five seconds, follows the real video duration, and continues through every update and contact with keyboard and pointer navigation.
- Opening an incoming Status creates a per-agent local view immediately and sends the WhatsApp read receipt asynchronously, so a disconnected whatsmeow service does not block the viewer.
- Realtime `status@broadcast` messages and `StatusV3Messages` history snapshots bypass normal conversation/group creation. Status revokes delete the matching Status record.
- Status recipients are scoped to the contacts associated with the publishing inbox. Account-wide contact synchronization was removed because whatsmeow derives Status broadcast participants from its local contact store, making a global sync expand every inbox's broadcast unexpectedly.
- Before each Status publish, account-managed contact names are cleared from that session in one local batch and only the selected inbox's audience is restored. This prevents contacts injected by an older global sync from remaining eligible recipients.
- Multi-inbox Status publishing is persisted per destination as `queued`, `processing`, `published`, or `failed`. Distributed Redis mutexes cover the full remote request, enforce a 15-second account interval and a 60-second cooldown per physical WhatsApp session, and deduplicate inbox aliases that share the same phone.
- Every physical delivery receives a stable WhatsApp message ID before it is sent. Automatic and manual retries reuse that ID, and the Rails client never retries a mutation through another service alias after a response or ambiguous read failure.
- A minute-level recovery job resumes due queued deliveries and safely retries processing records abandoned beyond the full Status timeout, so a web restart, enqueue interruption, or worker crash cannot leave a publication permanently stuck.
- Contact storage influences outgoing Status recipients only. It cannot force another account to send its Status to this session; incoming visibility remains controlled by WhatsApp delivery and the other person's privacy/contact relationship.
- Set the same `WHATSMEOW_SHARED_SECRET` on Chatwoot and whatsmeow-service to authenticate Status API calls and callback webhooks.
- Status updates now separate unseen updates from the `Vistos`/Seen section. The permanent action beside `Meu status` keeps publishing additional updates available after the first one.
- The Status viewer supports text replies, emoji reactions, saved stickers, audio mute/unmute, and the native WhatsApp Status context needed for the reply to appear in the contact's direct chat.
- Read/played receipts for Status published from this account are stored as per-contact viewers and exposed through the viewer count/list in the Status viewer. Outgoing rows and stable source IDs exist before the send, preventing a fast receipt from being discarded before persistence. A status viewer never creates a Chatwoot conversation.
- Status receipt classification now accepts both read and played protocol variants, resolves LID participants, and confirms the Status source ID belongs to the inbox before recording a viewer. This avoids counting this account's own reads of somebody else's Status while keeping valid external views.
- Live read/played receipts are checked against persisted outgoing Status IDs even when WhatsApp does not label the receipt chat as `status@broadcast`; Rails remains the final inbox/source-ID authority before a viewer is stored.
- The pinned whatsmeow module receives a build-time compatibility patch for Status receipts addressed from the account's own JID to `status@broadcast`: the real viewer in the `participant` attribute is preserved instead of being mistaken for the current account.
- `StatusV3Messages` history sync now restores viewers from WhatsApp's embedded `UserReceipt` records for own Status updates, so views already visible on the phone can be recovered idempotently after reconnect/history sync.
- Whatsmeow callback delivery retries transient connection, timeout, rate-limit, and server failures with a short exponential backoff, preventing a brief Chatwoot restart from permanently losing a Status view event.
- The Status three-dot menu can independently hide or show this inbox's outgoing view confirmations. It defaults to showing them; when hidden, Chatwoot still records the operator's local view but does not ask WhatsApp to send the receipt.
- WhatsApp replies to an active own Status now retain a Status reference in the direct conversation. The message bubble displays a clickable media/text preview that reopens the original Status context instead of showing an ambiguous generic quoted message.
- Received video Status media now keeps normalized video MIME metadata and a compact JPEG thumbnail. The viewer uses that thumbnail (or one lightweight frame capture for older records) for the stronger blurred media backdrop without starting a second foreground video decode.
- The Status settings menu groups each WhatsApp inbox in its own expandable card. Status reception and outgoing view-confirmation controls stay inside that inbox instead of rendering as overlapping flat rows.
- Multi-inbox publications now share a publication identifier. The own-Status viewer totals views across the matching publication, shows the originating inbox on every viewer row, and offers an inbox filter from the viewer panel's three-dot menu.
- Viewer identity storage and API counts collapse matching contact, phone, PN-JID, and LID receipts for the same Status, preventing multi-device identity variants from inflating the count.
- The own-Status view counter and viewer panel use an opaque high-contrast surface, keeping the controls and names readable over white or otherwise bright Status media.
- Each own-Status viewer row displays the viewer's phone number beside their name, using the linked contact phone as a fallback when the receipt does not carry one.
- Own Status publications are grouped by publication instead of mixing every inbox copy into the viewer sequence. The viewer exposes inbox chips to switch copies without leaving the screen.
- `Meu status` opens a Portuguese publication manager with previews, live per-inbox queue states, view totals, retry controls for failed destinations, open controls, and two-step remote deletion. Closing a Status opened from this manager returns to the manager instead of the empty Status workspace.
- The `Meu status` card always opens the publication manager; only its separate blue plus button opens the composer. Statuses from another connected inbox owned by the same account are recovered as own publications when the original local outgoing record is unavailable, with duplicate mirrors collapsed by WhatsApp source ID.
- Brazilian viewer phone numbers are formatted as `+55 DD XXXX-XXXX` or `+55 DD XXXXX-XXXX` for easier reading.

## July 2026 Conversation Search

- Conversation list headers now include a search action before filter, sort, and layout controls. It performs a debounced server-side lookup across accessible conversations by partial contact name, email, phone number, or identifier, including old and resolved conversations that are not loaded in the current list page.

## July 2026 Official WhatsApp Cloud Studio

- The official `Channel::Whatsapp` Cloud API inbox has a Portuguese Studio for synchronized Meta templates, visual customer journeys, consent-based broadcasts, delivery summaries, and Brazilian cost estimates. The interface filters strictly to `provider: whatsapp_cloud`; Whatsmeow inboxes and services are unchanged.
- Template creation supports text headers, numbered body variables with Meta review examples, footers, quick replies, static website buttons, and phone buttons. Specialized authentication/native Meta Flow templates remain visible but disabled where the Studio cannot build their required payload safely.
- Journeys can be saved while incomplete, but publication validates the graph, trigger, customer-service window mode, approved synchronized template, media header, named or numbered values, URL/copy-code/quick-reply parameters, branches, reachability, and cycles.
- Outgoing journey and campaign processing now waits for a provider message ID or delivery status instead of treating local message creation as Meta acceptance. Failed sends remain failed, and paused or replaced journeys cancel unfinished runs.
- Official Cloud media webhook failures that are safe to retry now roll back message deduplication and retry instead of permanently creating an attachment-less message. Cloud webhooks fail closed on missing or invalid Meta signatures; 360dialog behavior is unchanged.
- Composer recordings for official Cloud inboxes are remuxed to OGG/Opus and sent with Meta's voice-note flag. Uploaded audio remains a regular audio attachment.

## August 2026 Typing Indicators

- Agent `conversation.typing_on` and `conversation.typing_off` events are forwarded asynchronously to the internal whatsmeow service, which sends WhatsApp `composing` and `paused` chat presence without blocking the Chatwoot composer.
- Incoming WhatsApp `ChatPresence` events are mapped to the existing Chatwoot conversation and contact, then broadcast through Chatwoot's native typing websocket events. Contact events are never echoed back to WhatsApp.
- The Whatsmeow instance behavior settings include `typing_enabled`, enabled by default. Disabling it stops both outgoing and incoming typing indicators for that inbox.
- WhatsApp requires the linked session to advertise available presence before it delivers chat-state events. The service maintains that presence while typing indicators are enabled, and the configuration description makes this behavior explicit.
- Successful outgoing messages explicitly send `paused`, ensuring the WhatsApp typing indicator disappears as soon as the message is delivered to the service.
- Incoming messages now clear the contact typing state immediately in the realtime client and emit an authoritative `paused` event from the Whatsmeow webhook. The 30-second safety timeout is no longer visible after the contact sends a message.
- Incoming presence resolution includes the canonical phone JID from the whatsmeow contact contract. This keeps PN/LID aliases from returning a successful webhook without locating the matching Chatwoot conversation.
- Presence resolution checks every matching phone/LID `ContactInbox` before selecting the newest active conversation. An orphan alias can no longer hide the canonical contact inbox that owns the conversation.
- Text and audio presence are transported separately. WhatsApp audio presence renders as `gravando áudio` in the open conversation and conversation list, while the Chatwoot recorder sends WhatsApp's native audio composing/paused presence.
- Conversation cards react to the same realtime presence store as the open conversation, so `digitando` and `gravando áudio` are visible even before the operator opens that chat. Existing presence records update when a contact switches from text to audio.
- The internal `/typing` route is protected by `WHATSMEOW_SHARED_SECRET`. Future n8n typing simulation should call Chatwoot's authenticated conversation typing endpoint rather than exposing this internal route.
- Unavailable Status reply previews load silently inside conversations. The unavailable alert is shown only when an operator explicitly tries to open the missing or expired Status.

## August 2026 Uploaded Voice Notes

- Audio selected through drag-and-drop or the attachment picker is identified with an audio icon in the composer. Whatsmeow conversations expose a microphone toggle that lets the operator choose between a regular audio file and a WhatsApp recorded voice note.
- The toggle is a visually distinct outlined/solid button labeled `Arquivo` or `Gravado`, with a Portuguese explanatory tooltip. It recognizes the original upload metadata or filename extension, including MP3 direct uploads whose stored blob reports a generic MIME type.
- The recorded-audio selection is transported through `whatsmeow_recorded_audio`; the existing Go media path converts it to OGG/Opus, adds duration/waveform metadata, and sends it as PTT.
- Whatsmeow attachments enqueue `SendReplyJob` immediately instead of entering Sidekiq's scheduled set. This removes the attachment-only scheduling bottleneck that could turn the intended two-second wait into several minutes on staging.
- If the Sidekiq container cannot read an attachment from its local Active Storage disk, Whatsmeow retrieves the same signed file through the web service before dispatching it. Transient `404 Not Found` responses are retried with a short bounded backoff while the blob becomes available. This keeps both regular audio files and recorded PTT voice notes reliable without giving up immediate queueing when web and worker storage are not mounted together.

## Product Decisions

- Do not add NATS until message correctness is stable. The current media loss was caused by the Go event handler discarding non-text messages before Rails, not by queue backpressure.
- Chatwoot already uses its own realtime/websocket pipeline after messages are created. The right first fix is to create proper messages and attachments; a separate websocket layer inside whatsmeow can be considered later only if realtime delivery remains unreliable.
- Keep groups enabled when `ignore_groups` is off. If group messages should be hidden, use the inbox setting instead of hardcoding the behavior.
- Keep newsletters filtered when `ignore_newsletters` is on.

## Validation Checklist

- Audio message UI now uses a WhatsApp-like compact player. Recorded/voice-note audio shows sender avatar, waveform bars, and a playback speed pill only while playing; uploaded audio files show a headphones icon and a flat progress line.
- Incoming WhatsApp audio metadata now preserves PTT, duration, and waveform from `whatsmeow-service`, allowing received voice notes to render differently from normal audio files.
- Incoming audio downloads now reject partial file-length/hash warning payloads instead of saving truncated clips; complete audio files are probed with `ffprobe` so Chatwoot stores the real duration from the downloaded media.
- The audio player preloads browser metadata, falls back to stored duration when needed, and keeps the waveform row visually aligned with the play control.
- Audio bubbles render the message timestamp/status inside the player chip, resample low-detail waveforms to a consistent visual width, and hint OGG/Opus sources as `audio/ogg; codecs=opus` for better playback of older saved attachments.
- Audio playback now uses the attachment URL directly on the `<audio>` element again, avoiding strict MIME hints that can block browser playback when saved audio metadata does not exactly match the file. Voice-note waveforms are regenerated client-side from the decoded audio buffer when possible, so visible bars better reflect speech/silence instead of using a generic pattern.

- Send and receive direct text messages.
- Send and receive group text messages.
- Receive stickers, images, audio/voice notes, videos, and documents.
- Send an image/file/audio from Chatwoot and confirm it arrives in WhatsApp.
- Confirm group media lands in the group conversation, not in a separate per-participant conversation.
- Confirm the composer shows emoji, attach, audio recorder, signature, and send controls when the account feature flags allow them.
- Confirm Whatsmeow conversations no longer show the missing signature warning.
- Confirm receipts move outgoing messages from sent to delivered/read when WhatsApp emits those events.

## Known Operational Notes

- For functional Chatwoot/Whatsmeow changes, do not stop at local edits. The expected delivery loop is: validate what can be validated locally, commit and push to `develop`, wait for the `ghcr.io/marcosenz0/chatwoot-whatsmeow:develop` image to publish, redeploy Chatwoot web and Sidekiq in Easypanel, then verify the staging UI and health endpoints.
- When validating audio transcription after a deploy, old ActiveStorage audio URLs can return 404. Create or receive a fresh audio attachment in staging before testing the Transcribe/Summarize actions, and verify both OpenAI primary and Groq fallback/provider paths without storing API keys in docs.
- Local Ruby may not be installed on every workstation; Ruby validation may need CI or the container.
- Local Docker may not be available; use GitHub Actions and staging deploy for end-to-end checks when needed.
- Portable Go can be used from `.codex/tools/go/bin/go.exe` if system Go is missing.
- Do not commit generated binaries such as `whatsmeow-service.exe`.

## September 2026 Inbox Configuration Shortcut

- Right-clicking a channel in the expanded sidebar or collapsed channel list opens a Configuration action for that inbox, using the current account and inbox ID.
- The shortcut follows the permissions and feature flag of the existing inbox settings route and opens the configuration tab directly. Channels without that tab retain the existing fallback to the first tab.
- The first inbox settings tab now reads Home / Início, preserving the separate Configuration tab and existing URLs. The pt-BR label was explicitly requested for this fork.
- Validation: ESLint passed for the changed Vue components; the six existing sidebar tests passed with a local-only PostCSS bypass because this workstation lacks postcss-import.
- Published implementation commit `428a19b166` through successful GitHub Actions run `33936073212`; Chatwoot web and Sidekiq run image digest `sha256:83307acd47c17ec59c280bd9002fd4955a99a4857ddda0acfed76abfc3f8b99c`.
- Live Chrome verification passed: right-click Pocobusine opens account 2 / inbox 15 / configuration; right-click Note12busine opens inbox 12 / configuration. The first tab renders Início and the separate Configuration tab remains available.
- Deployment initially stayed Pending because Docker Swarm could not reserve resources for simultaneous old/new containers (`no suitable node: insufficient resources`). Temporarily switching each service update to stop-first completed the deployment; original start-first policy was restored after both services ran the new image. Future deployments on this VPS may hit the same reservation constraint.
- Post-deployment Chatwoot API health returned HTTP 200 with queue/data services OK. Whatsmeow remained healthy; no Whatsmeow redeployment was needed.

## September 2026 Pairing QR Refresh and Expiration

- Whatsmeow QR entries now carry the generating client and the expiration supplied by the library. Status/QR endpoints only return a current, unexpired code from the active, unpaired connection.
- Pairing completion, timeout, and errors clear the cached QR. Replaced pairing listeners cannot overwrite or delete a newer client's code; their context is bounded to avoid abandoned listeners.
- Configuration now offers Refresh QR code / Atualizar QR Code while disconnected or pairing. It sends force_new to Whatsmeow, cancels old status requests, and prevents duplicate generation clicks. An already authenticated client is preserved even if a refresh request arrives after pairing succeeds.
- The frontend clears absent/expired codes, exits the connecting state on disconnection, and offers instructions to refresh. Existing pairing codes resume polling when reopening Configuration. Connected sessions retain Refresh status.
- Local validation: Go service tests and the four existing inbox API tests pass; the changed Vue component passes ESLint. The API tests used a local-only PostCSS bypass, jsdom, and Vitest globals for this workstation.
- Published implementation commit `bbe7e71de1` through successful GitHub Actions run `33941085117`; Chatwoot web and Sidekiq run image digest `sha256:b71a2ed949816ab5e1db2f98596c617a3337f41141710334652c16ee48ddda9c`. Whatsmeow was rebuilt from develop and deployed through Easypanel action `cmtnt1kxu001n07mx7jxqdu7y`.
- Live API verification on account 2 / inbox 15 passed: create and force-new returned different QR images; both decoded as the expected linked-devices pairing payload. After the full 160-second cycle, status returned disconnected without a QR and the QR endpoint returned 404. Inbox 12 remained connected after the service restart.
- Live Chrome verification confirms Atualizar QR Code is displayed and two clicks generate different QR images. After the full cycle, the image disappeared, the status changed to Desconectado, the expiry instructions appeared, and Atualizar QR Code / Conectar were enabled. Phone scanning and final authentication still require the user’s device.
- Web and Sidekiq rollout again required temporary stop-first updates due to VPS resource reservations; start-first policy was restored after both services ran the new digest. Chatwoot reports queue/data services OK and Whatsmeow health is healthy.

## September 2026 Performance Audit

- Windows sampling captured a temporary 100% CPU spike with multiple cl.exe compilation processes among the largest consumers. Those processes ended during inspection and total CPU fell to approximately 4%. This is evidence of transient local contention, not a measurement of the Chatwoot tab alone; no Windows processes were stopped or changed.
- The conversation list already uses Virtua virtualization. Live inspection showed about 8–10 rendered cards and 1,323–1,430 DOM elements while changing filters and scrolling. Existing pagination guards prevent overlapping page loads. No rewrite of rendering/pagination was justified.
- The VPS has 2 logical CPUs and about 8 GB RAM. Chatwoot web was limited to 0.75 CPU / 1 GB RAM, while Whatsmeow used approximately 35 MB and little CPU. Across one cgroup sample, 4,145 of 4,708 CPU scheduling periods were throttled (about 88%). No OOM kills were recorded for the web container. These are scoped samples, not proof of every reported slowdown.
- The status polling action previously replaced each inbox on every successful check and marked it disconnected after any network error/timeout. It now retains the last confirmed status on failed/empty responses, commits only changed status/phone values, and applies results to the current record so an in-flight poll cannot overwrite a newer inbox edit. Confirmed disconnections still propagate normally.
- Local validation: 27 existing inbox store action/mutation tests passed with a local-only PostCSS bypass; ESLint passed. An isolated diagnostic exercised unchanged replies, timeouts, confirmed disconnect/reconnect, changed phone numbers, concurrent inbox edits, and empty payloads.
- Published code commit `f5744157e6` through successful GitHub Actions run `33970095357`. Web and Sidekiq both run image `sha256:24a0d8707095526f8904b637010f51b27de7522daeb88c8fc231265b752aabb4`.
- A conservative web CPU limit increase from 0.75 to 1 core was attempted while preserving reservations and memory. Docker Swarm kept web Pending with insufficient resources even after stop-first; restoring the original 0.75-core limit allowed web to start. Easypanel resources were also restored to the saved original values. Further resource redistribution is deferred, rather than expanding the operational change. The site was briefly unavailable during this rollout/recovery, and original start-first update policy was restored afterward.
- Post-deployment API health reports queue/data services OK. Live Chrome filter switching and scrolling passed with no captured console errors. Four Whatsmeow channels displayed connected; Note8busine displayed disconnected, matching its direct service status. The user view was returned to Minhas.
- Follow-up Windows sampling showed approximately 1.1% aggregate CPU across Chrome processes (not an isolated Chatwoot-tab measurement), with 7.6 GB physical memory available. Three direct health requests from this PC took 591 ms initially and 148/168 ms subsequently. These observations do not rule out intermittent network or browser problems; no broad speedup percentage is claimed.

## September 22, 2026 — persistent message history synchronization

- Removed the hard-coded 72-hour import cutoff. Each inbox defaults to a 90-day automatic window and supports a custom start date, manual sync, automatic import preferences and pause. New pairings request extended history from WhatsApp (up to 365 days / 1 GB, subject to phone availability).
- Go persists protobuf history before importing, uses one bounded worker, retries failed webhooks, keeps per-chat paging anchors and requests 50 older messages per page. Manual resync starts from the newest known message to recover gaps, and duplicate messages stay idempotent. Raw imported copies expire after seven days; unprocessed raw copies after 30 days. This does not delete Chatwoot messages. Existing attachment retention remains in force.
- Settings and sidebar show actual received/processed/pending counts and distinguish waiting, partial response, pause and errors. No percentage or completeness claim is inferred from a request acknowledgement. The phone may not provide old history/media; unknown conversations without a history chunk or known message anchor cannot be requested individually.
- Historical messages preserve original timestamps, do not trigger automation/bot replies/read receipts or notification audio, and do not reopen existing conversations. ActionCable still updates the UI. Replayed old imports can repair legacy import-time timestamps. Whatsmeow previous-message pagination uses (created_at, id), allowing older messages imported later to remain accessible.
- Validation before rollout: all Go tests and go vet pass; 46 existing frontend tests pass (inbox actions/API, ActionCable and conversation mutations); changed frontend files pass ESLint; Ruby syntax checks pass. Full Rails RSpec is unavailable in the local Windows environment due to missing gems; deployment smoke verification remains required.
- Rollout order: Rails web/migrations, matching Sidekiq, then Go; verify MX before principal. Avoid overlapping Go replicas, and preserve the existing image digest for rollback.

- CI at `a8c8891b08`: 6,039 Rails examples passed, 66 pending, 42 failed. Existing failures include translations, WhatsApp Cloud API/status jobs and the conversation payload expectation missing pre-existing pipeline fields. The focused existing suites passed: Message (82), MessageFinder (5), Whatsmeow SessionClient (8); Conversation passed 99 with the unrelated payload expectation failure. Changed Ruby files pass targeted RuboCop; the full repository lint still reports existing offenses.

## September 22, 2026 — history sync rollout

- Published final Rails image for commit `095ccb922b` as `ghcr.io/marcosenz0/chatwoot-whatsmeow@sha256:24e0d6acab7b1965b9cc21f32af59672ae81ff9ffb4358993fd07c52b2121b5a`.
- Deployed that digest to MX and principal web/Sidekiq services. Both public health endpoints returned HTTP 200 after restart.
- Rebuilt and deployed the Go Whatsmeow service from `develop` to both `whatsmeow-mx` and `whatsmeow-staging`; both restored their existing WhatsApp sessions. MX logged 36 recent history messages on startup.
- MX manual/automatic history sync is active for inbox 1. Live UI verification showed original controls, `1,185 processed / 1,289 received / 104 pending`, and partial availability for three chats. The dashboard channel indicator showed `Synchronizing · 1,185`.
- Admins can read history progress even when an inbox is not explicitly assigned to their user. The service remains intentionally bounded and reports partial phone availability instead of claiming complete WhatsApp Web parity.

## September 2026 — MX and principal sync/media follow-up

- This repository builds the shared fork used by `chatwoot.marcoswt.com.br` and `chatwootmx.marcoswt.com.br`. Publish matching Chatwoot images to both web/Sidekiq pairs and matching Go code to both Whatsmeow services. Each instance keeps its own database and WhatsApp session.
- The earlier MX count of roughly 13,000 represented raw history records processed across only 14 Chatwoot conversations. It did not measure WhatsApp conversation coverage. The Go worker now reports actual Chatwoot message and conversation counts for the chosen period, and the UI labels received/processed records separately in Portuguese.
- Manual sync retries cached history records that have no Chatwoot message, including previously skipped self-chat records. The self-chat contact is now resolved explicitly as `Mensagens para mim`; older-history cursors use the oldest known message, and failed requests release their cursor for retry.
- Message controls now support a two-second primary-button hold to select, a single ZIP download for several selected attachments, compact image/video bubbles, grouping of adjacent photos, thumbnail gallery navigation, image reaction/forward/save controls, and the full existing emoji picker.
- WhatsApp sends the initial chat inventory on a new pairing. Older pages can only be requested for known chats; the sync UI must never claim that all phone chats were imported just because the local queue emptied. Re-pair MX only after matching code is deployed, then compare known conversations and a recent outbound message against the phone.
- Live MX verification on September 23: Marco paired a new device (`:26`) and the app reported Connected. The stored count rose from about 13,000 messages in 14 conversations before the repair to 15,275 messages in 52 conversations while 14,396 received records remained queued. Newly imported conversations appeared in the dashboard, so the activity indicator reflects actual message creation rather than only raw processing. Leave the import running; these figures are a point-in-time observation, not a completeness claim.
- Live UI verification showed grouped photos in one compact bubble, a gallery with thumbnail navigation and Portuguese actions, and a selection toolbar with download for two selected photos. The ZIP action reported success in the browser. The final locale pass places download result keys under `CONVERSATION.MESSAGE_SELECTION` and translates emoji category headings; after deployment, refresh both instances and confirm those strings in Portuguese.
- A live check of `Mensagens Para Mim` exposed a backlog ordering issue: the worker selected the oldest pending raw record first, leaving the phone's recent self-chat messages queued behind thousands of older entries. Pending imports now prioritize newest timestamps. Already received records stay in the database, and the worker continues importing the rest afterward.

## September 24, 2026 — read state, conversation order, and inbox controls

- The Whatsmeow service forwards linked-device `MarkChatAsRead` actions and `read-self` receipts to Chatwoot. Chatwoot updates the conversation read cursor to the WhatsApp message timestamp, preserving newer unread messages, and broadcasts conversation and unread-count updates. A token-protected `read-state/sync` endpoint requests the current WhatsApp app-state snapshot for an already connected inbox; this is intended for one-time reconciliation after rollout.
- Delayed WhatsApp messages no longer lower a conversation's `last_activity_at`. The dashboard also sorts its loaded conversation list by the selected sort mode after filtering, so message arrival order in Vuex cannot determine display order.
- Each user's pinned conversation IDs are saved in account-scoped UI settings. Up to three appear first; pinning a fourth removes the oldest pin. The right-click channel menu now has an admin-only Excluir action using the existing typed-name confirmation.
- The quick reaction row is slightly smaller. It and the full emoji picker render above the conversation/contact columns through a body teleport with viewport-aware placement.
- Validate new read-state events on MX first. The WhatsApp read marker and Chatwoot unread badge may differ for unsupported WhatsApp surfaces or messages outside the imported history; do not describe a completed app-state fetch as full message-history parity.

## September 25, 2026 — persistent dashboard layout and filters

- The conversation sidebar width, other panel widths and visible conversation tabs are per-user UI settings. UI writes now send only changed keys; browser writes are serialized and the profile controller merges patches while holding the user row lock. This prevents simultaneous drag and filter updates from restoring an older settings snapshot.
- Conversation filters apply automatically after a valid change. The Apply button is removed; Clear remains. The normal conversation tabs and header remain visible while a filter is active, and the list respects the selected assignee and group visibility.
- The change was merged through PR #9 (`dfad7763e9`) and published as `ghcr.io/marcosenz0/chatwoot-whatsmeow@sha256:1bf2543d8b27fd95110078a2cf0d206b60c0bd0bc2a25034adb17b1f3f10535e` to both custom domains. Each web and Sidekiq deployment succeeded; `chatwootoficial.marcoswt.com.br` was untouched.
- Live checks after reload: MX retained only Todos and Grupos; the principal site retained its adjusted conversation-list width and visible tabs. Both filter panels showed Limpar filtros without Aplicar filtros, and both public domains returned HTTP 200. Recent MX messages were visible, so this task made no WhatsApp sync pipeline changes; this observation is not a full phone-to-Chatwoot parity audit.
- Local frontend validation passed 28 focused tests, formatting and ESLint errors (with three existing dynamic-i18n warnings). Ruby syntax passed. Local RSpec was unavailable on Windows; repository-wide CI reported unrelated pre-existing Ruby lint and backend spec failures, while the frontend CI passed.

## September 26, 2026 — native Pix-key sharing

- The Whatsmeow conversation composer has a Pix action, with inbox-level setup/editing, a message preview, and an explicit Send step. The conversation renders a Pix card with a copy-key action. Configuration supports phone, CPF, email and random (EVP) keys; the stored key uses Rails encryption when installation encryption is configured.
- Authenticated APIs expose GET/PATCH/DELETE `/api/v1/accounts/{account_id}/inboxes/{inbox_id}/whatsmeow_pix` and POST `/api/v1/accounts/{account_id}/conversations/{conversation_id}/messages/pix`. POST `{}` uses the saved inbox key; a complete three-field body sends a one-off key without changing it. Only administrators can modify inbox configuration, and bot tokens must be linked to the destination inbox. The generic message endpoint rejects Pix metadata so it cannot bypass the dedicated authorization path.
- Sidekiq forwards Pix as a WhatsApp `payment_info` Native Flow through the matching Go service; received Pix cards are retained as structured Chatwoot messages. A successful POST creates the Chatwoot message before asynchronous WhatsApp delivery, not a payment or delivery guarantee.
- PR [#11](https://github.com/marcosenz0/chatwoot-whatsmeow/pull/11) added the API, composer, Pix card, and Go Native Flow send/receive path. PR [#12](https://github.com/marcosenz0/chatwoot-whatsmeow/pull/12) fixed the email-key placeholder in the composer. PR [#13](https://github.com/marcosenz0/chatwoot-whatsmeow/pull/13) corrected the outgoing WhatsApp payment stanza and disabled generic retries for Pix messages to avoid an unintended duplicate send. All three PRs are merged.
- A live Pix send from the selected Whatsmeow inbox reached the owner's second number. The receiving Chatwoot inbox showed a structured card with Copy Pix key, and the owner confirmed the phone's WhatsApp showed a native card with its copy button. The fictional inbox key used for this test was cleared afterward; the failed message from the first protocol attempt remains in the test conversation but generic retry is blocked.
- The matching Go revision was deployed successfully to both `whatsmeow-mx` and `whatsmeow-staging`. Rails image `ghcr.io/marcosenz0/chatwoot-whatsmeow@sha256:6b6d7c7034ac0e9e91d4ff99fd331b68326e75c6d81f2a66ebc68a28b186979d` was deployed successfully to both custom web/Sidekiq pairs (`chatwoot-mx`, `chatwoot-mx-sidekiq`, `chatwoot-staging`, `chatwoot-staging-sidekiq`). Both public Chatwoot `/health` endpoints returned HTTP 200 after rollout; the new Pix API returned HTTP 401 without authentication on each. `chatwootoficial.marcoswt.com.br` was untouched.
- Local validation: Go tests and `go vet`, focused frontend tests and changed-file ESLint, Ruby syntax, locale YAML/JSON, and `git diff --check` passed. The frontend CI passed. Local RSpec could not run on this Windows checkout because the required gems were not installed; a backend CI shard had one unrelated `Whatsmeow::StatusPublicationScheduler` failure, while the new retry spec passed. Repository-wide Ruby lint still reports baseline offenses.
- WhatsApp's profile-level Pix visibility choices are phone-app privacy settings, not implemented as a Chatwoot setting; claiming control of the phone profile from this fork would be misleading.

## September 26, 2026 — Pix design and Brazilian Portuguese refinement

- The composer now shows a prominent teal Pix action with a 24 px mark that follows the recognizable Pix silhouette instead of four rotated squares. The conversation card uses a teal surface, clear account-name and key hierarchy, and a full-width “Copiar chave Pix” action. The preview follows the same design.
- The Pix setup, edit, preview, send, copy, validation and error strings are translated for the `pt_BR` interface, including the matching backend errors. The mark uses Simple Icons Pix geometry at the Banco Central brand guide's minimum interface size; styling uses existing Tailwind utilities and Chatwoot tokens.
- No API, WhatsApp Native Flow protocol, database schema, Go service, or phone-profile privacy behavior changed. PR [#15](https://github.com/marcosenz0/chatwoot-whatsmeow/pull/15) merged as `47595222ca3aa69e066f6c0432cbb2f697cb239a`.
- Published image `ghcr.io/marcosenz0/chatwoot-whatsmeow@sha256:481ab5a3888c6e300c5103698bdeee11b4af458187fe3e72bac43609ee29871b` was deployed successfully to `chatwoot-mx`, `chatwoot-mx-sidekiq`, `chatwoot-staging`, and `chatwoot-staging-sidekiq`. Both custom domains returned HTTP 200 at `/health`; `chatwootoficial.marcoswt.com.br` and both Whatsmeow Go services were untouched.
- Validation: four focused frontend tests, changed-file ESLint, Vite production build, and frontend CI passed. In MX, the live composer and modal displayed the new icon and Portuguese copy. On the principal instance, an existing Pix message rendered the new card and “Copiar chave Pix” action. No new WhatsApp message was sent for this visual-only change; the owner had already confirmed native-card delivery on another phone. Repository-wide Ruby lint still reports pre-existing offenses.

## September 27, 2026 — faster, animated message selection

- Holding the primary mouse button on a selectable conversation message now enters selection mode after 900 ms instead of 2 seconds. A thin progress line makes the hold visible and disappears when the pointer is released or moves away before completion. Interactive links and controls keep their usual behavior; once selection mode is active, clicking additional messages still selects them immediately.
- The message highlight and checkbox animate over 200 ms, and the bulk-action toolbar slides in and out. These use Tailwind utilities with reduced-motion support; no custom CSS or backend behavior changed. PR [#17](https://github.com/marcosenz0/chatwoot-whatsmeow/pull/17) merged as `94e13d64919f49cbb7b3404c9d56681a8c8cf567`.
- Validation before rollout: four focused message-component tests, changed-file ESLint, `git diff --check`, and Vite production build passed. The full Frontend Lint & Test CI run `36290263531` also passed. Existing i18n lint warnings remain unrelated.
- Published image `ghcr.io/marcosenz0/chatwoot-whatsmeow@sha256:7e91d66cacbf84559eb2e60e0bb5aa09be05fb96f692687e0f2195303358f54f` was deployed to both custom web/Sidekiq pairs: `chatwoot-mx`, `chatwoot-mx-sidekiq`, `chatwoot-staging`, and `chatwoot-staging-sidekiq`. EasyPanel confirmed successful pulls of that digest, and both custom domains returned HTTP 200 at `/health`. The official Chatwoot and both Whatsmeow Go services were untouched.
- Live UI check on both custom instances: selecting an existing test message showed the highlighted row, checked box, and one-selected bulk toolbar; clearing selection restored the conversation. No messages were sent. The browser control available for this check could not simulate a precisely timed mouse hold, so the 900 ms threshold is verified in source/build, not with a measured physical hold test.

## September 27, 2026 — Pix key modal and selector refinement

- Replaced the browser-native key-type select with a rounded Chatwoot-style listbox and a fully visible chevron. The options have Pix-context icons, a clear selected state, a short opening transition, outside-click dismissal, and keyboard navigation (arrows, Home/End, Enter, Escape). The setup and preview are organized as dark rounded panels using existing Tailwind theme tokens. The live `pt_BR` modal and key types display in Portuguese.
- PR [#19](https://github.com/marcosenz0/chatwoot-whatsmeow/pull/19) merged as `fef48a9d1fb2ed06594a29c20eb0a5b501c520fa`. Production image `ghcr.io/marcosenz0/chatwoot-whatsmeow@sha256:e421766a9452075212afb2df7aa37804afc76162789ec94de8d6188821f27eb7` was deployed to `chatwoot-mx`, `chatwoot-mx-sidekiq`, `chatwoot-staging`, and `chatwoot-staging-sidekiq`. EasyPanel logs confirmed successful pulls of the same digest for all four services; both custom `/health` endpoints returned HTTP 200 after rollout. The official Chatwoot and both Whatsmeow Go services were untouched.
- Validation: changed-file formatting/ESLint, seven focused frontend tests, Vite production build, `git diff --check`, and frontend CI passed. Live browser checks on both custom domains confirmed the uncropped chevron, rounded Portuguese option list, and matching card preview; MX also passed click and keyboard selection. The modals were closed without saving a key or sending a message. No Pix API, WhatsApp protocol, or stored-key behavior changed.

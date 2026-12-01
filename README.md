# n8n-nodes-flowella

Community node for [n8n](https://n8n.io/) that connects [Flowella](https://flowella.io) WhatsApp messaging to a workflow.

It talks to the public Flowella REST API (`flowellaApiContract` in `package.json`, currently generated from OpenAPI 1.1.0) and to Flowella outbound webhooks. The node does not embed n8n.

## Installation

In n8n, open **Settings → Community Nodes** and install `n8n-nodes-flowella`.

On a self-hosted instance you can also install the npm package into `~/.n8n/nodes` and restart n8n.

This package compiles against `n8n-workflow` 2.46.5, which `@n8n/node-cli` 0.55 installs. The node API version is `n8nNodesApiVersion` 1.

## Credentials

1. In Flowella, open **Settings → API keys** and create an organisation key. It starts with `flo_`.
2. In n8n, create a **Flowella API** credential.
3. Paste the key. Leave **Base URL** as `https://api.flowella.io` unless you are calling staging.
4. For the trigger, paste the webhook **signing secret** from the Flowella webhook endpoint into **Webhook Signing Secret**.

The credential test calls `GET /v1/ping`. A valid key returns the organisation id. An invalid key fails with the API error message (401).

## Trigger

The trigger does not create the webhook for you. Flowella webhook endpoints are managed in the product UI.

1. Add **Flowella Trigger** and open it. n8n shows a production webhook URL.
2. In Flowella, open [the app](https://app.flowella.io), then your organisation, then **Settings → Webhooks** (`/{organisation}/settings/webhooks`). Paste that URL and select the events you want delivered.
3. Copy the endpoint signing secret into the n8n credential.
4. Use **Send test** in Flowella Settings. The node emits a `webhook.test` item.

Leave **Events** empty to emit every delivered event. A selected list drops other product events with HTTP 200 and does not start the workflow. A bad signature returns HTTP 401 and does not start the workflow.

Flowella waits 10 seconds, tries the request 3 times, and disables the endpoint after 10 consecutive failures. A paused n8n workflow can therefore turn the endpoint off.

### Events

`message.received`, `message.sent`, `message.delivered`, `message.read`, `message.failed`, `conversation.opened`, `conversation.closed`, `optout.created`, `template.status_updated`, `contact.created`, `contact.updated`, `contact.deleted`, and the synthetic `webhook.test`.

Each item has `eventType`, `eventId`, `occurredAt`, `organizationId`, `conversationId`, `contactId`, `messageId`, `contactPhone`, `messageBody`, and the original `data` object. A field the event does not carry is `null`: only `optout.created` carries `contactPhone`.

Flowella webhooks never carry message text. For `message.received` and `message.sent`, the trigger looks the message up with `GET /v1/messages/{id}` and puts its text in `messageBody`. Turn **Fetch Message Text** off to skip that call. If the lookup fails or takes longer than 4 seconds, the workflow still runs with `messageBody` set to `null`.

Every delivery uses the same envelope. `data` is the part that changes.

`message.received`

```json
{
	"id": "evt_3f2b8c1d9a7e4f60b5c2d8e1a4f7b9c3",
	"type": "message.received",
	"created_at": "2026-11-05T04:00:00.000Z",
	"payload_version": "1",
	"data": {
		"messageId": "clmsg",
		"conversationId": "clconv",
		"contactId": "clcontact",
		"direction": "INBOUND",
		"type": "TEXT",
		"metaMessageId": "wamid.HBgLMTU1NTEyMzQ1NjcVAgASGBQzQUY"
	}
}
```

This is the default payload version, `1`. `message.received` carries ids, the direction and the message type, never the message text or the contact's phone number. The trigger fills in `messageBody` from `GET /v1/messages/{messageId}` (see above), and `contactPhone` stays `null`. See [Webhook events and payloads](https://knowledge.flowella.io/api-reference/webhooks).

`message.sent`

```json
{
	"id": "evt_00000000000000000000000000000001",
	"type": "message.sent",
	"created_at": "2026-11-05T04:00:01.000Z",
	"payload_version": "1",
	"data": {
		"messageId": "clmsg",
		"conversationId": "clconv",
		"contactId": "clcontact",
		"direction": "OUTBOUND",
		"type": "TEXT",
		"metaMessageId": "wamid.HBgLMTU1NTEyMzQ1NjcVAgASGBQzQUY"
	}
}
```

This is the event Flowella sends when the inbox or `POST /v1/messages` sends a message. It fires again when Meta reports any outbound message as sent, including bulk and HubSpot workflow sends; that event carries `messageId`, `conversationId`, `metaMessageId`, `status` and `direction`, with no `contactId` or `type`, so use `data.messageId` to match the two.

`message.delivered`

```json
{
	"id": "evt_00000000000000000000000000000002",
	"type": "message.delivered",
	"created_at": "2026-11-05T04:00:02.000Z",
	"payload_version": "1",
	"data": {
		"messageId": "clmsg",
		"conversationId": "clconv",
		"metaMessageId": "wamid.HBgLMTU1NTEyMzQ1NjcVAgASGBQzQUY",
		"status": "DELIVERED",
		"direction": "OUTBOUND"
	}
}
```

`message.read`

```json
{
	"id": "evt_00000000000000000000000000000003",
	"type": "message.read",
	"created_at": "2026-11-05T04:00:03.000Z",
	"payload_version": "1",
	"data": {
		"messageId": "clmsg",
		"conversationId": "clconv",
		"metaMessageId": "wamid.HBgLMTU1NTEyMzQ1NjcVAgASGBQzQUY",
		"status": "READ",
		"direction": "OUTBOUND"
	}
}
```

`message.failed`

```json
{
	"id": "evt_00000000000000000000000000000004",
	"type": "message.failed",
	"created_at": "2026-11-05T04:00:04.000Z",
	"payload_version": "1",
	"data": {
		"messageId": "clmsg",
		"conversationId": "clconv",
		"metaMessageId": "wamid.HBgLMTU1NTEyMzQ1NjcVAgASGBQzQUY",
		"status": "FAILED",
		"direction": "OUTBOUND"
	}
}
```

The event names the failed message but not why it failed. `GET /v1/messages/{id}` returns its status history.

`conversation.opened`

```json
{
	"id": "evt_00000000000000000000000000000005",
	"type": "conversation.opened",
	"created_at": "2026-11-05T04:00:05.000Z",
	"payload_version": "1",
	"data": {
		"conversationId": "clconv",
		"contactId": "clcontact",
		"whatsappChannelId": "clchannel"
	}
}
```

It fires only when an inbound message creates the contact's first conversation on that WhatsApp number, not when a closed conversation reopens.

`conversation.closed`

```json
{
	"id": "evt_00000000000000000000000000000006",
	"type": "conversation.closed",
	"created_at": "2026-11-05T04:00:06.000Z",
	"payload_version": "1",
	"data": {
		"conversationId": "clconv"
	}
}
```

`optout.created`

```json
{
	"id": "evt_00000000000000000000000000000007",
	"type": "optout.created",
	"created_at": "2026-11-05T04:00:07.000Z",
	"payload_version": "1",
	"data": {
		"contactId": "clcontact",
		"phone": "+15551234567",
		"reason": "USER_KEYWORD",
		"conversationId": "clconv"
	}
}
```

`reason` is `USER_KEYWORD` when the contact sent an opt-out keyword (only then is `conversationId` present), otherwise the reason sent to `POST /v1/opt-outs`, or `API_SET`. This is the only event that carries a phone number. Flowella's documentation notes a known issue: it does not fire for a contact's first opt-out on a number, so list opt-outs with `GET /v1/opt-outs` if you need every one.

`template.status_updated`

```json
{
	"id": "evt_00000000000000000000000000000008",
	"type": "template.status_updated",
	"created_at": "2026-11-05T04:00:08.000Z",
	"payload_version": "1",
	"data": {
		"metaTemplateId": "1234567890123456",
		"templateName": "autumn_fair",
		"status": "APPROVED",
		"language": "en_GB",
		"category": "MARKETING"
	}
}
```

`status` is `APPROVED`, `REJECTED`, `PENDING`, `PAUSED` or `DISABLED`. `reason`, `language` and `category` are present only when Meta sends them. The template is named by its Meta id and name, not by a Flowella template id.

`contact.created`

```json
{
	"id": "evt_00000000000000000000000000000009",
	"type": "contact.created",
	"created_at": "2026-11-05T04:00:09.000Z",
	"payload_version": "1",
	"data": {
		"contactId": "clcontact",
		"externalId": "crm-123"
	}
}
```

Contact events fire only for single-contact API calls (`POST /v1/contacts`, `PATCH /v1/contacts/{id}`, `DELETE /v1/contacts/{id}`), not for bulk upserts, contacts created by inbound messages, or changes made in the app or synced from HubSpot. They carry no phone number: call `GET /v1/contacts/{id}` for the contact's details.

`contact.updated`

```json
{
	"id": "evt_0000000000000000000000000000000a",
	"type": "contact.updated",
	"created_at": "2026-11-05T04:00:10.000Z",
	"payload_version": "1",
	"data": {
		"contactId": "clcontact",
		"externalId": "crm-123"
	}
}
```

`contact.deleted`

```json
{
	"id": "evt_0000000000000000000000000000000b",
	"type": "contact.deleted",
	"created_at": "2026-11-05T04:00:11.000Z",
	"payload_version": "1",
	"data": {
		"contactId": "clcontact",
		"externalId": "crm-123"
	}
}
```

`webhook.test` comes from **Send test event** in Settings (or `POST /v1/webhooks/{id}/test`). You cannot subscribe to it, its `id` is a UUID, and the trigger always emits it:

```json
{
	"id": "6f1c2f4e-0d3b-4c51-9a77-2f7a0f1b9e10",
	"type": "webhook.test",
	"created_at": "2026-11-05T04:00:12.000Z",
	"payload_version": "1",
	"data": {
		"test": true,
		"sentAt": "2026-11-05T04:00:12.000Z"
	}
}
```

Every webhook uses payload version `1` unless Flowella has set it otherwise. Version `2` sends `occurred_at` instead of `created_at`, and `version` and `correlation_id` instead of `payload_version`, with the same `data`. The trigger reads either.

## Operations

| Resource     | Operation            | API                       |
| ------------ | -------------------- | ------------------------- |
| Message      | Send                 | `POST /v1/messages`       |
| Conversation | List                 | `GET /v1/conversations`   |
| Contact      | List                 | `GET /v1/contacts`        |
| Contact      | Create or Update     | `POST /v1/contacts`       |
| Contact      | Set or Clear Opt-out | `POST /v1/opt-outs`       |
| Template     | List                 | `GET /v1/templates`       |
| Template     | Send                 | `POST /v1/templates/send` |
| Analytics    | Get                  | `GET /v1/analytics`       |

List operations follow `nextCursor` when **Return All** is on, otherwise they send `limit`. Template send takes recipients with ordered body variables. The template dropdown is filled from `GET /v1/templates`.

API errors are `NodeApiError`s with a fixed English message for 400, 401, 402, 403, 404, and 429. The Flowella `error.message` is included when the body has one. 429 tells you to enable **Retry On Fail** on the node.

## Example

`examples/inbound-then-template.workflow.json` listens for `message.received` and sends a template. Import it with **Workflows → Import from file**. You still need a Flowella API credential and a real template id.

A written walkthrough is in `examples/inbound-then-template.md`.

## Contract drift

`npm run generate` refreshes `nodes/Flowella/generated/` from `https://api.flowella.io/v1/openapi.json`. Set `FLOWELLA_OPENAPI_URL` to point the same script at staging. CI and a daily workflow fail when the committed contract differs.

## Verification

Submit from the [n8n Creator Portal](https://docs.n8n.io/integrations/community-nodes/build-community-nodes/) only after a stable (not prerelease) version is on npm with a provenance badge, the GitHub repo is public, `dependencies` is empty, and `npx @n8n/scan-community-package n8n-nodes-flowella` prints that the package passed. The publish workflow runs that scan after each tag.

## License and support

[MIT](LICENSE). Copyright Discover Digital.

Support: [GitHub issues](https://github.com/Flowella/n8n-nodes-flowella/issues) or taha.durmus@discoverdigital.com.

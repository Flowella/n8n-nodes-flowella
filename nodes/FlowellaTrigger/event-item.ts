import type { IDataObject } from 'n8n-workflow';

/**
 * Events whose `data` names a message (`data.messageId`) whose text can be read with
 * `GET /v1/messages/{id}`. Flowella never puts the text in the webhook itself.
 */
export const MESSAGE_TEXT_EVENTS = ['message.received', 'message.sent'] as const;

function stringOrNull(value: unknown): string | null {
	return typeof value === 'string' && value !== '' ? value : null;
}

/**
 * The item the trigger emits for one delivery. Reads both envelopes Flowella sends: version 1, the default
 * (`created_at`, `payload_version`), and version 2 (`occurred_at`, `version`). Fields a given event does not carry
 * are `null`: only `optout.created` carries a phone number, and no event carries message text, so `messageBody`
 * stays `null` here and is filled in by the trigger when it fetches the message.
 */
export function buildTriggerItem(body: IDataObject): IDataObject {
	const data = (body.data ?? {}) as IDataObject;
	return {
		eventType: String(body.type ?? ''),
		eventId: stringOrNull(body.id),
		occurredAt: stringOrNull(body.created_at) ?? stringOrNull(body.occurred_at),
		organizationId: stringOrNull(data.organizationId),
		conversationId: stringOrNull(data.conversationId),
		contactId: stringOrNull(data.contactId),
		messageId: stringOrNull(data.messageId),
		contactPhone: stringOrNull(data.phone),
		messageBody: null,
		data,
	};
}

/** The message to fetch for this item, or null when the event names no message whose text can be read. */
export function messageIdToFetch(item: IDataObject): string | null {
	const eventType = String(item.eventType ?? '');
	if (!(MESSAGE_TEXT_EVENTS as readonly string[]).includes(eventType)) return null;
	return stringOrNull(item.messageId);
}

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
	buildTriggerItem,
	messageIdToFetch,
} = require('../dist/nodes/FlowellaTrigger/event-item.js');

// Payloads as knowledge.flowella.io/api-reference/webhooks documents them.
const received = {
	id: 'evt_3f2b8c1d9a7e4f60b5c2d8e1a4f7b9c3',
	type: 'message.received',
	created_at: '2026-10-21T09:30:00.000Z',
	payload_version: '1',
	data: {
		messageId: 'clmsg',
		conversationId: 'clconv',
		contactId: 'clcontact',
		direction: 'INBOUND',
		type: 'TEXT',
		metaMessageId: 'wamid.HBgLMTU1NTEyMzQ1NjcVAgASGBQzQUY',
	},
};

test('maps a version 1 message.received delivery', () => {
	const item = buildTriggerItem(received);
	assert.equal(item.eventType, 'message.received');
	assert.equal(item.eventId, received.id);
	assert.equal(item.occurredAt, '2026-10-21T09:30:00.000Z');
	assert.equal(item.conversationId, 'clconv');
	assert.equal(item.contactId, 'clcontact');
	assert.equal(item.messageId, 'clmsg');
	assert.equal(item.contactPhone, null);
	assert.equal(item.messageBody, null);
	assert.deepEqual(item.data, received.data);
	assert.equal(messageIdToFetch(item), 'clmsg');
});

test('reads the version 2 envelope time', () => {
	const item = buildTriggerItem({
		id: 'evt_2',
		type: 'message.received',
		occurred_at: '2026-10-21T09:31:00.000Z',
		version: '2026-08-11',
		correlation_id: null,
		data: received.data,
	});
	assert.equal(item.occurredAt, '2026-10-21T09:31:00.000Z');
});

test('takes the phone number from optout.created and fetches nothing', () => {
	const item = buildTriggerItem({
		id: 'evt_3',
		type: 'optout.created',
		created_at: '2026-10-21T09:32:00.000Z',
		payload_version: '1',
		data: {
			contactId: 'clcontact',
			phone: '+447700900123',
			reason: 'USER_KEYWORD',
			conversationId: 'clconv',
		},
	});
	assert.equal(item.contactPhone, '+447700900123');
	assert.equal(item.messageId, null);
	assert.equal(messageIdToFetch(item), null);
});

test('fetches text for message.sent but not for delivery receipts', () => {
	const sent = buildTriggerItem({
		id: 'evt_4',
		type: 'message.sent',
		data: { messageId: 'clout' },
	});
	const read = buildTriggerItem({
		id: 'evt_5',
		type: 'message.read',
		data: { messageId: 'clout' },
	});
	assert.equal(messageIdToFetch(sent), 'clout');
	assert.equal(messageIdToFetch(read), null);
});

test('the Settings test event maps without contact fields', () => {
	const item = buildTriggerItem({
		id: '6f1c2f4e-0d3b-4c51-9a77-2f7a0f1b9e10',
		type: 'webhook.test',
		created_at: '2026-10-21T09:33:00.000Z',
		payload_version: '1',
		data: { test: true, sentAt: '2026-10-21T09:33:00.000Z' },
	});
	assert.equal(item.eventType, 'webhook.test');
	assert.equal(item.contactId, null);
	assert.equal(messageIdToFetch(item), null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEditorMessage } from '../screens/generator/message.mjs';

const png = 'data:image/png;base64,iVBORw0KGgo=';

test('the editor can save a raw PNG', () => {
	assert.deepEqual(parseEditorMessage(png), { action: 'save', base64: 'iVBORw0KGgo=' });
});

test('a share request opens the share flow without saving a photo', () => {
	const request = JSON.stringify({ postMessageType: 'MEME_SHARE', value: png });
	assert.deepEqual(parseEditorMessage(request), { action: 'share', base64: 'iVBORw0KGgo=' });
});

test('ignore unknown actions, empty data, and malformed messages', () => {
	for (const data of [
		null,
		'null',
		'{',
		'data:image/png;base64,',
		'{}',
		'{"postMessageType":"MEME_SHARE"}',
		JSON.stringify({ postMessageType: 'OTHER', value: png }),
	]) {
		assert.equal(parseEditorMessage(data), null);
	}
});

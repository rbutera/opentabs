import assert from 'node:assert/strict';
import { test } from 'node:test';
import { excludeFromQuery, refusal, refusalText, strip } from '../src/channel-blocklist.ts';

const LIST = [{ id: 'C0BLOCKED01', name: 'quiet-room' }];
const B = 'C0BLOCKED01';

test('a request that names the channel is refused, by id, #name or list', () => {
  for (const params of [
    { channel: B },
    { channel: '#quiet-room' },
    { channel: 'Quiet-Room' },
    { channel_id: B },
    { channels: `C0OPEN00001,${B}` },
    { channels: ['C0OPEN00001', B] },
  ]) {
    assert.equal(refusal('chat.postMessage', params, LIST)?.id, B, JSON.stringify(params));
  }
  assert.equal(refusal('chat.postMessage', { channel: 'C0OPEN00001', text: `see <#${B}>` }, LIST), undefined);
  assert.equal(refusal('files.list', {}, LIST), undefined);
  assert.match(refusalText({ id: B, name: 'quiet-room' }), /^Refused: #quiet-room is on Rai's Slack channel blocklist/);
});

test('a search inside the channel is refused; excluding it or naming it is not', () => {
  for (const query of [`x in:<#${B}>`, `in:<#${B}|quiet-room>`, 'in:#quiet-room x', 'IN:quiet-room', `(in:${B})`]) {
    assert.equal(refusal('search.messages', { query }, LIST)?.id, B, query);
  }
  for (const query of [`x -in:<#${B}>`, 'quiet-room', 'in:#quiet-room-two', 'login:quiet-room']) {
    assert.equal(refusal('search.messages', { query }, LIST), undefined, query);
  }
  assert.equal(excludeFromQuery('to:me', LIST), `to:me -in:<#${B}>`);
});

test('search matches, channel lists and files from the channel are removed', () => {
  const data = {
    ok: true,
    messages: {
      total: 3,
      matches: [
        { channel: { id: B, name: 'quiet-room' }, text: 'secret' },
        { channel: { id: 'C0OPEN00001' }, text: 'fine' },
        { text: 'secret', permalink: `https://x.slack.com/archives/${B}/p1` },
      ],
    },
    channels: [{ id: B }, { id: 'C0OPEN00001' }],
    files: [
      { id: 'F1', channels: [B] },
      { id: 'F2', groups: [B] },
      { id: 'F3', shares: { private: { [B]: [{ ts: '1' }] } } },
      { id: 'F4', channels: ['C0OPEN00001'] },
    ],
  };
  assert.equal(strip(data, LIST), undefined);
  assert.deepEqual(data.messages.matches, [{ channel: { id: 'C0OPEN00001' }, text: 'fine' }]);
  assert.deepEqual(data.channels, [{ id: 'C0OPEN00001' }]);
  assert.deepEqual(
    data.files.map(f => f.id),
    ['F4'],
  );
});

test('a message elsewhere keeps its own words and loses the preview of the blocked message', () => {
  const link = `https://x.slack.com/archives/${B}/p1`;
  const data = {
    ok: true,
    messages: [
      { ts: '1', text: `look: <${link}>`, attachments: [{ from_url: link, text: 'secret' }, { title: 'other' }] },
      { ts: '2', text: 'share', attachments: [{ channel_id: B, text: 'secret' }] },
    ],
  };
  assert.equal(strip(data, LIST), undefined);
  assert.equal(data.messages.length, 2);
  assert.doesNotMatch(JSON.stringify(data), /secret/);
  assert.equal(data.messages[0]?.text, `look: <${link}>`);
});

test('a response that is itself from the channel is refused', () => {
  assert.equal(strip({ ok: true, file: { id: 'F1', groups: [B] } }, LIST)?.id, B);
  assert.equal(strip({ ok: true, channel: B, message: {} }, LIST)?.id, B);
  assert.equal(strip({ ok: true, file: { id: 'F1', channels: ['C0OPEN00001'] } }, LIST), undefined);
});

test('an empty list changes nothing', () => {
  const data = { ok: true, channels: [{ id: B }] };
  assert.equal(strip(data, []), undefined);
  assert.equal(data.channels.length, 1);
  assert.equal(excludeFromQuery('q', []), 'q');
});

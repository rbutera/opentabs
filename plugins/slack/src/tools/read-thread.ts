import { mapMessage, messageSchema, paginationMetadataSchema, type RawSlackMessage } from './channel-schema.js';
import { slackApi } from '../slack-api.js';
import { defineTool } from '@opentabs-dev/plugin-sdk';
import { z } from 'zod';

const replySchema = messageSchema.extend({
  parent_user_id: z.string().optional().describe('User ID of the thread parent message author'),
});

export const readThread = defineTool({
  name: 'read_thread',
  displayName: 'Read Thread',
  description:
    'Read replies in a Slack thread. Returns all messages including the parent message, with optional pagination.',
  summary: 'Read replies in a thread',
  icon: 'message-square',
  group: 'Messages',
  input: z.object({
    channel: z.string().min(1).describe('Channel ID containing the thread (e.g., C01234567)'),
    ts: z.string().min(1).describe('Timestamp of the parent message (thread_ts)'),
    limit: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe('Maximum number of replies to return (default 20, max 1000)'),
    oldest: z.string().optional().describe('Only return replies after this Unix timestamp — e.g., "1234567890.123456"'),
    latest: z
      .string()
      .optional()
      .describe('Only return replies before this Unix timestamp — e.g., "1234567890.123456"'),
    inclusive: z
      .boolean()
      .optional()
      .describe('Include replies with timestamps exactly matching oldest or latest (only applies when either is set)'),
    cursor: z.string().optional().describe('Pagination cursor from a previous response'),
  }),
  output: z.object({
    messages: z.array(replySchema).describe('Array of thread replies including the parent message'),
    has_more: z.boolean().describe('Whether there are more replies to fetch'),
    response_metadata: paginationMetadataSchema,
  }),
  handle: async params => {
    const body: Record<string, unknown> = {
      channel: params.channel,
      ts: params.ts,
      limit: params.limit ?? 20,
      cursor: params.cursor,
    };
    if (params.oldest) body.oldest = params.oldest;
    if (params.latest) body.latest = params.latest;
    if (params.inclusive !== undefined) body.inclusive = params.inclusive;
    const data = await slackApi<{
      messages: (RawSlackMessage & { parent_user_id?: string })[];
      has_more: boolean;
      response_metadata?: { next_cursor: string };
    }>('conversations.replies', body);
    return {
      messages: (data.messages ?? []).map(m => {
        const out: z.infer<typeof replySchema> = mapMessage(m);
        if (m.parent_user_id !== undefined) out.parent_user_id = m.parent_user_id;
        return out;
      }),
      has_more: data.has_more ?? false,
      response_metadata: data.response_metadata?.next_cursor
        ? { next_cursor: data.response_metadata.next_cursor }
        : undefined,
    };
  },
});

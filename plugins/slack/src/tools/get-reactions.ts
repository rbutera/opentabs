import { slackApi } from '../slack-api.js';
import { defineTool } from '@opentabs-dev/plugin-sdk';
import { z } from 'zod';

export const getReactions = defineTool({
  name: 'get_reactions',
  displayName: 'Get Reactions',
  description: 'List the emoji reactions on a Slack message, with the user IDs who reacted (read-only)',
  summary: 'List reactions on a message',
  icon: 'smile',
  group: 'Reactions',
  input: z.object({
    channel: z.string().min(1).describe('Channel ID where the message is located (e.g., C01234567)'),
    timestamp: z
      .string()
      .min(1)
      .describe('Timestamp of the message — serves as the unique message ID (e.g., 1234567890.123456)'),
  }),
  output: z.object({
    channel: z.string().describe('Channel ID the message is in'),
    ts: z.string().describe('Timestamp of the message'),
    reactions: z
      .array(
        z.object({
          name: z.string().describe('Emoji name without colons'),
          count: z.number().describe('Number of users who reacted with this emoji'),
          users: z.array(z.string()).describe('User IDs who reacted with this emoji'),
        }),
      )
      .describe('Reactions on the message (empty when there are none)'),
  }),
  handle: async params => {
    const data = await slackApi<{
      channel?: string;
      message?: {
        ts?: string;
        reactions?: { name?: string; count?: number; users?: string[] }[];
      };
    }>('reactions.get', {
      channel: params.channel,
      timestamp: params.timestamp,
      full: true,
    });
    return {
      channel: data.channel ?? params.channel,
      ts: data.message?.ts ?? params.timestamp,
      reactions: (data.message?.reactions ?? []).map(r => ({
        name: r.name ?? '',
        count: r.count ?? 0,
        users: r.users ?? [],
      })),
    };
  },
});

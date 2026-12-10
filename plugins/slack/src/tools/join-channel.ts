import { slackApi } from '../slack-api.js';
import { defineTool } from '@opentabs-dev/plugin-sdk';
import { z } from 'zod';

export const joinChannel = defineTool({
  name: 'join_channel',
  displayName: 'Join Channel',
  description: 'Join a public Slack channel as the signed-in user',
  summary: 'Join a public channel',
  icon: 'log-in',
  group: 'Channels',
  input: z.object({
    channel: z.string().min(1).describe('Channel ID of the public channel to join (e.g., C01234567)'),
  }),
  output: z.object({
    channel: z
      .object({
        id: z.string().describe('Channel ID that was joined'),
        name: z.string().describe('Channel name'),
      })
      .describe('The channel that was joined'),
  }),
  handle: async params => {
    const data = await slackApi<{
      channel: { id?: string; name?: string };
    }>('conversations.join', {
      channel: params.channel,
    });
    return {
      channel: {
        id: data.channel.id ?? '',
        name: data.channel.name ?? '',
      },
    };
  },
});

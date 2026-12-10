import { paginationMetadataSchema } from './channel-schema.js';
import { slackApi } from '../slack-api.js';
import { defineTool } from '@opentabs-dev/plugin-sdk';
import { z } from 'zod';

const conversationSchema = z.object({
  id: z.string().describe('Conversation ID (C… channel, G… private channel or group DM, D… direct message)'),
  name: z.string().optional().describe('Name without the # prefix — absent for direct messages'),
  is_channel: z.boolean().describe('Whether this is a public channel'),
  is_group: z.boolean().describe('Whether this is a private channel or group'),
  is_im: z.boolean().describe('Whether this is a direct message'),
  is_mpim: z.boolean().describe('Whether this is a multi-person direct message'),
  is_private: z.boolean().describe('Whether this conversation is private'),
  is_archived: z.boolean().describe('Whether this conversation is archived'),
  user: z.string().optional().describe('User ID of the other person — present on direct messages'),
  num_members: z.number().optional().describe('Number of members, if Slack returned it'),
  created: z.number().optional().describe('Unix timestamp the conversation was created'),
});

interface RawConversation {
  id?: string;
  name?: string;
  is_channel?: boolean;
  is_group?: boolean;
  is_im?: boolean;
  is_mpim?: boolean;
  is_private?: boolean;
  is_archived?: boolean;
  user?: string;
  num_members?: number;
  created?: number;
}

export const listMyConversations = defineTool({
  name: 'list_my_conversations',
  displayName: 'List My Conversations',
  description:
    'List every conversation the signed-in user is a member of — public and private channels, group DMs and direct messages — with optional pagination',
  summary: 'List conversations the user is in',
  icon: 'list',
  group: 'Channels',
  input: z.object({
    types: z
      .string()
      .optional()
      .describe(
        'Comma-separated conversation types (default "public_channel,private_channel,mpim,im" — options: public_channel, private_channel, mpim, im)',
      ),
    limit: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe('Maximum number of conversations to return (default 200, max 1000)'),
    cursor: z.string().optional().describe('Pagination cursor from a previous response for fetching the next page'),
    exclude_archived: z
      .boolean()
      .optional()
      .describe('Set to true to exclude archived conversations from results (default false)'),
  }),
  output: z.object({
    conversations: z.array(conversationSchema).describe('Conversations the user is a member of'),
    response_metadata: paginationMetadataSchema,
  }),
  handle: async params => {
    const body: Record<string, unknown> = {
      types: params.types ?? 'public_channel,private_channel,mpim,im',
      limit: params.limit ?? 200,
      exclude_archived: params.exclude_archived ?? false,
    };
    if (params.cursor) {
      body.cursor = params.cursor;
    }
    const data = await slackApi<{
      channels?: RawConversation[];
      response_metadata?: { next_cursor: string };
    }>('users.conversations', body);
    return {
      conversations: (data.channels ?? []).map(c => ({
        id: c.id ?? '',
        name: c.name,
        is_channel: c.is_channel ?? false,
        is_group: c.is_group ?? false,
        is_im: c.is_im ?? false,
        is_mpim: c.is_mpim ?? false,
        is_private: c.is_private ?? false,
        is_archived: c.is_archived ?? false,
        user: c.user,
        num_members: c.num_members,
        created: c.created,
      })),
      response_metadata: data.response_metadata?.next_cursor
        ? { next_cursor: data.response_metadata.next_cursor }
        : undefined,
    };
  },
});

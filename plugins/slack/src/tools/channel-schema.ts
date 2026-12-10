import { z } from 'zod';

/**
 * Shared Zod schema for a Slack channel object — used by list-channels, get-channel-info,
 * and any other tool that returns channel data.
 */
export const channelSchema = z.object({
  id: z.string().describe('Channel ID (e.g., C01234567)'),
  name: z.string().describe('Channel name without the # prefix'),
  is_channel: z.boolean().describe('Whether this is a public channel'),
  is_private: z.boolean().describe('Whether this is a private channel'),
  num_members: z.number().describe('Number of members in the channel'),
  topic: z
    .object({
      value: z.string().describe('Channel topic text'),
    })
    .describe('Channel topic'),
  purpose: z
    .object({
      value: z.string().describe('Channel purpose text'),
    })
    .describe('Channel purpose'),
});

/**
 * Shared Zod schema for a Slack message object — used by read-messages, read-thread,
 * and any other tool that returns message data.
 */
export const messageSchema = z.object({
  type: z.string().describe('Message type (e.g., "message")'),
  user: z.string().optional().describe('User ID who sent the message'),
  text: z.string().describe('Message text content'),
  ts: z.string().describe('Message timestamp — unique message identifier'),
  thread_ts: z.string().optional().describe('Parent message timestamp — present on thread parents and replies'),
  reply_count: z.number().optional().describe('Number of replies — present on thread parents'),
  reply_users_count: z.number().optional().describe('Number of distinct repliers — present on thread parents'),
  latest_reply: z.string().optional().describe('Timestamp of the latest reply — present on thread parents'),
  subtype: z.string().optional().describe('Message subtype (e.g., "bot_message", "channel_join", "thread_broadcast")'),
  bot_id: z.string().optional().describe('Bot ID — present on bot posts'),
  app_id: z.string().optional().describe('App ID — present on app posts'),
  username: z.string().optional().describe('Display name override — present on some bot posts'),
  edited: z
    .object({
      user: z.string().optional().describe('User ID who last edited the message'),
      ts: z.string().optional().describe('Timestamp of the last edit'),
    })
    .optional()
    .describe('Edit info — present if the message was edited'),
  reactions: z
    .array(
      z.object({
        name: z.string().describe('Emoji name without colons'),
        count: z.number().describe('Number of reactions with this emoji'),
        users: z.array(z.string()).describe('User IDs who reacted (Slack may truncate long lists)'),
      }),
    )
    .optional()
    .describe('Reactions on the message'),
  files: z
    .array(
      z.object({
        id: z.string().describe('File ID'),
        name: z.string().optional().describe('File name'),
        title: z.string().optional().describe('File title'),
        filetype: z.string().optional().describe('File type (e.g., "png", "pdf")'),
        size: z.number().optional().describe('File size in bytes'),
      }),
    )
    .optional()
    .describe('Files attached to the message (metadata only, no URLs)'),
});

/** Raw Slack message as returned by conversations.history / conversations.replies (fields we pass through). */
export interface RawSlackMessage {
  type?: string;
  user?: string;
  text?: string;
  ts?: string;
  thread_ts?: string;
  reply_count?: number;
  reply_users_count?: number;
  latest_reply?: string;
  subtype?: string;
  bot_id?: string;
  app_id?: string;
  username?: string;
  edited?: { user?: string; ts?: string };
  reactions?: { name?: string; count?: number; users?: string[] }[];
  files?: { id?: string; name?: string; title?: string; filetype?: string; size?: number }[];
}

/**
 * Map a raw Slack message to the message output shape. The original fields (type, user, text, ts)
 * behave exactly as before; the extra fields are included only when Slack sent them.
 */
export const mapMessage = (m: RawSlackMessage): z.infer<typeof messageSchema> => {
  const out: z.infer<typeof messageSchema> = {
    type: m.type ?? 'message',
    user: m.user,
    text: m.text ?? '',
    ts: m.ts ?? '',
  };
  if (m.thread_ts !== undefined) out.thread_ts = m.thread_ts;
  if (m.reply_count !== undefined) out.reply_count = m.reply_count;
  if (m.reply_users_count !== undefined) out.reply_users_count = m.reply_users_count;
  if (m.latest_reply !== undefined) out.latest_reply = m.latest_reply;
  if (m.subtype !== undefined) out.subtype = m.subtype;
  if (m.bot_id !== undefined) out.bot_id = m.bot_id;
  if (m.app_id !== undefined) out.app_id = m.app_id;
  if (m.username !== undefined) out.username = m.username;
  if (m.edited) out.edited = { user: m.edited.user, ts: m.edited.ts };
  if (m.reactions?.length) {
    out.reactions = m.reactions.map(r => ({ name: r.name ?? '', count: r.count ?? 0, users: r.users ?? [] }));
  }
  if (m.files?.length) {
    out.files = m.files.map(f => ({
      id: f.id ?? '',
      name: f.name,
      title: f.title,
      filetype: f.filetype,
      size: f.size,
    }));
  }
  return out;
};

/**
 * Shared Zod schema for Slack pagination metadata — used by list-channels, list-members,
 * list-users, read-messages, read-thread, and any other tool with cursor-based pagination.
 */
export const paginationMetadataSchema = z
  .object({
    next_cursor: z.string().describe('Cursor for the next page of results — empty string if no more pages'),
  })
  .optional()
  .describe('Pagination metadata');

export interface SlackChannel {
  id: string;
  name: string;
  is_channel: boolean;
  is_private: boolean;
  num_members: number;
  topic: { value: string };
  purpose: { value: string };
}

/**
 * Map a raw Slack channel object to a defensively-typed channel shape.
 */
export const mapChannel = (c: Partial<SlackChannel>): z.infer<typeof channelSchema> => ({
  id: c.id ?? '',
  name: c.name ?? '',
  is_channel: c.is_channel ?? false,
  is_private: c.is_private ?? false,
  num_members: c.num_members ?? 0,
  topic: { value: c.topic?.value ?? '' },
  purpose: { value: c.purpose?.value ?? '' },
});

/**
 * Channel blocklist: calls that name a listed channel are refused, and anything that belongs to
 * a listed channel is removed from what Slack returns. Every tool goes through slackApi, which
 * calls `refusal` before the request and `strip` on the response.
 *
 * This file has no imports, so `node --test` can load it without a build.
 */
export interface BlockedChannel {
  id: string;
  name: string;
}

type Json = Record<string, unknown>;

/** Request parameters that can hold a channel (an id, a #name, or a comma-separated list of ids). */
const CHANNEL_PARAMS = ['channel', 'channel_id', 'channels', 'channel_ids', 'conversation_id'];
/** Fields that say which channel an item in a response belongs to. */
const OWNER_FIELDS = ['channel', 'channel_id', 'conversation_id'];
const LINK_FIELDS = ['permalink', 'from_url', 'original_url'];
const MEMBERSHIP_FIELDS = ['channels', 'groups', 'ims'];

export const refusalText = (c: BlockedChannel): string =>
  `Refused: #${c.name} is on Rai's Slack channel blocklist, so agents stay out of it. Nothing was read or sent. Don't try another route.`;

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

const matchName = (value: string, list: readonly BlockedChannel[]): BlockedChannel | undefined => {
  const v = value.trim().replace(/^#/, '').toLowerCase();
  return list.find(c => c.id.toLowerCase() === v || c.name.toLowerCase() === v);
};

/** The blocked channel a request names, if any. */
export const refusal = (method: string, params: Json, list: readonly BlockedChannel[]): BlockedChannel | undefined => {
  for (const key of CHANNEL_PARAMS) {
    const value = params[key];
    const parts = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
    for (const part of parts) {
      const hit = typeof part === 'string' ? matchName(part, list) : undefined;
      if (hit) return hit;
    }
  }
  if (method.startsWith('search.') && typeof params.query === 'string') {
    // `in:<#C123|name>`, `in:#name`, `in:name`, `in:C123`. A leading minus excludes the channel, which is fine.
    for (const m of params.query.matchAll(/(^|[\s(])in:\s*"?(?:<#([A-Z0-9]+)(?:\|[^>]*)?>|#?([^\s")]+))/gi)) {
      const hit = matchName(m[2] ?? m[3] ?? '', list);
      if (hit) return hit;
    }
  }
  return undefined;
};

/** Ask Slack itself to leave the blocked channels out, so totals and page counts don't count them. */
export const excludeFromQuery = (query: string, list: readonly BlockedChannel[]): string =>
  [query, ...list.map(c => `-in:<#${c.id}>`)].join(' ');

const owner = (o: Json, list: readonly BlockedChannel[]): BlockedChannel | undefined =>
  list.find(c => {
    if (o.id === c.id) return true;
    for (const f of OWNER_FIELDS) {
      const v = o[f];
      if (v === c.id || (isObject(v) && v.id === c.id)) return true;
    }
    for (const f of LINK_FIELDS) {
      const v = o[f];
      if (typeof v === 'string' && v.includes(`/archives/${c.id}`)) return true;
    }
    for (const f of MEMBERSHIP_FIELDS) {
      const v = o[f];
      if (Array.isArray(v) && v.includes(c.id)) return true;
    }
    const shares = o.shares;
    return isObject(shares) && Object.values(shares).some(s => isObject(s) && c.id in s);
  });

/**
 * Remove everything that belongs to a blocked channel from a response, in place. A message elsewhere that
 * only links to the channel keeps its text; the preview Slack attaches to such a link is removed.
 * Returns the channel when the response as a whole, or its single object, belongs to one: refuse that call.
 */
export const strip = (data: Json, list: readonly BlockedChannel[]): BlockedChannel | undefined => {
  const whole = owner(data, list);
  if (whole) return whole;
  for (const value of Object.values(data)) {
    const hit = isObject(value) ? owner(value, list) : undefined;
    if (hit) return hit;
  }
  clean(data, list);
  return undefined;
};

const clean = (value: unknown, list: readonly BlockedChannel[]): void => {
  if (Array.isArray(value)) {
    for (let i = value.length - 1; i >= 0; i--) {
      const item: unknown = value[i];
      if ((isObject(item) && owner(item, list)) || list.some(c => c.id === item)) value.splice(i, 1);
      else clean(item, list);
    }
    return;
  }
  if (!isObject(value)) return;
  for (const [key, child] of Object.entries(value)) {
    if (list.some(c => c.id === key) || (isObject(child) && owner(child, list))) delete value[key];
    else clean(child, list);
  }
};

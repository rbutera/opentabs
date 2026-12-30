import { slackApi } from '../slack-api.js';
import { defineTool } from '@opentabs-dev/plugin-sdk';
import { z } from 'zod';

export const getFileInfo = defineTool({
  name: 'get_file_info',
  displayName: 'Get File Info',
  description: 'Get the name, type and channels of a Slack file or canvas by its ID (read-only, no content)',
  summary: 'Get metadata for a file',
  icon: 'file',
  group: 'Files',
  input: z.object({
    file: z.string().min(1).describe('File ID (e.g., F01234567)'),
  }),
  output: z.object({
    id: z.string().describe('File ID'),
    name: z.string().describe('File name'),
    filetype: z.string().describe('File type'),
    channels: z.array(z.string()).describe('IDs of the channels and DMs the file is shared in'),
  }),
  handle: async params => {
    const data = await slackApi<{
      file?: {
        id?: string;
        name?: string;
        filetype?: string;
        channels?: string[];
        groups?: string[];
        ims?: string[];
      };
    }>('files.info', { file: params.file });
    const f = data.file ?? {};
    return {
      id: f.id ?? params.file,
      name: f.name ?? '',
      filetype: f.filetype ?? '',
      channels: [...(f.channels ?? []), ...(f.groups ?? []), ...(f.ims ?? [])],
    };
  },
});

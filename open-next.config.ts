import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import cloudflareNodeWrapper from './src/shared/opennext/cloudflare-node-wrapper';

const config = defineCloudflareConfig();

export default {
  ...config,
  default: {
    ...config.default,
    // A copy of the adapter's wrapper that drops chunks written after the client left (#154, ADR-0091).
    override: { ...config.default.override, wrapper: () => cloudflareNodeWrapper },
  },
  // The edge compile of this file runs for the browser: the wrapper's `node:stream` stays an import for workerd.
  edgeExternals: [...(config.edgeExternals ?? []), 'node:stream'],
  // The adapter's check wants the string "cloudflare-node"; it only warns with this flag (ADR-0091).
  cloudflare: { ...config.cloudflare, dangerousDisableConfigValidation: true },
  buildCommand: 'pnpm exec next build',
};

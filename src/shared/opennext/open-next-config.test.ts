import { describe, expect, it } from 'vitest';
import config from '../../../open-next.config';
import cloudflareNodeWrapper from './cloudflare-node-wrapper';

// open-next.config.ts turns the adapter's own check (ensureCloudflareConfig) into a warning, because
// the check wants the string "cloudflare-node" for the default wrapper (ADR-0091). This test keeps every
// other requirement of that check, so drift still fails here instead of passing the build.
describe('open-next.config', () => {
  const dft = config.default.override;
  const mw = config.middleware as {
    external?: boolean;
    override: { wrapper?: unknown; converter?: unknown; proxyExternalRequest?: unknown };
  };

  it('default の wrapper は、写した cloudflare-node の wrapper を返す関数', async () => {
    expect(typeof dft.wrapper).toBe('function');
    expect(await (dft.wrapper as () => unknown)()).toBe(cloudflareNodeWrapper);
  });

  it('default の converter・proxyExternalRequest は、アダプターが求める値', () => {
    expect(dft.converter).toBe('edge');
    expect(dft.proxyExternalRequest).toBe('fetch');
  });

  it('default の incrementalCache・tagCache・queue は、アダプターが許す値', () => {
    expect(dft.incrementalCache === 'dummy' || typeof dft.incrementalCache === 'function').toBe(
      true,
    );
    expect(dft.tagCache === 'dummy' || typeof dft.tagCache === 'function').toBe(true);
    expect(dft.queue === 'dummy' || dft.queue === 'direct' || typeof dft.queue === 'function').toBe(
      true,
    );
  });

  it('middleware は external で、cloudflare-edge の wrapper・edge の converter・fetch の proxyExternalRequest', () => {
    expect(mw.external).toBe(true);
    expect(mw.override.wrapper).toBe('cloudflare-edge');
    expect(mw.override.converter).toBe('edge');
    expect(mw.override.proxyExternalRequest).toBe('fetch');
  });

  it('edgeExternals に node:crypto と node:stream がある', () => {
    expect(config.edgeExternals).toContain('node:crypto');
    expect(config.edgeExternals).toContain('node:stream');
  });
});

import { describe, expect, it } from 'vitest';
import { parseBody } from '../src/lib/spotify';

describe('Spotify response parsing', () => {
  it('ignores a plain-text body (play command)', async () => {
    const r = new Response('HjxOXUQxTY_k2lQYsQ0V9xMFEWU', { status: 200, headers: { 'content-type': 'text/plain' } });
    expect(await parseBody(r)).toBeNull();
  });
  it('ignores invalid JSON even when labelled JSON', async () => {
    const r = new Response('HjxOXUQx', { status: 200, headers: { 'content-type': 'application/json' } });
    expect(await parseBody(r)).toBeNull();
  });
  it('parses real JSON', async () => {
    const r = new Response('{"is_playing":true}', { status: 200, headers: { 'content-type': 'application/json; charset=utf-8' } });
    expect(await parseBody(r)).toEqual({ is_playing: true });
  });
});

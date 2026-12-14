import { expect, it, vi } from 'vitest';
vi.mock('./spotifyApi', () => ({}));
vi.mock('./player', () => ({}));
import { pickConnectDevice } from './connect';

const d = (id: string, type: string, is_active = false) => ({ id, type, is_active, name: id });

it('sur téléphone, préfère l’app Spotify du téléphone', () => {
  expect(pickConnectDevice([d('mac', 'Computer', true), d('iphone', 'Smartphone')], null, true)?.id).toBe('iphone');
  expect(pickConnectDevice([d('mac', 'Computer', true), d('iphone', 'Smartphone')], null, false)?.id).toBe('mac');
  expect(pickConnectDevice([d('web', 'Computer')], 'web', true)).toBeNull();
});

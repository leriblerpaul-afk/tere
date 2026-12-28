import { parseAuthCallback } from '../auth';

// jest remonte ces mocks avant les imports
jest.mock('expo-web-browser', () => ({ maybeCompleteAuthSession: jest.fn(), openAuthSessionAsync: jest.fn() }));
jest.mock('../supabase', () => ({ supabase: { auth: {} } }));

describe('parseAuthCallback', () => {
  it('lit le code PKCE', () => {
    expect(parseAuthCallback('tere://auth/callback?code=abc-123')).toEqual({ code: 'abc-123' });
  });
  it('lit une erreur renvoyée par Google ou Supabase', () => {
    expect(parseAuthCallback('tere://auth/callback?error=access_denied&error_description=Acc%C3%A8s+refus%C3%A9')).toEqual({
      error: 'Accès refusé',
    });
  });
  it('lit aussi le fragment', () => {
    expect(parseAuthCallback('tere://auth/callback#error=server_error')).toEqual({ error: 'server_error' });
  });
  it('renvoie null sans paramètre', () => {
    expect(parseAuthCallback('tere://auth/callback')).toBeNull();
  });
});

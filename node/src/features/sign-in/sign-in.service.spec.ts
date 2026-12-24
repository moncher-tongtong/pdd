import { challengeOf } from './sign-in.service.js';

describe('PKCE', () => {
  it('RFC 7636의 예와 같은 값을 내놓아요', () => {
    expect(challengeOf('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });
});

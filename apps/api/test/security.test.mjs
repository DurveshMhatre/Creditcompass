import assert from 'node:assert/strict';
import { describe, it, before } from 'node:test';
import { generateKeyPair, SignJWT, createLocalJWKSet, exportJWK } from 'jose';
import { JwtService } from '../dist/auth/jwt.service.js';
import { JwtAuthGuard } from '../dist/auth/jwt-auth.guard.js';

const ISSUER = 'https://example-project.supabase.co/auth/v1';
const AUDIENCE = 'authenticated';
const USER_A = '11111111-1111-4111-8111-111111111111';

function makeExecutionContext(headers = {}) {
  const request = { headers };
  return {
    request,
    ctx: {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    },
  };
}

describe('JWT verification & JwtAuthGuard security tests', () => {
  let privateKey;
  let wrongPrivateKey;
  let keyResolver;
  let jwtService;
  let guard;

  before(async () => {
    const pair = await generateKeyPair('RS256');
    const wrongPair = await generateKeyPair('RS256');
    privateKey = pair.privateKey;
    wrongPrivateKey = wrongPair.privateKey;

    const publicJwk = await exportJWK(pair.publicKey);
    publicJwk.kid = 'test-key-1';
    publicJwk.alg = 'RS256';
    publicJwk.use = 'sig';

    keyResolver = createLocalJWKSet({ keys: [publicJwk] });
    jwtService = new JwtService({ keyResolver, issuer: ISSUER, audience: AUDIENCE });
    guard = new JwtAuthGuard(jwtService);
  });

  async function signToken({
    key = privateKey,
    sub = USER_A,
    iss = ISSUER,
    aud = AUDIENCE,
    exp = '5m',
    role = 'authenticated',
  } = {}) {
    return new SignJWT({ role })
      .setProtectedHeader({ alg: 'RS256', kid: 'test-key-1' })
      .setSubject(sub)
      .setIssuer(iss)
      .setAudience(aud)
      .setIssuedAt()
      .setExpirationTime(exp)
      .sign(key);
  }

  it('rejects missing Authorization header with 401', async () => {
    const { ctx } = makeExecutionContext({});
    await assert.rejects(() => guard.canActivate(ctx), (err) => {
      assert.equal(err.getStatus(), 401);
      assert.equal(err.getResponse().error.code, 'AUTH_MISSING_TOKEN');
      return true;
    });
  });

  it('rejects malformed Bearer token with 401', async () => {
    const { ctx } = makeExecutionContext({ authorization: 'Bearer not-a-jwt' });
    await assert.rejects(() => guard.canActivate(ctx), (err) => {
      assert.equal(err.getStatus(), 401);
      assert.equal(err.getResponse().error.code, 'AUTH_INVALID_TOKEN');
      return true;
    });
  });

  it('rejects forged signature (wrong key) with 401', async () => {
    const token = await signToken({ key: wrongPrivateKey });
    const { ctx } = makeExecutionContext({ authorization: `Bearer ${token}` });
    await assert.rejects(() => guard.canActivate(ctx), (err) => {
      assert.equal(err.getStatus(), 401);
      return true;
    });
  });

  it('rejects expired JWT with 401', async () => {
    const token = await signToken({ exp: Math.floor(Date.now() / 1000) - 60 });
    const { ctx } = makeExecutionContext({ authorization: `Bearer ${token}` });
    await assert.rejects(() => guard.canActivate(ctx), (err) => {
      assert.equal(err.getStatus(), 401);
      return true;
    });
  });

  it('rejects wrong audience JWT with 401', async () => {
    const token = await signToken({ aud: 'wrong-audience' });
    const { ctx } = makeExecutionContext({ authorization: `Bearer ${token}` });
    await assert.rejects(() => guard.canActivate(ctx), (err) => {
      assert.equal(err.getStatus(), 401);
      return true;
    });
  });

  it('rejects wrong issuer JWT with 401', async () => {
    const token = await signToken({ iss: 'https://evil.example.com/auth/v1' });
    const { ctx } = makeExecutionContext({ authorization: `Bearer ${token}` });
    await assert.rejects(() => guard.canActivate(ctx), (err) => {
      assert.equal(err.getStatus(), 401);
      return true;
    });
  });

  it('rejects non-UUID sub claim with 401', async () => {
    const token = await signToken({ sub: 'not-a-uuid' });
    const { ctx } = makeExecutionContext({ authorization: `Bearer ${token}` });
    await assert.rejects(() => guard.canActivate(ctx), (err) => {
      assert.equal(err.getStatus(), 401);
      return true;
    });
  });

  it('accepts valid RS256 JWT and sets verified authUser', async () => {
    const token = await signToken();
    const { ctx, request } = makeExecutionContext({ authorization: `Bearer ${token}` });
    const allowed = await guard.canActivate(ctx);
    assert.equal(allowed, true);
    assert.deepEqual(request.authUser, { userId: USER_A, role: 'authenticated' });
  });

  it('fails closed when JwtService is unconfigured', async () => {
    const unconfigured = new JwtService({});
    const unconfiguredGuard = new JwtAuthGuard(unconfigured);
    const token = await signToken();
    const { ctx } = makeExecutionContext({ authorization: `Bearer ${token}` });
    await assert.rejects(() => unconfiguredGuard.canActivate(ctx), (err) => {
      assert.equal(err.getStatus(), 401);
      return true;
    });
  });
});

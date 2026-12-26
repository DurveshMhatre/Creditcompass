import assert from 'node:assert/strict';
import { describe, it, before } from 'node:test';
import { generateKeyPair, SignJWT, createLocalJWKSet, exportJWK } from 'jose';
import {
  createSupabaseMfaStatusResolver,
  JwtService,
} from '../dist/auth/jwt.service.js';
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
    aal,
  } = {}) {
    const payload = aal ? { role, aal } : { role };
    return new SignJWT(payload)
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

  it('exposes aal on the verified authUser when the token carries it', async () => {
    const token = await signToken({ aal: 'aal2' });
    const { ctx, request } = makeExecutionContext({ authorization: `Bearer ${token}` });
    await guard.canActivate(ctx);
    assert.deepEqual(request.authUser, { userId: USER_A, role: 'authenticated', aal: 'aal2' });
  });

  it('rejects an AAL1 token when the user has a verified TOTP factor', async () => {
    let lookedUpUser;
    const mfaService = new JwtService({
      keyResolver,
      issuer: ISSUER,
      audience: AUDIENCE,
      mfaStatusResolver: async (userId) => {
        lookedUpUser = userId;
        return true;
      },
    });
    const mfaGuard = new JwtAuthGuard(mfaService);
    const token = await signToken({ aal: 'aal1' });
    const { ctx, request } = makeExecutionContext({ authorization: `Bearer ${token}` });
    await assert.rejects(() => mfaGuard.canActivate(ctx), (err) => {
      assert.equal(err.getStatus(), 401);
      assert.equal(err.getResponse().error.code, 'AUTH_MFA_REQUIRED');
      return true;
    });
    assert.equal(lookedUpUser, USER_A);
    assert.equal(request.authUser, undefined);
  });

  it('rejects a token with no aal claim when the user has a verified TOTP factor', async () => {
    const mfaService = new JwtService({
      keyResolver,
      issuer: ISSUER,
      audience: AUDIENCE,
      mfaStatusResolver: async () => true,
    });
    const mfaGuard = new JwtAuthGuard(mfaService);
    const token = await signToken();
    const { ctx } = makeExecutionContext({ authorization: `Bearer ${token}` });
    await assert.rejects(() => mfaGuard.canActivate(ctx), (err) => {
      assert.equal(err.getStatus(), 401);
      assert.equal(err.getResponse().error.code, 'AUTH_MFA_REQUIRED');
      return true;
    });
  });

  it('accepts an AAL1 token when the user has no verified TOTP factor', async () => {
    const mfaService = new JwtService({
      keyResolver,
      issuer: ISSUER,
      audience: AUDIENCE,
      mfaStatusResolver: async () => false,
    });
    const mfaGuard = new JwtAuthGuard(mfaService);
    const token = await signToken({ aal: 'aal1' });
    const { ctx, request } = makeExecutionContext({ authorization: `Bearer ${token}` });
    assert.equal(await mfaGuard.canActivate(ctx), true);
    assert.deepEqual(request.authUser, { userId: USER_A, role: 'authenticated', aal: 'aal1' });
  });

  it('accepts an AAL2 token for an MFA-enrolled user without a factor lookup', async () => {
    let lookupCalls = 0;
    const mfaService = new JwtService({
      keyResolver,
      issuer: ISSUER,
      audience: AUDIENCE,
      mfaStatusResolver: async () => {
        lookupCalls += 1;
        return true;
      },
    });
    const mfaGuard = new JwtAuthGuard(mfaService);
    const token = await signToken({ aal: 'aal2' });
    const { ctx, request } = makeExecutionContext({ authorization: `Bearer ${token}` });
    assert.equal(await mfaGuard.canActivate(ctx), true);
    assert.equal(lookupCalls, 0);
    assert.deepEqual(request.authUser, { userId: USER_A, role: 'authenticated', aal: 'aal2' });
  });

  it('fails closed with 503 when MFA status lookup fails', async () => {
    const mfaService = new JwtService({
      keyResolver,
      issuer: ISSUER,
      audience: AUDIENCE,
      mfaStatusResolver: async () => {
        throw new Error('lookup unavailable');
      },
    });
    const mfaGuard = new JwtAuthGuard(mfaService);
    const token = await signToken({ aal: 'aal1' });
    const { ctx, request } = makeExecutionContext({ authorization: `Bearer ${token}` });
    await assert.rejects(() => mfaGuard.canActivate(ctx), (err) => {
      assert.equal(err.getStatus(), 503);
      assert.equal(err.getResponse().error.code, 'AUTH_MFA_STATUS_UNAVAILABLE');
      return true;
    });
    assert.equal(request.authUser, undefined);
  });

  it('Supabase MFA resolver calls the admin user factors endpoint and detects verified TOTP only', async () => {
    const calls = [];
    const resolver = createSupabaseMfaStatusResolver({
      supabaseUrl: 'https://project.supabase.co/',
      serviceRoleKey: 'test-service-role-key',
      fetchImpl: async (url, init) => {
        calls.push({ url: String(url), init });
        return new Response(
          JSON.stringify([
            { factor_type: 'totp', status: 'unverified' },
            { factor_type: 'totp', status: 'verified' },
          ]),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      },
    });
    assert.equal(await resolver(USER_A), true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, `https://project.supabase.co/auth/v1/admin/users/${USER_A}/factors`);
    assert.equal(calls[0].init.headers.apikey, 'test-service-role-key');
    assert.equal(calls[0].init.headers.authorization, 'Bearer test-service-role-key');
  });

  it('Supabase MFA resolver returns false when only unverified TOTP factors exist', async () => {
    const resolver = createSupabaseMfaStatusResolver({
      supabaseUrl: 'https://project.supabase.co',
      serviceRoleKey: 'test-service-role-key',
      fetchImpl: async () =>
        new Response(
          JSON.stringify([{ factor_type: 'totp', status: 'unverified' }]),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    });
    assert.equal(await resolver(USER_A), false);
  });

  it('Supabase MFA resolver throws on a failed admin lookup so the guard fails closed', async () => {
    const resolver = createSupabaseMfaStatusResolver({
      supabaseUrl: 'https://project.supabase.co',
      serviceRoleKey: 'test-service-role-key',
      fetchImpl: async () => new Response('{}', { status: 500 }),
    });
    await assert.rejects(() => resolver(USER_A), /status 500/);
  });

  it('Supabase MFA resolver throws on an unexpected factors payload so the guard fails closed', async () => {
    const resolver = createSupabaseMfaStatusResolver({
      supabaseUrl: 'https://project.supabase.co',
      serviceRoleKey: 'test-service-role-key',
      fetchImpl: async () =>
        new Response(JSON.stringify({ factors: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    });
    await assert.rejects(() => resolver(USER_A), /unexpected payload/);
  });

  it('Supabase MFA resolver caches successful lookups per user until the short TTL expires', async () => {
    let calls = 0;
    let clock = 1_000;
    const resolver = createSupabaseMfaStatusResolver({
      supabaseUrl: 'https://project.supabase.co',
      serviceRoleKey: 'test-service-role-key',
      cacheTtlMs: 30_000,
      now: () => clock,
      fetchImpl: async () => {
        calls += 1;
        return new Response(
          JSON.stringify([{ factor_type: 'totp', status: 'verified' }]),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      },
    });
    assert.equal(await resolver(USER_A), true);
    clock += 29_999;
    assert.equal(await resolver(USER_A), true);
    assert.equal(calls, 1);
    // Another user still gets their own lookup and does not reuse USER_A's entry.
    await resolver('22222222-2222-4222-8222-222222222222');
    assert.equal(calls, 2);
    clock += 2;
    assert.equal(await resolver(USER_A), true);
    assert.equal(calls, 3);
  });

  it('Supabase MFA resolver deduplicates concurrent lookups for the same user', async () => {
    let calls = 0;
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const resolver = createSupabaseMfaStatusResolver({
      supabaseUrl: 'https://project.supabase.co',
      serviceRoleKey: 'test-service-role-key',
      fetchImpl: async () => {
        calls += 1;
        await gate;
        return new Response(
          JSON.stringify([{ factor_type: 'totp', status: 'verified' }]),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      },
    });
    const pending = Promise.all([resolver(USER_A), resolver(USER_A), resolver(USER_A)]);
    release();
    assert.deepEqual(await pending, [true, true, true]);
    assert.equal(calls, 1);
  });

  it('Supabase MFA resolver never caches failures and retries on the next call', async () => {
    let attempts = 0;
    const resolver = createSupabaseMfaStatusResolver({
      supabaseUrl: 'https://project.supabase.co',
      serviceRoleKey: 'test-service-role-key',
      fetchImpl: async () => {
        attempts += 1;
        if (attempts === 1) return new Response('{}', { status: 503 });
        return new Response(
          JSON.stringify([{ factor_type: 'totp', status: 'verified' }]),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      },
    });
    await assert.rejects(() => resolver(USER_A), /status 503/);
    assert.equal(await resolver(USER_A), true);
    assert.equal(attempts, 2);
  });

  it('Supabase MFA resolver keeps its cache bounded', async () => {
    const calls = [];
    const resolver = createSupabaseMfaStatusResolver({
      supabaseUrl: 'https://project.supabase.co',
      serviceRoleKey: 'test-service-role-key',
      maxCacheEntries: 2,
      fetchImpl: async (url) => {
        calls.push(String(url));
        return new Response(
          JSON.stringify([{ factor_type: 'totp', status: 'verified' }]),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      },
    });
    const first = '11111111-1111-4111-8111-111111111111';
    const second = '22222222-2222-4222-8222-222222222222';
    const third = '33333333-3333-4333-8333-333333333333';
    await resolver(first);
    await resolver(second);
    await resolver(third);
    // The oldest entry was evicted, so it must be looked up again.
    await resolver(first);
    assert.equal(calls.length, 4);
  });
});

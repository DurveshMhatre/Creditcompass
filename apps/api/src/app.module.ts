import { DynamicModule, Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { JwtAuthGuard } from './auth/jwt-auth.guard.js';
import { JwtService } from './auth/jwt.service.js';
import type { AppEnv } from './config/env.js';
import { DatabaseService } from './db/database.service.js';
import { RlsProbeController } from './probe/rls-probe.controller.js';

@Module({})
export class AppModule {
  static register(env: AppEnv): DynamicModule {
    const issuer =
      env.SUPABASE_JWT_ISSUER ??
      (env.SUPABASE_URL ? `${env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1` : undefined);
    const jwksUrl =
      env.SUPABASE_JWKS_URL ??
      (env.SUPABASE_URL
        ? `${env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1/.well-known/jwks.json`
        : undefined);

    return {
      module: AppModule,
      controllers: [AppController, RlsProbeController],
      providers: [
        {
          provide: DatabaseService,
          useFactory: () => new DatabaseService(env.DATABASE_URL, env.DB_HEALTH_TIMEOUT_MS),
        },
        {
          provide: JwtService,
          useFactory: () =>
            new JwtService({
              jwksUrl,
              issuer,
              audience: env.SUPABASE_JWT_AUDIENCE,
            }),
        },
        JwtAuthGuard,
      ],
    };
  }
}

import { Controller, Delete, Inject, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.service.js';
import { AccountService } from './account.service.js';

/**
 * Account deletion is irreversible and self-only. It removes all app-owned data
 * inside a single RLS transaction and removes the Supabase Auth identity when
 * server-only Admin API credentials are configured.
 */
@Controller('api/v1/account')
@UseGuards(JwtAuthGuard)
export class AccountController {
  constructor(@Inject(AccountService) private readonly accountService: AccountService) {}

  @Delete('me')
  async deleteMe(@CurrentUser() user: AuthUser) {
    const result = await this.accountService.deleteUserAccount(user.userId);
    const authIdentityRemoval = await this.accountService.removeAuthIdentity(user.userId);
    return { ...result, authIdentityRemoval };
  }
}

import { Controller, Delete, Inject, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.service.js';
import { AccountService } from './account.service.js';

/**
 * Account deletion is irreversible and self-only. It removes app-owned data;
 * Supabase Auth identity deletion remains a founder-run production step.
 */
@Controller('api/v1/account')
@UseGuards(JwtAuthGuard)
export class AccountController {
  constructor(@Inject(AccountService) private readonly accountService: AccountService) {}

  @Delete('me')
  async deleteMe(@CurrentUser() user: AuthUser) {
    const result = await this.accountService.deleteUserAccount(user.userId);
    return { ...result, authIdentityRemoval: 'founder_run_required' as const };
  }
}

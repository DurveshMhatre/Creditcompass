import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser } from './current-user.decorator.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import type { AuthUser } from './jwt.service.js';

@Controller('api/v1')
export class MeController {
  /**
   * Returns the verified identity derived strictly from the Bearer JWT.
   * Never trusts client-supplied userId params, headers, or bodies.
   */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMe(@CurrentUser() user: AuthUser) {
    return {
      userId: user.userId,
      role: user.role,
    };
  }
}

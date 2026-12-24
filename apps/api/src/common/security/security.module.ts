import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditController } from './audit.controller';
import { AuditInterceptor } from './audit.interceptor';
import { LoginGuardService } from './login-guard.service';

@Global()
@Module({
  controllers: [AuditController],
  providers: [LoginGuardService, { provide: APP_INTERCEPTOR, useClass: AuditInterceptor }],
  exports: [LoginGuardService],
})
export class SecurityModule {}

import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditController } from './audit.controller';
import { AuditInterceptor } from './audit.interceptor';
import { LoginGuardService } from './login-guard.service';
import { SecurityAlertsService } from './security-alerts.service';

@Global()
@Module({
  controllers: [AuditController],
  providers: [LoginGuardService, SecurityAlertsService, { provide: APP_INTERCEPTOR, useClass: AuditInterceptor }],
  exports: [LoginGuardService, SecurityAlertsService],
})
export class SecurityModule {}

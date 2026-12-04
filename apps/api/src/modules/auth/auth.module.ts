import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { CustomerJwtStrategy, StaffJwtStrategy } from './jwt.strategies';

@Module({
  imports: [PassportModule, JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService, StaffJwtStrategy, CustomerJwtStrategy],
  exports: [AuthService],
})
export class AuthModule {}

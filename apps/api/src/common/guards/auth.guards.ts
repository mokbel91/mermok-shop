import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class StaffAuthGuard extends AuthGuard('staff-jwt') {}

@Injectable()
export class CustomerAuthGuard extends AuthGuard('customer-jwt') {}

/** Attaches the customer if a valid token is present, otherwise continues as guest. */
@Injectable()
export class OptionalCustomerGuard extends AuthGuard('customer-jwt') {
  handleRequest<TUser>(_err: unknown, user: TUser): TUser {
    return user;
  }

  canActivate(context: ExecutionContext) {
    return Promise.resolve(super.canActivate(context) as Promise<boolean>)
      .catch(() => true)
      .then(() => true);
  }
}

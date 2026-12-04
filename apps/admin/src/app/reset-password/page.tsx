'use client';

import { AuthPage } from '@refinedev/antd';
import { AppTitle } from '@/components/AppHeader';

/** Target of the reset email: /reset-password?token=… (token read in authProvider.updatePassword). */
export default function ResetPasswordPage() {
  return <AuthPage type="updatePassword" title={<AppTitle collapsed={false} />} />;
}

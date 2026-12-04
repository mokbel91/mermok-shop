'use client';

import { AuthPage } from '@refinedev/antd';
import { AppTitle } from '@/components/AppHeader';

export default function ForgotPasswordPage() {
  return <AuthPage type="forgotPassword" title={<AppTitle collapsed={false} />} />;
}

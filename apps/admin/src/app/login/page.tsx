'use client';

import { AuthPage } from '@refinedev/antd';
import { AppTitle } from '@/components/AppHeader';

export default function LoginPage() {
  return (
    <AuthPage
      type="login"
      title={<AppTitle collapsed={false} />}
      registerLink={false}
      rememberMe={false}
      forgotPasswordLink={undefined}
      formProps={{ initialValues: { email: '', password: '' } }}
    />
  );
}

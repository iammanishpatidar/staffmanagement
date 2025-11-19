import { OtpPurpose } from './index';
import { expect, test } from 'vitest';

test('OtpPurpose enum values', () => {
  expect(OtpPurpose.EMAIL_VERIFICATION).toBe('email_verification');
  expect(OtpPurpose.PASSWORD_RESET).toBe('password_reset');
  expect(OtpPurpose.TWO_FACTOR_AUTH).toBe('two_factor_auth');
  expect(OtpPurpose.LOGIN_VERIFICATION).toBe('login_verification');
});

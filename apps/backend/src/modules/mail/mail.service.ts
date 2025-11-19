import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private brevoApiKey: string | undefined;
  private brevoApiUrl = 'https://api.brevo.com/v3/smtp/email';

  constructor(private readonly configService: ConfigService) {
    this.brevoApiKey = this.configService.get<string>('BREVO_API_KEY');

    if (!this.brevoApiKey) {
      this.logger.warn(
        'Brevo API key not configured. Emails will be logged to console only.',
      );
    } else {
      this.logger.log('Brevo email service initialized successfully.');
    }
  }

  private async sendEmail(
    to: string,
    subject: string,
    html: string,
    text?: string,
  ): Promise<void> {
    if (!this.brevoApiKey) {
      this.logger.log(`[MOCK EMAIL] To: ${to}, Subject: ${subject}`);
      this.logger.log(`[MOCK EMAIL] Content: ${text || html}`);

      // Extract OTP from content and display prominently
      const otpMatch = text?.match(/(\d{6})/) || html?.match(/(\d{6})/);
      if (otpMatch) {
        this.logger.log(`🔑 OTP CODE FOR ${to}: ${otpMatch[1]}`);
        console.log(`\n🔑 ==========================================`);
        console.log(`🔑 OTP CODE FOR ${to}: ${otpMatch[1]}`);
        console.log(`🔑 ==========================================\n`);
      }

      return;
    }

    try {
      const emailData = {
        sender: {
          name: this.configService.get<string>('APP_BRAND', 'NxtEgdeAI'),
          email: this.configService.get<string>(
            'MAIL_DEFAULT_FROM_EMAIL',
            'noreply@example.com',
          ),
        },
        to: [{ email: to }],
        subject: subject,
        htmlContent: html,
        textContent: text,
      };

      await axios.post(this.brevoApiUrl, emailData, {
        headers: {
          'api-key': this.brevoApiKey,
          'Content-Type': 'application/json',
        },
      });

      this.logger.log(`Email sent successfully to ${to} via Brevo`);

      // Also log OTP for development
      const otpMatch = text?.match(/(\d{6})/) || html?.match(/(\d{6})/);
      if (otpMatch) {
        this.logger.log(`🔑 OTP CODE FOR ${to}: ${otpMatch[1]}`);
        console.log(`\n🔑 ==========================================`);
        console.log(`🔑 OTP CODE FOR ${to}: ${otpMatch[1]}`);
        console.log(`🔑 ==========================================\n`);
      }
    } catch (error: any) {
      this.logger.error(
        `Failed to send email to ${to}:`,
        error.response?.data || error.message,
      );
      throw error;
    }
  }

  async sendStudentEmailVerification(...args: any[]): Promise<void> {
    const [email, otp] = args;
    const subject = 'Verify Your Email Address';
    const html = `
      <h2>Email Verification</h2>
      <p>Your verification code is: <strong>${otp}</strong></p>
      <p>This code will expire in 10 minutes.</p>
    `;
    const text = `Your verification code is: ${otp}. This code will expire in 10 minutes.`;

    await this.sendEmail(email, subject, html, text);
  }

  async sendStudentWelcomeEmail(...args: any[]): Promise<void> {
    const [email] = args;
    const subject = 'Welcome to Our Platform!';
    const html = `
      <h2>Welcome!</h2>
      <p>Your account has been successfully created.</p>
    `;
    const text = 'Welcome! Your account has been successfully created.';

    await this.sendEmail(email, subject, html, text);
  }

  async sendOrganizationWelcomeEmail(...args: any[]): Promise<void> {
    const [email] = args;
    const subject = 'Welcome to Our Platform!';
    const html = `
      <h2>Welcome!</h2>
      <p>Your organization account has been successfully created.</p>
    `;
    const text =
      'Welcome! Your organization account has been successfully created.';

    await this.sendEmail(email, subject, html, text);
  }

  async sendEmailVerification(...args: any[]): Promise<void> {
    const [email, otp] = args;
    const subject = '🔐 Verify Your Email - NxtEgdeAI';
    const html = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Email Verification</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f8fafc; }
          .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.1); }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 30px; text-align: center; }
          .logo { color: #ffffff; font-size: 28px; font-weight: 700; margin: 0; text-shadow: 0 2px 4px rgba(0,0,0,0.3); }
          .content { padding: 40px 30px; }
          .title { color: #1a202c; font-size: 24px; font-weight: 600; margin: 0 0 20px 0; text-align: center; }
          .message { color: #4a5568; font-size: 16px; line-height: 1.6; margin: 0 0 30px 0; text-align: center; }
          .otp-container { background: linear-gradient(135deg, #f7fafc 0%, #edf2f7 100%); border: 2px dashed #cbd5e0; border-radius: 12px; padding: 30px; text-align: center; margin: 30px 0; }
          .otp-code { font-size: 36px; font-weight: 700; color: #2d3748; letter-spacing: 8px; margin: 0; font-family: 'Courier New', monospace; }
          .otp-label { color: #718096; font-size: 14px; margin: 10px 0 0 0; text-transform: uppercase; letter-spacing: 1px; }
          .expiry { color: #e53e3e; font-size: 14px; font-weight: 600; text-align: center; margin: 20px 0; }
          .security-note { background-color: #fff5f5; border-left: 4px solid #f56565; padding: 20px; margin: 30px 0; border-radius: 0 8px 8px 0; }
          .security-note p { margin: 0; color: #742a2a; font-size: 14px; }
          .footer { background-color: #f7fafc; padding: 30px; text-align: center; border-top: 1px solid #e2e8f0; }
          .footer p { color: #718096; font-size: 14px; margin: 0; }
          .company-info { color: #4a5568; font-size: 12px; margin-top: 15px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 class="logo">🚀 NxtEgdeAI</h1>
          </div>
          <div class="content">
            <h2 class="title">Verify Your Email Address</h2>
            <p class="message">
              Welcome to NxtEgdeAI! To complete your account setup and secure your profile, 
              please verify your email address using the code below.
            </p>
            
            <div class="otp-container">
              <div class="otp-code">${otp}</div>
              <p class="otp-label">Verification Code</p>
            </div>
            
            <div class="expiry">⏰ This code will expire in 10 minutes</div>
            
            <div class="security-note">
              <p><strong>🔒 Security Notice:</strong> Never share this code with anyone. NxtEgdeAI will never ask for your verification code via phone or email.</p>
            </div>
            
            <p class="message">
              If you didn't create an account with NxtEgdeAI, please ignore this email or contact our support team.
            </p>
          </div>
          <div class="footer">
            <p>© 2025 NxtEgdeAI. All rights reserved.</p>
            <p class="company-info">
              This email was sent from a secure system. Please do not reply to this email.<br>
              For support, contact us at support@nxtegdeai.com
            </p>
          </div>
        </div>
      </body>
      </html>
    `;
    const text = `
🚀 NxtEgdeAI - Email Verification

Welcome to NxtEgdeAI! 

Your verification code is: ${otp}

This code will expire in 10 minutes.

Security Notice: Never share this code with anyone. NxtEgdeAI will never ask for your verification code via phone or email.

If you didn't create an account with NxtEgdeAI, please ignore this email or contact our support team.

© 2025 NxtEgdeAI. All rights reserved.
For support, contact us at support@nxtegdeai.com
    `;

    await this.sendEmail(email, subject, html, text);
  }

  async sendOrganizationEmailVerification(...args: any[]): Promise<void> {
    const [email, name, otp] = args;

    const safeHtml = (s: string) =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const getFirstName = (full?: string) =>
      (full?.trim()?.split(/\s+/)[0] ?? '').trim();

    const displayName = name?.trim() || 'there';
    const firstName = getFirstName(displayName);
    const subject = '🔐 Verify Your Organization Email - NxtEgdeAI';

    const html = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
        <title>Email Verification</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f8fafc; }
          .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.1); }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 30px; text-align: center; }
          .logo { color: #ffffff; font-size: 28px; font-weight: 700; margin: 0; text-shadow: 0 2px 4px rgba(0,0,0,0.3); }
          .content { padding: 40px 30px; }
          .title { color: #1a202c; font-size: 24px; font-weight: 600; margin: 0 0 12px 0; text-align: center; }
          .greeting { color: #1a202c; font-size: 18px; font-weight: 600; margin: 20px 0 6px 0; text-align: center; }
          .message { color: #4a5568; font-size: 16px; line-height: 1.6; margin: 0 0 24px 0; text-align: center; }
          .otp-container { background: linear-gradient(135deg, #f7fafc 0%, #edf2f7 100%); border: 2px dashed #cbd5e0; border-radius: 12px; padding: 30px; text-align: center; margin: 30px 0; }
          .otp-code { font-size: 36px; font-weight: 700; color: #2d3748; letter-spacing: 8px; margin: 0; font-family: 'Courier New', monospace; }
          .otp-label { color: #718096; font-size: 14px; margin: 10px 0 0 0; text-transform: uppercase; letter-spacing: 1px; }
          .expiry { color: #e53e3e; font-size: 14px; font-weight: 600; text-align: center; margin: 20px 0; }
          .security-note { background-color: #fff5f5; border-left: 4px solid #f56565; padding: 20px; margin: 30px 0; border-radius: 0 8px 8px 0; }
          .security-note p { margin: 0; color: #742a2a; font-size: 14px; }
          .footer { background-color: #f7fafc; padding: 30px; text-align: center; border-top: 1px solid #e2e8f0; }
          .footer p { color: #718096; font-size: 14px; margin: 0; }
          .company-info { color: #4a5568; font-size: 12px; margin-top: 15px; }
          .button { display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
          .preheader { display:none!important; visibility:hidden; opacity:0; color:transparent; height:0; width:0; overflow:hidden; }
        </style>
      </head>
      <body>
        <!-- Preheader text (hidden in most clients, improves preview) -->
        <div class="preheader">Your NxtEgdeAI verification code is ${safeHtml(String(otp))}</div>
  
        <div class="container">
          <div class="header">
            <h1 class="logo">🚀 NxtEgdeAI</h1>
          </div>
          <div class="content">
            <h2 class="title">Verify Your Organization Email</h2>
  
            <p class="greeting">Hi ${safeHtml(firstName || displayName)},</p>
            <p class="message">
              Welcome to NxtEgdeAI! To complete your organization registration and secure your account,
              please verify your email address using the code below.
            </p>
  
            <div class="otp-container">
              <div class="otp-code">${safeHtml(String(otp))}</div>
              <p class="otp-label">Verification Code</p>
            </div>
  
            <div class="expiry">⏰ This code will expire in 10 minutes</div>
  
            <div class="security-note">
              <p><strong>🔒 Security Notice:</strong> Never share this code with anyone. NxtEgdeAI will never ask for your verification code via phone or email.</p>
            </div>
  
            <p class="message">
              If you didn't create an account with NxtEgdeAI, please ignore this email or contact our support team.
            </p>
          </div>
          <div class="footer">
            <p>© 2025 NxtEgdeAI. All rights reserved.</p>
            <p class="company-info">
              This email was sent from a secure system. Please do not reply to this email.<br/>
              For support, contact us at <a href="mailto:support@nxtegdeai.com">support@nxtegdeai.com</a>
            </p>
          </div>
        </div>
      </body>
      </html>
    `;

    const text = `🚀 NxtEgdeAI - Email Verification
  
  Hi ${displayName},
  
  Welcome to NxtEgdeAI!
  
  Your verification code is: ${otp}
  
  This code will expire in 10 minutes.
  
  Security Notice: Never share this code with anyone. NxtEgdeAI will never ask for your verification code via phone or email.
  
  If you didn't create an account with NxtEgdeAI, please ignore this email or contact our support team.
  
  © 2025 NxtEgdeAI. All rights reserved.
  For support, contact us at support@nxtegdeai.com`;

    await this.sendEmail(email, subject, html, text);
  }

  async sendPasswordResetEmail(
    email: string,
    resetToken: string,
    expiresInMinutes: number,
    firstName?: string,
    lastName?: string,
  ): Promise<{ messageId: string | null }> {
    const name = firstName && lastName ? `${firstName} ${lastName}` : 'there';
    const webUrl = this.configService.get<string>(
      'WEB_URL',
      'http://localhost:3001',
    );
    const resetUrl = `${webUrl}/reset-password?token=${resetToken}`;

    const subject = 'Password Reset Request - NxtEgdeAI';
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; }
          .content { background: #f9f9f9; padding: 30px; }
          .button { display: inline-block; padding: 12px 30px; background: #667eea; color: white !important; text-decoration: none; border-radius: 5px; margin: 20px 0; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
          .warning { background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🔐 Password Reset</h1>
          </div>
          <div class="content">
            <p>Hi ${name},</p>
            <p>We received a request to reset your password for your NxtEgdeAI account.</p>
            <p>Click the button below to reset your password:</p>
            <div style="text-align: center;">
              <a href="${resetUrl}" class="button">Reset Password</a>
            </div>
            <p>Or copy and paste this link into your browser:</p>
            <p style="word-break: break-all; color: #667eea;">${resetUrl}</p>
            <div class="warning">
              <strong>⚠️ Security Notice:</strong>
              <ul>
                <li>This link will expire in ${expiresInMinutes} minutes</li>
                <li>This link can only be used once</li>
                <li>If you didn't request this reset, please ignore this email</li>
              </ul>
            </div>
          </div>
          <div class="footer">
            <p>© 2025 NxtEgdeAI. All rights reserved.</p>
            <p>If you have questions, contact our support team.</p>
          </div>
        </div>
      </body>
      </html>
    `;
    const text = `
Hi ${name},

We received a request to reset your password for your NxtEgdeAI account.

Click the link below to reset your password:
${resetUrl}

This link will expire in ${expiresInMinutes} minutes and can only be used once.

If you didn't request this password reset, please ignore this email.

© 2025 NxtEgdeAI
    `.trim();

    await this.sendEmail(email, subject, html, text);
    return { messageId: null };
  }

  async sendInvitationEmail(...args: any[]): Promise<void> {
    const [email, organizationName, role, invitationLink, message] = args;
    const subject = "🎉 You're Invited to Join Our Organization - NxtEgdeAI";

    const html = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Organization Invitation</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f8fafc; }
          .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.1); }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 30px; text-align: center; }
          .logo { color: #ffffff; font-size: 28px; font-weight: 700; margin: 0; text-shadow: 0 2px 4px rgba(0,0,0,0.3); }
          .content { padding: 40px 30px; }
          .title { color: #1a202c; font-size: 24px; font-weight: 600; margin: 0 0 20px 0; text-align: center; }
          .message { color: #4a5568; font-size: 16px; line-height: 1.6; margin: 0 0 30px 0; text-align: center; }
          .invitation-container { background: linear-gradient(135deg, #f7fafc 0%, #edf2f7 100%); border: 2px dashed #cbd5e0; border-radius: 12px; padding: 30px; text-align: center; margin: 30px 0; }
          .role-badge { display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 8px 20px; border-radius: 20px; font-size: 14px; font-weight: 600; margin: 10px 0; }
          .cta-button { display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 15px 40px; text-decoration: none; border-radius: 8px; font-weight: 600; margin: 20px 0; font-size: 16px; }
          .expiry { color: #e53e3e; font-size: 14px; font-weight: 600; text-align: center; margin: 20px 0; }
          .security-note { background-color: #fff5f5; border-left: 4px solid #f56565; padding: 20px; margin: 30px 0; border-radius: 0 8px 8px 0; }
          .security-note p { margin: 0; color: #742a2a; font-size: 14px; }
          .footer { background-color: #f7fafc; padding: 30px; text-align: center; border-top: 1px solid #e2e8f0; }
          .footer p { color: #718096; font-size: 14px; margin: 0; }
          .company-info { color: #4a5568; font-size: 12px; margin-top: 15px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 class="logo">🚀 NxtEgdeAI</h1>
          </div>
          <div class="content">
            <h2 class="title">You're Invited to Join Our Organization!</h2>
            <p class="message">
              You've been invited to join <strong>${organizationName}</strong> on NxtEgdeAI. 
              We're excited to have you as part of our team!
            </p>
            
            <div class="invitation-container">
              <div class="role-badge">${this.getRoleDisplayName(role)}</div>
              <p style="margin: 15px 0; color: #4a5568;">Your assigned role</p>
            </div>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${invitationLink}" class="cta-button">Accept Invitation</a>
            </div>
            
            <div class="expiry">⏰ This invitation will expire in 7 days</div>
            
            ${
              message
                ? `
            <div style="background-color: #f7fafc; border-left: 4px solid #667eea; padding: 20px; margin: 30px 0; border-radius: 0 8px 8px 0;">
              <p style="margin: 0; color: #4a5568; font-style: italic;">"${message}"</p>
            </div>
            `
                : ''
            }
            
            <div class="security-note">
              <p><strong>🔒 Security Notice:</strong> This invitation link is secure and encrypted. Never share it with others.</p>
            </div>
            
            <p class="message">
              If you didn't expect this invitation, please ignore this email or contact our support team.
            </p>
          </div>
          <div class="footer">
            <p>© 2025 NxtEgdeAI. All rights reserved.</p>
            <p class="company-info">
              This email was sent from a secure system. Please do not reply to this email.<br>
              For support, contact us at support@nxtegdeai.com
            </p>
          </div>
        </div>
      </body>
      </html>
    `;

    const text = `
🚀 NxtEgdeAI - Organization Invitation

You've been invited to join ${organizationName} on NxtEgdeAI!

Role: ${this.getRoleDisplayName(role)}

Accept your invitation: ${invitationLink}

${message ? `Message: "${message}"` : ''}

This invitation will expire in 7 days.

Security Notice: This invitation link is secure and encrypted. Never share it with others.

If you didn't expect this invitation, please ignore this email or contact our support team.

© 2025 NxtEgdeAI. All rights reserved.
For support, contact us at support@nxtegdeai.com
    `;

    await this.sendEmail(email, subject, html, text);
  }

  async sendCustomEmail(
    to: string,
    subject: string,
    message: string,
    senderName?: string,
  ): Promise<void> {
    const html = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${subject}</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
          .content { padding: 20px 0; }
          .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>${subject}</h1>
          </div>
          <div class="content">
            ${message}
          </div>
          <div class="footer">
            <p>This email was sent from ${senderName || 'Our Organization'}</p>
          </div>
        </div>
      </body>
      </html>
    `;

    const text = message.replace(/<[^>]*>/g, ''); // Strip HTML tags for text version

    await this.sendEmail(to, subject, html, text);
  }

  private getRoleDisplayName(role: string): string {
    switch (role) {
      case 'admin':
        return 'Administrator';
      case 'member':
        return 'Member';
      case 'student':
        return 'Student';
      default:
        return role.charAt(0).toUpperCase() + role.slice(1);
    }
  }
}

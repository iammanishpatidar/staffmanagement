import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface StudentEmailContext {
  type: 'student';
  firstName: string;
  lastName: string;
  email: string;
  otp: string;
}

export interface OrganizationEmailContext {
  type: 'organization';
  organizationName: string;
  email: string;
  otp: string;
}

export interface StudentWelcomeContext {
  type: 'student';
  firstName: string;
  lastName: string;
  email: string;
}

export interface OrganizationWelcomeContext {
  type: 'organization';
  organizationName: string;
  ownerEmail: string;
}

export interface PasswordResetContext {
  email: string;
  firstName?: string;
  lastName?: string;
  resetToken: string;
  expiresInMinutes: number;
}

export type EmailVerificationContext =
  | StudentEmailContext
  | OrganizationEmailContext;
export type WelcomeEmailContext =
  | StudentWelcomeContext
  | OrganizationWelcomeContext;

export interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

@Injectable()
export class EmailTemplatesService {
  private readonly appName: string;
  private readonly supportEmail: string;
  private readonly webUrl: string;

  constructor(private readonly configService: ConfigService) {
    this.appName = this.configService.get<string>('APP_NAME', 'NxtEgdeAi');
    this.supportEmail = this.configService.get<string>(
      'SUPPORT_EMAIL',
      'support@nxtegdeai.com',
    );
    this.webUrl = this.configService.get<string>(
      'WEB_URL',
      'https://nxtegdeai.com',
    );
  }

  generateEmailVerificationTemplate(
    context: EmailVerificationContext,
  ): EmailTemplate {
    const subject = this.generateVerificationSubject(context);
    const html = this.generateVerificationHtmlContent(context);
    const text = this.generateVerificationTextContent(context);

    return { subject, html, text };
  }

  generateWelcomeEmailTemplate(context: WelcomeEmailContext): EmailTemplate {
    const subject = this.generateWelcomeSubject(context);
    const html = this.generateWelcomeHtmlContent(context);
    const text = this.generateWelcomeTextContent(context);

    return { subject, html, text };
  }

  generatePasswordResetTemplate(context: PasswordResetContext): EmailTemplate {
    const subject = this.generatePasswordResetSubject();
    const html = this.generatePasswordResetHtmlContent(context);
    const text = this.generatePasswordResetTextContent(context);

    return { subject, html, text };
  }

  // ===== VERIFICATION EMAIL METHODS =====
  private generateVerificationSubject(
    context: EmailVerificationContext,
  ): string {
    if (context.type === 'student') {
      return `Welcome to ${this.appName} - Verify Your Email`;
    } else {
      return `${context.organizationName} - Verify Your Email | ${this.appName}`;
    }
  }

  private generateVerificationHtmlContent(
    context: EmailVerificationContext,
  ): string {
    const greeting = this.getVerificationGreeting(context);
    const personalMessage = this.getVerificationPersonalMessage(context);

    return this.generateBaseHtmlTemplate({
      title: `Email Verification - ${this.appName}`,
      greeting,
      content: `
       <div class="message">
         ${personalMessage}
       </div>
      
       <div class="otp-container">
         <div class="otp-label">Your Verification Code</div>
         <div class="otp-code">${context.otp}</div>
         <div class="otp-validity">⏰ Valid for 10 minutes</div>
       </div>
      
       <div class="instructions">
         <div class="instructions-title">🔐 Security Instructions</div>
         <div class="instructions-text">
           • Never share this code with anyone<br>
           • Our team will never ask for your verification code<br>
           • If you didn't request this, please ignore this email
         </div>
       </div>
      
       <div class="divider"></div>
      
       <div class="message">
         Thank you for choosing ${this.appName}. We're excited to have you on board!
       </div>
     `,
      recipientEmail: context.email,
    });
  }

  private generateVerificationTextContent(
    context: EmailVerificationContext,
  ): string {
    const greeting = this.getVerificationGreeting(context);
    const personalMessage = this.getVerificationPersonalMessage(context);

    return `
${this.appName} - Email Verification


${greeting}


${personalMessage}


Your Verification Code: ${context.otp}
⏰ Valid for 10 minutes


SECURITY INSTRUCTIONS:
• Never share this code with anyone
• Our team will never ask for your verification code
• If you didn't request this, please ignore this email


Thank you for choosing ${this.appName}. We're excited to have you on board!


---
This email was sent to ${context.email}
If you have any questions, contact us at ${this.supportEmail}


Visit us: ${this.webUrl}
`.trim();
  }

  // ===== WELCOME EMAIL METHODS =====
  private generateWelcomeSubject(context: WelcomeEmailContext): string {
    if (context.type === 'student') {
      return `🎉 Welcome to ${this.appName}, ${context.firstName}! Your Learning Journey Begins`;
    } else {
      return `🚀 ${context.organizationName} is Now Live on ${this.appName}!`;
    }
  }

  private generateWelcomeHtmlContent(context: WelcomeEmailContext): string {
    const greeting = this.getWelcomeGreeting(context);
    const content = this.getWelcomeContent(context);
    const recipientEmail =
      context.type === 'student' ? context.email : context.ownerEmail;

    return this.generateBaseHtmlTemplate({
      title: `Welcome to ${this.appName}`,
      greeting,
      content,
      recipientEmail,
      isWelcome: true,
    });
  }

  private generateWelcomeTextContent(context: WelcomeEmailContext): string {
    const greeting = this.getWelcomeGreeting(context);
    const recipientEmail =
      context.type === 'student' ? context.email : context.ownerEmail;

    if (context.type === 'student') {
      return `
${this.appName} - Welcome!


${greeting}


Your account is now verified and ready to use! We're thrilled to have you join our community of learners who are transforming their futures with AI-powered assessments.


WHAT'S NEXT:
✓ Complete your profile setup
✓ Explore our assessment categories
✓ Take your first AI-powered assessment
✓ Track your progress and improvement


GETTING STARTED:
1. Log in to your dashboard: ${this.webUrl}/login
2. Browse available assessments
3. Start with a quick skills assessment
4. Review your AI-generated insights


Need help getting started? Our support team is here for you at ${this.supportEmail}


Welcome aboard, ${context.firstName}! 🚀


---
This email was sent to ${recipientEmail}
Visit us: ${this.webUrl}
`.trim();
    } else {
      return `
${this.appName} - Welcome!


${greeting}


Your organization account is now verified and ready to use! Welcome to the future of AI-powered assessments and talent evaluation.


WHAT'S NEXT FOR ${context.organizationName.toUpperCase()}:
✓ Set up your organization dashboard
✓ Invite team members and candidates
✓ Create custom assessment workflows
✓ Access advanced analytics and insights


GETTING STARTED:
1. Access your admin dashboard: ${this.webUrl}/admin
2. Configure organization settings
3. Create your first assessment campaign
4. Invite your team members


Need assistance with setup? Our dedicated support team is ready to help at ${this.supportEmail}


Welcome to ${this.appName}! 🎉


---
This email was sent to ${recipientEmail}
Visit us: ${this.webUrl}
`.trim();
    }
  }

  // ===== PASSWORD RESET EMAIL METHODS =====
  private generatePasswordResetSubject(): string {
    return `Reset Your ${this.appName} Password - Secure Link Inside`;
  }

  private generatePasswordResetHtmlContent(
    context: PasswordResetContext,
  ): string {
    const greeting = this.getPasswordResetGreeting(context);
    const resetUrl = `${this.webUrl}/reset-password?token=${context.resetToken}`;

    return this.generateBaseHtmlTemplate({
      title: `Password Reset - ${this.appName}`,
      greeting,
      content: `
       <div class="message">
         We received a request to reset the password for your ${this.appName} account. If you didn't make this request, you can safely ignore this email.
       </div>
      
       <div class="security-notice">
         <div class="security-notice-title">🔒 Security Notice</div>
         <div class="security-notice-text">
           This password reset link is valid for <strong>${context.expiresInMinutes} minutes</strong> and can only be used once.
         </div>
       </div>
      
       <div class="cta-container">
         <a href="${resetUrl}" class="cta-button">Reset My Password</a>
       </div>
      
       <div class="backup-section">
         <div class="backup-title">Can't click the button?</div>
         <div class="backup-text">
           Copy and paste this link into your browser:<br>
           <span class="backup-link">${resetUrl}</span>
         </div>
       </div>
      
       <div class="instructions">
         <div class="instructions-title">🛡️ Security Best Practices</div>
         <div class="instructions-text">
           • Choose a strong password with at least 8 characters<br>
           • Include a mix of letters, numbers, and symbols<br>
           • Don't reuse passwords from other accounts<br>
           • Never share your password with anyone
         </div>
       </div>
      
       <div class="divider"></div>
      
       <div class="message">
         If you didn't request this password reset, please contact our support team immediately at <a href="mailto:${this.supportEmail}" style="color: #4f46e5; text-decoration: none;">${this.supportEmail}</a>
       </div>
     `,
      recipientEmail: context.email,
      isPasswordReset: true,
    });
  }

  private generatePasswordResetTextContent(
    context: PasswordResetContext,
  ): string {
    const greeting = this.getPasswordResetGreeting(context);
    const resetUrl = `${this.webUrl}/reset-password?token=${context.resetToken}`;

    return `
${this.appName} - Password Reset Request


${greeting}


We received a request to reset the password for your ${this.appName} account. If you didn't make this request, you can safely ignore this email.


RESET YOUR PASSWORD:
${resetUrl}


SECURITY NOTICE:
• This link is valid for ${context.expiresInMinutes} minutes only
• The link can only be used once
• Choose a strong password with at least 8 characters
• Include a mix of letters, numbers, and symbols


If you didn't request this password reset, please contact our support team immediately at ${this.supportEmail}


---
This email was sent to ${context.email}
If you have any questions, contact us at ${this.supportEmail}


Visit us: ${this.webUrl}
`.trim();
  }

  // ===== HELPER METHODS =====
  private getVerificationGreeting(context: EmailVerificationContext): string {
    if (context.type === 'student') {
      return `Hello ${context.firstName} ${context.lastName}! 👋`;
    } else {
      return `Welcome to ${this.appName}! 🚀`;
    }
  }

  private getVerificationPersonalMessage(
    context: EmailVerificationContext,
  ): string {
    if (context.type === 'student') {
      return `
       Welcome to ${this.appName}! We're thrilled to have you join our community of learners.
       To complete your account setup and start your learning journey, please verify your email address using the code below.
     `.trim();
    } else {
      return `
       Thank you for registering <strong>${context.organizationName}</strong> with ${this.appName}.
       To complete your organization setup and unlock powerful AI-driven assessment tools, please verify your email address using the code below.
     `.trim();
    }
  }

  private getWelcomeGreeting(context: WelcomeEmailContext): string {
    if (context.type === 'student') {
      return `Welcome aboard, ${context.firstName}! 🎉`;
    } else {
      return `${context.organizationName} is now live! 🚀`;
    }
  }

  private getWelcomeContent(context: WelcomeEmailContext): string {
    if (context.type === 'student') {
      return `
       <div class="message">
         Your account is now <strong>verified and ready to use!</strong> We're thrilled to have you join our community of learners who are transforming their futures with AI-powered assessments.
       </div>
      
       <div class="features-grid">
         <div class="feature-card">
           <div class="feature-icon">🎯</div>
           <div class="feature-title">Personalized Assessments</div>
           <div class="feature-description">AI-powered tests that adapt to your skill level and learning pace</div>
         </div>
         <div class="feature-card">
           <div class="feature-icon">📊</div>
           <div class="feature-title">Detailed Analytics</div>
           <div class="feature-description">Comprehensive insights into your strengths and areas for improvement</div>
         </div>
         <div class="feature-card">
           <div class="feature-icon">🏆</div>
           <div class="feature-title">Progress Tracking</div>
           <div class="feature-description">Monitor your growth and celebrate your achievements</div>
         </div>
         <div class="feature-card">
           <div class="feature-icon">🤖</div>
           <div class="feature-title">AI Recommendations</div>
           <div class="feature-description">Smart suggestions for your next learning steps</div>
         </div>
       </div>


       <div class="next-steps">
         <div class="next-steps-title">🚀 What's Next?</div>
         <div class="steps-list">
           <div class="step-item">✓ Complete your profile setup</div>
           <div class="step-item">✓ Explore our assessment categories</div>
           <div class="step-item">✓ Take your first AI-powered assessment</div>
           <div class="step-item">✓ Track your progress and improvement</div>
         </div>
       </div>


       <div class="cta-container">
         <a href="${this.webUrl}/login" class="cta-button">Start Your Learning Journey</a>
       </div>


       <div class="message">
         Need help getting started? We're here for you every step of the way! 💪
       </div>
     `;
    } else {
      return `
       <div class="message">
         <strong>Congratulations!</strong> Your organization account is now verified and ready to use. Welcome to the future of AI-powered assessments and talent evaluation.
       </div>
      
       <div class="features-grid">
         <div class="feature-card">
           <div class="feature-icon">👥</div>
           <div class="feature-title">Team Management</div>
           <div class="feature-description">Invite and manage team members with role-based access</div>
         </div>
         <div class="feature-card">
           <div class="feature-icon">📋</div>
           <div class="feature-title">Custom Assessments</div>
           <div class="feature-description">Create tailored assessment workflows for your needs</div>
         </div>
         <div class="feature-card">
           <div class="feature-icon">📈</div>
           <div class="feature-title">Advanced Analytics</div>
           <div class="feature-description">Deep insights into candidate performance and trends</div>
         </div>
         <div class="feature-card">
           <div class="feature-icon">🔗</div>
           <div class="feature-title">API Integration</div>
           <div class="feature-description">Seamless integration with your existing HR tools</div>
         </div>
       </div>


       <div class="next-steps">
         <div class="next-steps-title">🎯 Getting Started with ${context.organizationName}</div>
         <div class="steps-list">
           <div class="step-item">✓ Set up your organization dashboard</div>
           <div class="step-item">✓ Invite team members and candidates</div>
           <div class="step-item">✓ Create custom assessment workflows</div>
           <div class="step-item">✓ Access advanced analytics and insights</div>
         </div>
       </div>


       <div class="cta-container">
         <a href="${this.webUrl}/admin" class="cta-button">Access Admin Dashboard</a>
       </div>


       <div class="message">
         Need assistance with setup? Our dedicated support team is ready to help! 🤝
       </div>
     `;
    }
  }

  private getPasswordResetGreeting(context: PasswordResetContext): string {
    if (context.firstName && context.lastName) {
      return `Hello ${context.firstName} ${context.lastName}! 👋`;
    }
    return `Hello! 👋`;
  }

  private generateBaseHtmlTemplate(params: {
    title: string;
    greeting: string;
    content: string;
    recipientEmail: string;
    isWelcome?: boolean;
    isPasswordReset?: boolean;
  }): string {
    let headerClass = 'header';
    if (params.isWelcome) headerClass = 'header-welcome';
    if (params.isPasswordReset) headerClass = 'header-reset';

    return `
<!DOCTYPE html>
<html lang="en">
<head>
   <meta charset="UTF-8">
   <meta name="viewport" content="width=device-width, initial-scale=1.0">
   <title>${params.title}</title>
   <style>
       * {
           margin: 0;
           padding: 0;
           box-sizing: border-box;
       }
      
       body {
           font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Inter', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
           line-height: 1.6;
           color: #1a202c;
           background-color: #f7fafc;
           -webkit-font-smoothing: antialiased;
           -moz-osx-font-smoothing: grayscale;
       }
      
       .container {
           max-width: 600px;
           margin: 40px auto;
           background-color: #ffffff;
           border-radius: 16px;
           box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
           overflow: hidden;
           border: 1px solid #e2e8f0;
       }
      
       .header {
           background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #2563eb 100%);
           padding: 48px 40px;
           text-align: center;
           color: white;
           position: relative;
           overflow: hidden;
       }
      
       .header::before {
           content: '';
           position: absolute;
           top: 0;
           left: 0;
           right: 0;
           bottom: 0;
           background: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><pattern id="grain" width="100" height="100" patternUnits="userSpaceOnUse"><circle cx="50" cy="50" r="1" fill="rgba(255,255,255,0.1)"/></pattern></defs><rect width="100" height="100" fill="url(%23grain)"/></svg>');
           opacity: 0.1;
       }
      
       .header-welcome {
           background: linear-gradient(135deg, #1e293b 0%, #334155 50%, #475569 100%);
           padding: 48px 40px;
           text-align: center;
           color: white;
           position: relative;
           overflow: hidden;
       }
      
       .header-welcome::before {
           content: '';
           position: absolute;
           top: 0;
           left: 0;
           right: 0;
           bottom: 0;
           background: linear-gradient(45deg, transparent 30%, rgba(255,255,255,0.05) 50%, transparent 70%);
       }
      
       .header-reset {
           background: linear-gradient(135deg, #dc2626 0%, #b91c1c 50%, #991b1b 100%);
           padding: 48px 40px;
           text-align: center;
           color: white;
           position: relative;
           overflow: hidden;
       }
      
       .header-reset::before {
           content: '';
           position: absolute;
           top: 0;
           left: 0;
           right: 0;
           bottom: 0;
           background: linear-gradient(45deg, transparent 30%, rgba(255,255,255,0.1) 50%, transparent 70%);
       }
      
       .logo {
           font-size: 32px;
           font-weight: 800;
           letter-spacing: -1px;
           margin-bottom: 12px;
           position: relative;
           z-index: 1;
           text-shadow: 0 2px 4px rgba(0,0,0,0.1);
       }
      
       .tagline {
           font-size: 16px;
           opacity: 0.9;
           font-weight: 500;
           letter-spacing: 0.5px;
           position: relative;
           z-index: 1;
       }
      
       .content {
           padding: 48px 40px;
       }
      
       .greeting {
           font-size: 28px;
           font-weight: 700;
           color: #1a202c;
           margin-bottom: 24px;
           letter-spacing: -0.5px;
       }
      
       .message {
           font-size: 16px;
           color: #4a5568;
           margin-bottom: 32px;
           line-height: 1.8;
           font-weight: 400;
       }
      
       .security-notice {
           background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%);
           border: 2px solid #dc2626;
           border-radius: 16px;
           padding: 24px;
           margin: 32px 0;
           position: relative;
       }
      
       .security-notice::before {
           content: '🔒';
           position: absolute;
           top: 20px;
           right: 20px;
           font-size: 20px;
           opacity: 0.8;
       }
      
       .security-notice-title {
           font-size: 18px;
           font-weight: 700;
           color: #991b1b;
           margin-bottom: 12px;
       }
      
       .security-notice-text {
           color: #b91c1c;
           font-size: 14px;
           line-height: 1.6;
           font-weight: 500;
       }
      
       .backup-section {
           background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
           border-radius: 12px;
           padding: 24px;
           margin: 32px 0;
           border: 1px solid #e2e8f0;
       }
      
       .backup-title {
           font-size: 16px;
           font-weight: 700;
           color: #1e293b;
           margin-bottom: 12px;
       }
      
       .backup-text {
           font-size: 14px;
           color: #64748b;
           line-height: 1.6;
       }
      
       .backup-link {
           background: #f1f5f9;
           padding: 8px 12px;
           border-radius: 6px;
           font-family: 'SF Mono', 'Monaco', 'Menlo', 'Consolas', monospace;
           font-size: 12px;
           color: #475569;
           word-break: break-all;
           display: inline-block;
           margin-top: 8px;
           border: 1px solid #e2e8f0;
       }
      
       .otp-container {
           background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
           border-radius: 16px;
           padding: 40px;
           text-align: center;
           margin: 40px 0;
           border: 2px solid #e2e8f0;
           position: relative;
       }
      
       .otp-container::before {
           content: '';
           position: absolute;
           top: 0;
           left: 0;
           right: 0;
           bottom: 0;
           background: linear-gradient(45deg, rgba(79, 70, 229, 0.02) 0%, rgba(124, 58, 237, 0.02) 100%);
           border-radius: 14px;
       }
      
       .otp-label {
           font-size: 14px;
           font-weight: 700;
           color: #64748b;
           text-transform: uppercase;
           letter-spacing: 1px;
           margin-bottom: 16px;
           position: relative;
           z-index: 1;
       }
      
       .otp-code {
           font-size: 42px;
           font-weight: 800;
           color: #1e293b;
           font-family: 'SF Mono', 'Monaco', 'Menlo', 'Consolas', monospace;
           letter-spacing: 6px;
           margin-bottom: 16px;
           text-shadow: 0 2px 4px rgba(0,0,0,0.1);
           position: relative;
           z-index: 1;
       }
      
       .otp-validity {
           font-size: 14px;
           color: #f59e0b;
           font-weight: 600;
           position: relative;
           z-index: 1;
       }
      
       .instructions {
           background: linear-gradient(135deg, #fef3c7 0%, #fed7aa 100%);
           border-left: 4px solid #f59e0b;
           padding: 24px;
           margin: 32px 0;
           border-radius: 8px;
           position: relative;
       }
      
       .instructions::before {
           content: '🔐';
           position: absolute;
           top: 20px;
           right: 20px;
           font-size: 20px;
           opacity: 0.7;
       }
      
       .instructions-title {
           font-weight: 700;
           color: #92400e;
           margin-bottom: 12px;
           font-size: 16px;
       }
      
       .instructions-text {
           color: #a16207;
           font-size: 14px;
           line-height: 1.7;
           font-weight: 500;
       }
      
       .features-grid {
           display: grid;
           grid-template-columns: 1fr 1fr;
           gap: 20px;
           margin: 40px 0;
       }
      
       .feature-card {
           background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
           padding: 28px 24px;
           border-radius: 12px;
           text-align: center;
           border: 1px solid #e2e8f0;
           transition: all 0.3s ease;
           position: relative;
           overflow: hidden;
       }
      
       .feature-card::before {
           content: '';
           position: absolute;
           top: 0;
           left: 0;
           right: 0;
           bottom: 0;
           background: linear-gradient(135deg, rgba(79, 70, 229, 0.02) 0%, rgba(124, 58, 237, 0.02) 100%);
           opacity: 0;
           transition: opacity 0.3s ease;
       }
      
       .feature-card:hover::before {
           opacity: 1;
       }
      
       .feature-icon {
           font-size: 28px;
           margin-bottom: 12px;
           position: relative;
           z-index: 1;
       }
      
       .feature-title {
           font-size: 16px;
           font-weight: 700;
           color: #1e293b;
           margin-bottom: 8px;
           position: relative;
           z-index: 1;
       }
      
       .feature-description {
           font-size: 13px;
           color: #64748b;
           line-height: 1.6;
           font-weight: 500;
           position: relative;
           z-index: 1;
       }
      
       .next-steps {
           background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
           border: 2px solid #0284c7;
           border-radius: 16px;
           padding: 32px;
           margin: 40px 0;
           position: relative;
       }
      
       .next-steps::before {
           content: '🚀';
           position: absolute;
           top: 24px;
           right: 24px;
           font-size: 24px;
           opacity: 0.8;
       }
      
       .next-steps-title {
           font-size: 20px;
           font-weight: 700;
           color: #0c4a6e;
           margin-bottom: 20px;
           letter-spacing: -0.5px;
       }
      
       .steps-list {
           color: #0369a1;
       }
      
       .step-item {
           margin-bottom: 12px;
           font-size: 15px;
           font-weight: 600;
           display: flex;
           align-items: center;
       }
      
       .step-item::before {
           content: '✓';
           margin-right: 12px;
           color: #059669;
           font-weight: 700;
           font-size: 16px;
       }
      
       .cta-container {
           text-align: center;
           margin: 48px 0;
       }
      
       .cta-button {
           display: inline-block;
           background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
           color: white;
           text-decoration: none;
           padding: 18px 36px;
           border-radius: 12px;
           font-weight: 700;
           font-size: 16px;
           letter-spacing: 0.5px;
           box-shadow: 0 10px 15px -3px rgba(79, 70, 229, 0.4), 0 4px 6px -2px rgba(79, 70, 229, 0.05);
           transition: all 0.3s ease;
           border: 1px solid rgba(255,255,255,0.1);
       }
      
       .cta-button:hover {
           transform: translateY(-2px);
           box-shadow: 0 20px 25px -5px rgba(79, 70, 229, 0.4), 0 10px 10px -5px rgba(79, 70, 229, 0.1);
       }
      
       .footer {
           background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
           padding: 40px;
           text-align: center;
           border-top: 1px solid #e2e8f0;
       }
      
       .footer-text {
           font-size: 14px;
           color: #64748b;
           line-height: 1.7;
           font-weight: 500;
       }
      
       .footer-links {
           margin-top: 20px;
       }
      
       .footer-link {
           color: #4f46e5;
           text-decoration: none;
           font-weight: 600;
           margin: 0 16px;
           transition: color 0.3s ease;
       }
      
       .footer-link:hover {
           color: #7c3aed;
           text-decoration: underline;
       }
      
       .divider {
           height: 1px;
           background: linear-gradient(90deg, transparent, #e2e8f0, transparent);
           margin: 32px 0;
       }
      
       .highlight {
           background: linear-gradient(135deg, #fef3c7 0%, #fed7aa 100%);
           padding: 2px 8px;
           border-radius: 6px;
           font-weight: 600;
           color: #92400e;
       }
      
       @media (max-width: 600px) {
           .container {
               margin: 20px;
               border-radius: 12px;
           }
          
           .header, .header-welcome, .header-reset {
               padding: 32px 24px;
           }
          
           .content, .footer {
               padding: 32px 24px;
           }
          
           .features-grid {
               grid-template-columns: 1fr;
               gap: 16px;
           }
          
           .feature-card {
               padding: 20px 16px;
           }
          
           .otp-container, .next-steps, .security-notice, .backup-section {
               padding: 24px 20px;
           }
          
           .otp-code {
               font-size: 32px;
               letter-spacing: 4px;
           }
          
           .greeting {
               font-size: 24px;
           }
          
           .logo {
               font-size: 28px;
           }
       }
   </style>
</head>
<body>
   <div class="container">
       <div class="${headerClass}">
           <div class="logo">${this.appName}</div>
           <div class="tagline">Next Generation AI-Powered Learning Platform</div>
       </div>
      
       <div class="content">
           <div class="greeting">${params.greeting}</div>
           ${params.content}
       </div>
      
       <div class="footer">
           <div class="footer-text">
               This email was sent to <span class="highlight">${params.recipientEmail}</span><br>
               Questions? Our team is here to help you succeed.
           </div>
           <div class="footer-links">
               <a href="${this.webUrl}" class="footer-link">Visit ${this.appName}</a>
               <a href="mailto:${this.supportEmail}" class="footer-link">Contact Support</a>
               <a href="${this.webUrl}/help" class="footer-link">Help Center</a>
           </div>
       </div>
   </div>
</body>
</html>`.trim();
  }
}

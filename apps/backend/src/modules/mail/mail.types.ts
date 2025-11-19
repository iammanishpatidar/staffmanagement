export type EmailAddress = { email: string; name?: string };

export type Attachment =
  | { filename: string; url: string }
  | { filename: string; content: Buffer | string };

export type BaseEmail = {
  to: EmailAddress | EmailAddress[];
  cc?: EmailAddress | EmailAddress[];
  bcc?: EmailAddress | EmailAddress[];
  replyTo?: EmailAddress;
  tags?: string[];
  headers?: Record<string, string>;
  attachments?: Attachment[];
};

export type TemplateEmail = BaseEmail & {
  kind: 'template';
  templateId: number;
  params?: Record<string, unknown>;
};

export type RawEmail = BaseEmail & {
  kind: 'raw';
  subject: string;
  html?: string;
  text?: string;
};

export type MailMessage = TemplateEmail | RawEmail;

export interface Mailer {
  send(message: MailMessage): Promise<{ messageId: string | null }>;
}

export const MAILER = Symbol('MAILER');

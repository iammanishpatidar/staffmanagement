import * as Brevo from '@getbrevo/brevo';
import { Mailer, MailMessage, EmailAddress, Attachment } from './mail.types.js';

function asBrevoContacts(input?: EmailAddress | EmailAddress[]) {
  if (!input) return undefined;
  const arr = Array.isArray(input) ? input : [input];
  return arr.map(({ email, name }) => ({ email, name }));
}

function asBrevoAttachments(atts?: Attachment[]) {
  if (!atts?.length) return undefined;
  return atts.map((a) => {
    if ('url' in a) return { name: a.filename, url: a.url };
    const buf =
      typeof a.content === 'string'
        ? Buffer.from(a.content, 'utf8')
        : Buffer.isBuffer(a.content)
          ? a.content
          : Buffer.from(String(a.content));
    return { name: a.filename, content: buf.toString('base64') };
  });
}

export class BrevoMailer implements Mailer {
  private api: Brevo.TransactionalEmailsApi;
  private from: EmailAddress;

  constructor(opts: { apiKey: string; from: EmailAddress }) {
    this.api = new Brevo.TransactionalEmailsApi();
    (this.api as any).authentications.apiKey.apiKey = opts.apiKey;
    this.from = opts.from;
  }

  async send(message: MailMessage): Promise<{ messageId: string | null }> {
    const payload: Brevo.SendSmtpEmail = {
      sender: { email: this.from.email, name: this.from.name },
      to: asBrevoContacts(message.to)!,
      cc: asBrevoContacts(message.cc),
      bcc: asBrevoContacts(message.bcc),
      replyTo: message.replyTo
        ? { email: message.replyTo.email, name: message.replyTo.name }
        : undefined,
      headers: message.headers,
      tags: message.tags,
      attachment: asBrevoAttachments(message.attachments),
    };

    if (message.kind === 'template') {
      (payload as any).templateId = message.templateId;
      (payload as any).params = message.params;
    } else {
      payload.subject = message.subject;
      payload.htmlContent = message.html;
      payload.textContent = message.text;
    }

    try {
      const res = await this.api.sendTransacEmail(payload);
      const id = (res as any)?.messageId ?? null;
      return { messageId: id };
    } catch (err: any) {
      const body = err?.response?.body;
      const hint =
        body?.message ||
        body?.errors?.[0]?.message ||
        body?.error ||
        err?.message ||
        'unknown';
      throw new Error(`Brevo send failed: ${hint}`);
    }
  }
}

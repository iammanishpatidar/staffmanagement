import { Mailer, MailMessage } from './mail.types.js';
export class ConsoleMailer implements Mailer {
  async send(msg: MailMessage) {
    console.log('[MAIL:DEV]', JSON.stringify(msg, null, 2));
    return { messageId: null };
  }
}

import { Resend } from "resend";
import { SendError, type Mailer } from "./email-queue.ts";

export function resendMailer(apiKey: string): Mailer {
  const resend = new Resend(apiKey);
  return async ({ idempotencyKey, ...message }) => {
    let result;
    try {
      result = await resend.emails.send(
        {
          from: message.from,
          to: message.to,
          replyTo: message.replyTo,
          subject: message.subject,
          text: message.text,
          html: message.html || undefined,
          headers: message.headers,
        },
        { idempotencyKey },
      );
    } catch (error) {
      throw new SendError(error instanceof Error ? error.message : "Network error", false);
    }
    if (result.error) {
      const status = (result.error as { statusCode?: number | null }).statusCode ?? 0;
      const permanent = status >= 400 && status < 500 && status !== 429 && status !== 408;
      throw new SendError(`${result.error.name}: ${result.error.message}`, permanent);
    }
    return { id: result.data?.id ?? "" };
  };
}

/** Local development: prints the email instead of sending it. */
export function consoleMailer(): Mailer {
  return async (message) => {
    console.log(`\n[email] to ${message.to} | ${message.subject}\n${message.text}\n`);
    return { id: `console-${Date.now()}` };
  };
}

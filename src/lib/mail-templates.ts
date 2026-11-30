/**
 * Email templates live here, in code (not in the provider). Each returns the
 * subject, a plain-text body and a small HTML body.
 */

export type Rendered = { subject: string; text: string; html: string };

export type MailContext = {
  baseUrl: string;
  operatorName: string;
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

type Block =
  | { kind: "p"; text: string }
  | { kind: "link"; label: string; url: string }
  | { kind: "h"; text: string };

function render(subject: string, blocks: Block[], ctx: MailContext, unsubscribeUrl?: string): Rendered {
  const footerLines = [
    `My Hood Circle: ${ctx.baseUrl}`,
    `My Hood Circle is operated by ${ctx.operatorName}`,
  ];
  const text = [
    ...blocks.map((b) => {
      if (b.kind === "link") return `${b.label}: ${b.url}`;
      return b.text;
    }),
    "",
    ...(unsubscribeUrl ? [`Unsubscribe from the promotional parts: ${unsubscribeUrl}`] : []),
    ...footerLines,
  ].join("\n\n");

  const body = blocks
    .map((b) => {
      if (b.kind === "h") return `<h2 style="font-size:16px;margin:20px 0 4px">${escapeHtml(b.text)}</h2>`;
      if (b.kind === "link") {
        return `<p><a href="${escapeHtml(b.url)}" style="display:inline-block;background:#0f766e;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">${escapeHtml(b.label)}</a></p>`;
      }
      return `<p style="margin:8px 0">${escapeHtml(b.text).replace(/\n/g, "<br>")}</p>`;
    })
    .join("");
  const footer = `<p style="color:#64748b;font-size:12px;margin-top:24px">${[
    unsubscribeUrl ? `<a href="${escapeHtml(unsubscribeUrl)}">Unsubscribe</a>` : "",
    `<a href="${escapeHtml(ctx.baseUrl)}">${escapeHtml(ctx.baseUrl.replace(/^https?:\/\//, ""))}</a>`,
    escapeHtml(`My Hood Circle is operated by ${ctx.operatorName}`),
  ]
    .filter(Boolean)
    .join(" · ")}</p>`;
  return {
    subject,
    text,
    html: `<div style="font-family:system-ui,sans-serif;max-width:560px;color:#0f172a">${body}${footer}</div>`,
  };
}

export function verificationCodeEmail(
  input: { code: string; organiserName?: string },
  ctx: MailContext,
): Rendered {
  const who = input.organiserName ? ` for ${input.organiserName}` : "";
  return render(
    `${input.code} is your My Hood Circle code`,
    [
      { kind: "p", text: `Your code to confirm this email${who} is:` },
      { kind: "h", text: input.code },
      { kind: "p", text: "It expires in 15 minutes. If you didn't ask for it, you can ignore this email." },
    ],
    ctx,
  );
}

export function yearlyCheckEmail(
  input: {
    organiserName: string;
    verifyUrl: string;
    scheduleUrl: string;
    reminder: boolean;
    /** False for people who unsubscribed from the promotional parts. */
    includePromotional: boolean;
    unsubscribeUrl: string;
  },
  ctx: MailContext,
): Rendered {
  const subject = `${input.reminder ? "Reminder: " : ""}Yearly check: confirm ${input.organiserName} on My Hood Circle`;
  const blocks: Block[] = [
    {
      kind: "p",
      text: input.reminder
        ? `We haven't heard back yet. Please confirm you still work for ${input.organiserName}, so residents can keep trusting who's posting.`
        : `Once a year we ask organisers to confirm they still work for ${input.organiserName}, so residents can trust who's posting.`,
    },
    { kind: "link", label: "Yes, I still work here", url: input.verifyUrl },
    {
      kind: "p",
      text: "If you don't confirm, the profile and its activities are hidden from search until you do. Nothing is deleted.",
    },
  ];
  if (input.includePromotional) {
    blocks.push(
      { kind: "h", text: "Update next year's activities" },
      { kind: "link", label: "Open My Schedule", url: input.scheduleUrl },
      { kind: "h", text: "Coupons" },
      {
        kind: "p",
        text: "Coupons are listed under a verified profile. If a profile is ever hidden, its coupons are paused and need a new payment before they are listed again.",
      },
    );
  }
  return render(subject, blocks, ctx, input.includePromotional ? input.unsubscribeUrl : undefined);
}

export function unhideLinkEmail(
  input: { organiserName: string; verifyUrl: string },
  ctx: MailContext,
): Rendered {
  return render(
    `Confirm ${input.organiserName} on My Hood Circle`,
    [
      { kind: "p", text: `Use this link to confirm you still work for ${input.organiserName}. Its activities will be visible again straight away.` },
      { kind: "link", label: "Confirm and show my profile", url: input.verifyUrl },
    ],
    ctx,
  );
}

export function hiddenProfileCopyEmail(
  input: { organiserNames: string[]; scheduleUrl: string },
  ctx: MailContext,
): Rendered {
  const sentences = input.organiserNames.map(
    (name) =>
      `${name}'s profile is currently hidden. You can copy its activities from My Schedule and publish them under your own profile.`,
  );
  return render(
    input.organiserNames.length === 1
      ? `${input.organiserNames[0]}'s profile is currently hidden`
      : "Some organiser profiles you help with are currently hidden",
    [...sentences.map((text): Block => ({ kind: "p", text })), { kind: "link", label: "Open My Schedule", url: input.scheduleUrl }],
    ctx,
  );
}

export function coOrganiserInviteEmail(
  input: {
    inviterName: string;
    activityTitle: string;
    acceptUrl: string;
    hasAccount: boolean;
  },
  ctx: MailContext,
): Rendered {
  return render(
    `${input.inviterName} invited you to help organise "${input.activityTitle}"`,
    [
      {
        kind: "p",
        text: `${input.inviterName} invited you to co-organise "${input.activityTitle}" on My Hood Circle. You'll be able to edit its details and cancel it. You won't be able to delete it or change who posts it.`,
      },
      {
        kind: "link",
        label: input.hasAccount ? "Accept the invitation" : "Sign up and accept the invitation",
        url: input.acceptUrl,
      },
    ],
    ctx,
  );
}

export function activityChangeEmail(
  input: { title: string; cancelled: boolean; changes: string[]; activityUrl: string },
  ctx: MailContext,
): Rendered {
  if (input.cancelled) {
    return render(
      `Cancelled: ${input.title}`,
      [
        { kind: "p", text: `"${input.title}", an activity you saved, has been cancelled by the organiser.` },
        { kind: "link", label: "View details", url: input.activityUrl },
      ],
      ctx,
    );
  }
  return render(
    `Updated: ${input.title}`,
    [
      { kind: "p", text: `"${input.title}", an activity you saved, has changed: ${input.changes.join(", ")}.` },
      { kind: "link", label: "View the new details", url: input.activityUrl },
    ],
    ctx,
  );
}

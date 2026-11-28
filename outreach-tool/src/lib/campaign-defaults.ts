import type { Category } from "./constants.ts";

export const DEFAULT_TEMPLATES: Record<"A" | "B", { subject: string; body: string }> = {
  A: {
    subject: "Share {{name}}'s events with local people on My Hood Circle",
    body: `Hello,

My Hood Circle is a local website that helps residents find activities, clubs and events happening in their neighbourhood.

We would like {{name}} to be able to share its public events there. Posting events on My Hood Circle is permanently free for government departments and public bodies.

If you would like to take part, just reply to this email and we will help you get started.

Thank you for your time.

The My Hood Circle team`,
  },
  B: {
    subject: "One free year on My Hood Circle for {{name}}",
    body: `Hello,

My Hood Circle is a local website that helps residents find activities, clubs and events happening in their neighbourhood.

We would like {{name}} to be able to share its events with local people. Private organisations and charities that register by 31 December 2026 get one free year of posting events. After that, normal pricing applies.

You can also post a coupon for local people: your first two months of coupon posting are free.

If you would like to take part, just reply to this email and we will help you get started.

Thank you for your time.

The My Hood Circle team`,
  },
};

/** The starting wording for a campaign, chosen by who it is aimed at. */
export function defaultTemplateFor(category: Category): { subject: string; body: string } {
  return category === "government" ? DEFAULT_TEMPLATES.A : DEFAULT_TEMPLATES.B;
}

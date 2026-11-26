import "server-only";

const MAX_TITLE = 120;
const MAX_MERCHANT = 120;
const MAX_OFFER = 300;

export type CouponBody = {
  title?: string;
  merchantName?: string;
  offer?: string;
  validUntil?: string;
  activityId?: string;
  draft?: boolean;
};

export type ParsedCoupon = {
  title: string;
  merchantName: string;
  offer: string;
  validUntil: string | null;
  activityId: string | null;
};

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function parseCouponBody(
  body: CouponBody,
  user: { displayName: string; email: string },
  options: { draft: boolean },
): { ok: true; value: ParsedCoupon } | { ok: false; error: string } {
  const title = (body.title ?? "").trim();
  const offer = (body.offer ?? "").trim();
  const typedMerchant = (body.merchantName ?? "").trim();
  const merchantName =
    typedMerchant || user.displayName.trim() || user.email.split("@")[0];

  if (!options.draft && (!title || !offer)) {
    return { ok: false, error: "Add a coupon title and the offer." };
  }
  if (options.draft && !title && !offer && !typedMerchant) {
    return { ok: false, error: "Add something before saving a draft." };
  }
  if (
    title.length > MAX_TITLE ||
    offer.length > MAX_OFFER ||
    merchantName.length > MAX_MERCHANT
  ) {
    return { ok: false, error: "Text is too long." };
  }
  const validUntil = (body.validUntil ?? "").trim() || null;
  if (validUntil && !isRealDate(validUntil)) {
    return { ok: false, error: "Enter a valid expiry date." };
  }
  return {
    ok: true,
    value: {
      title,
      merchantName,
      offer,
      validUntil,
      activityId: (body.activityId ?? "").trim() || null,
    },
  };
}

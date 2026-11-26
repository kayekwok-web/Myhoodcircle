import { initialsFor } from "@/lib/profile-input";

/** Photo when set, otherwise the person's initials. Text is rendered as text only. */
export function Avatar({
  name,
  src,
  size = 80,
}: {
  name: string;
  src?: string | null;
  size?: number;
}) {
  const style = { width: size, height: size, fontSize: Math.round(size / 2.6) };
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        style={style}
        className="shrink-0 rounded-full border border-[#D7E4E5] bg-[#F0F7F7] object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={style}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#E8F4F4] font-semibold text-[#167C80]"
    >
      {initialsFor(name)}
    </span>
  );
}

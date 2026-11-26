export function OrganiserHideWarning({ count }: { count: number }) {
  return (
    <div
      role="alert"
      data-testid="hide-warning"
      className="rounded-2xl border border-[#F2C9A8] bg-[#FFF6EE] p-4 text-sm text-[#7A3E14]"
    >
      <p className="font-semibold">
        Many users have hidden your content &mdash; {count} people can&rsquo;t
        see you.
      </p>
      <p className="mt-1">
        Please note the site has a hide feature; if you post too much or
        unengaging content, people won&rsquo;t see it.
      </p>
    </div>
  );
}

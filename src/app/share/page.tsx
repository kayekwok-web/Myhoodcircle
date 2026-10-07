import { redirect } from "next/navigation";

/** Share is an action on cards — the Post page is the destination. */
export default function ShareRedirectPage() {
  redirect("/post");
}

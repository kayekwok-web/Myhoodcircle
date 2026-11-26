import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import { DELETE_CONFIRMATION } from "@/lib/account-delete";
import { deleteAccount } from "@/lib/profile";
import { guardAccountWrite } from "@/lib/route-guard";

export const dynamic = "force-dynamic";

export async function DELETE(request: Request) {
  try {
    const guard = await guardAccountWrite(request, "account-delete", 3);
    if ("response" in guard) return guard.response;
    let body: { confirm?: unknown } = {};
    try {
      body = (await request.json()) as { confirm?: unknown };
    } catch {
      /* fall through to the confirmation check */
    }
    if (body.confirm !== DELETE_CONFIRMATION) {
      return NextResponse.json(
        { error: `Type ${DELETE_CONFIRMATION} to confirm.` },
        { status: 400 },
      );
    }
    await deleteAccount(guard.user.id);
    await clearSessionCookie();
    return NextResponse.json({ message: "Your account has been deleted." });
  } catch {
    return NextResponse.json({ error: "Could not delete your account." }, { status: 500 });
  }
}

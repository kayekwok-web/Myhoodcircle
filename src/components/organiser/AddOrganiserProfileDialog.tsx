"use client";

import { AddOrganiserProfileForm } from "@/components/organiser/AddOrganiserProfileForm";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { OrganiserProfile } from "@/lib/organiser-types";

/** Adds a profile, or edits `profile` when given (give the dialog a `key` per profile). */
export function AddOrganiserProfileDialog({
  open,
  onOpenChange,
  onCreated,
  profile,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (profile: OrganiserProfile) => void;
  profile?: OrganiserProfile;
}) {
  const editing = Boolean(profile);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold leading-tight text-[#14383A]">
            {editing
              ? `Edit ${profile?.organiserName}`
              : "Add an organiser profile"}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? "Changes apply to new activities. Existing ones keep showing this profile."
              : "Post as a council, business, charity, group or performer. You can have up to 10."}
          </DialogDescription>
        </DialogHeader>
        <AddOrganiserProfileForm
          profile={profile}
          onSuccess={(created) => {
            onCreated(created);
            onOpenChange(false);
          }}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

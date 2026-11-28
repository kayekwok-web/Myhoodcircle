import type { ParsedFile } from "@/lib/contact-file";

export type PendingUpload = {
  campaignKey: string;
  fileName: string;
  parsed: ParsedFile;
  unticked: number[];
};

/**
 * Holds a parsed contact file in this browser tab's memory while the user moves to another
 * campaign tab. It is never written to storage and is gone when the page is reloaded.
 */
let pending: PendingUpload | null = null;

export const stashUpload = (upload: PendingUpload) => {
  pending = upload;
};
export const peekUpload = () => pending;
export const clearUpload = () => {
  pending = null;
};

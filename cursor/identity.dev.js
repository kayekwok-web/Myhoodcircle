// Plain JS twin of identity.dev.ts for bundlers that resolve the .js import
// from cursor/identity.ts. Keep in sync with identity.dev.ts.

/** @type {import("./identity.ts").DevViewer | null} */
export const DEV_VIEWER = {
  sub: "user:dev",
  // Local organiser tests: set MHC_ORGANISER_DOMAINS=mhc-local.test
  email: "organiser@mhc-local.test",
  name: "Dev Viewer",
  teamId: 1,
  teamRole: "admin",
};

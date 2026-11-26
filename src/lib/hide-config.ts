/**
 * Distinct people who must have hidden an organiser's content before that
 * organiser sees the warning. Override with MHC_HIDE_WARNING_THRESHOLD.
 */
const configured = Number(process.env.MHC_HIDE_WARNING_THRESHOLD);

export const HIDE_WARNING_THRESHOLD =
  Number.isInteger(configured) && configured > 0 ? configured : 10;

/** Upper bound on hides stored per user. */
export const MAX_HIDES_PER_USER = 500;

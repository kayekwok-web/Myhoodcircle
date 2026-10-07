export const featureFlags = {
  BOOST_ENABLED: false,
  MUSE_AUTO_POST_ENABLED: false,
  ADVANCED_PRICE_SEARCH_ENABLED: false,
  ROUTE_FEATURE_ENABLED: false,
} as const;

export type FeatureFlag = keyof typeof featureFlags;

export function isEnabled(flag: FeatureFlag): boolean {
  return featureFlags[flag];
}

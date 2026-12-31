/** Browsers have no separate hint for screen readers, so there it follows the label. */
export const spoken = (label: string, hint?: string) =>
  process.env.EXPO_OS === 'web' && hint ? { accessibilityLabel: `${label}. ${hint}` } : { accessibilityLabel: label, accessibilityHint: hint };

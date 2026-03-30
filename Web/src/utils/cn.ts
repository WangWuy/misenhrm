/**
 * Utility to merge CSS class names (SCSS Module compatible).
 * Filters out falsy values for conditional class application.
 *
 * Usage: cn(styles.card, isActive && styles.active, className)
 */
export function cn(
  ...inputs: (string | undefined | null | false)[]
): string {
  return inputs.filter(Boolean).join(' ');
}

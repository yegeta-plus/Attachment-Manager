import { useTheme } from "@/contexts/ThemeContext";

/**
 * Returns the design tokens for the current theme.
 * Delegates to ThemeContext so it respects both system preference
 * and the user's manual override stored in AsyncStorage.
 */
export function useColors() {
  const { c } = useTheme();
  return c;
}

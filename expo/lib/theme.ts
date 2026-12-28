import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#f7f9f7",
    foreground: "#13271d",
    card: "#ffffff",
    cardForeground: "#13271d",
    primary: "#175c41",
    primaryForeground: "#ffffff",
    secondary: "#e8f1eb",
    secondaryForeground: "#18412f",
    muted: "#ebf2ed",
    mutedForeground: "#4a5e52",
    destructive: "#b42f35",
    destructiveForeground: "#ffffff",
    border: "#dae5dd",
    input: "#eff5f1",
  },
  dark: {
    background: "#0f1813",
    foreground: "#e8f3eb",
    card: "#19251e",
    cardForeground: "#e8f3eb",
    primary: "#7ec7a0",
    primaryForeground: "#0e2317",
    secondary: "#25362c",
    secondaryForeground: "#daede1",
    muted: "#24342b",
    mutedForeground: "#adc2b4",
    destructive: "#f57476",
    destructiveForeground: "#2f1114",
    border: "#314338",
    input: "#223128",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};

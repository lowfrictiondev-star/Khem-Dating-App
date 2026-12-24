export const colors = {
  // Primary brand colors from logo
  primary: '#9D4EDD',        // Main purple
  primaryDark: '#7209B7',     // Deep purple
  primaryLight: '#C77DFF',    // Light purple

  secondary: '#4CC9F0',       // Cyan blue
  secondaryDark: '#3A9BBA',   // Darker cyan
  secondaryLight: '#72DDF7',  // Light cyan

  accent: '#B565F2',          // Bright purple (for CTAs)
  accentGlow: '#E0AAFF',      // Soft glow

  // Dark theme colors
  background: '#FFFFFF',
  backgroundDark: '#240046',  // From logo dark areas
  surface: '#F8F9FA',
  surfaceDark: '#10002B',

  // Text colors (high contrast against purple/cyan)
  text: {
    primary: '#1A1A1A',       // Black for light backgrounds
    secondary: '#666666',
    disabled: '#999999',
    inverse: '#FFFFFF',       // White for dark/purple backgrounds
  },

  // Status colors (adjusted to complement purple/cyan)
  status: {
    success: '#10B981',       // Green (not conflicting)
    warning: '#F59E0B',       // Amber
    error: '#EF4444',         // Red
  },

  // Gradients matching logo
  gradient: {
    primary: ['#9D4EDD', '#7209B7', '#4CC9F0'] as const,     // Full gradient
    hero: ['#B565F2', '#72DDF7'] as const,                   // Simplified 2-color
    purple: ['#9D4EDD', '#7209B7'] as const,                 // Purple-only
    cyan: ['#4CC9F0', '#72DDF7'] as const,                   // Cyan-only
  },
};

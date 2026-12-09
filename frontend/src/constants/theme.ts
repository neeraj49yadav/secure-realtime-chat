export const theme = {
  colors: {
    // Backgrounds & Surface (Pure Light Mode)
    bg: '#f0f2f5', // Clean, crisp modern surface
    bgCard: '#ffffff',
    bgChat: '#efeae2', // WhatsApp signature light chat background
    bgHeader: '#ffffff',
    border: '#e2e8f0',
    borderDark: '#cbd5e1',

    // Card surfaces
    card: '#ffffff',
    cardHover: '#f8fafc',
    cardBorder: '#e2e8f0',
    cardBorderHover: '#cbd5e1',
    glassBackdrop: 'rgba(15, 23, 42, 0.45)',

    // WhatsApp Emerald Green Brand Colors
    primary: '#00a884',
    primaryDark: '#008069',
    primaryLight: '#25d366',
    primaryDim: 'rgba(0, 168, 132, 0.12)',

    accent: '#0284c7', // Sky Cyan
    accentDim: 'rgba(2, 132, 199, 0.12)',

    purple: '#7c3aed',
    purpleDim: 'rgba(124, 58, 237, 0.12)',

    danger: '#ef4444',
    dangerLight: '#f87171',
    dangerDim: 'rgba(239, 68, 68, 0.12)',

    warning: '#f59e0b',
    warningDim: 'rgba(245, 158, 11, 0.12)',

    // Typography (High-contrast, crisp dark text for Light Mode)
    text: '#111827',
    textSecondary: '#475569',
    textMuted: '#64748b',
    textDim: '#94a3b8',

    // Inputs & Elements
    inputBg: '#ffffff',
    inputBorder: '#cbd5e1',
    inputBorderFocus: '#00a884',

    // Message Bubbles (WhatsApp Light Mode Classic)
    bubbleMe: '#d9fdd3', // WhatsApp light green
    bubbleMeText: '#111b21',
    bubblePeer: '#ffffff', // Crisp white incoming
    bubblePeerBorder: '#e2e8f0',
    bubblePeerText: '#111b21'
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48
  },
  radii: {
    xs: 4,
    sm: 8,
    md: 14,
    lg: 20,
    xl: 28,
    full: 9999
  },
  shadows: {
    sm: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 1
    },
    md: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 3
    },
    lg: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.12,
      shadowRadius: 16,
      elevation: 6
    }
  }
};

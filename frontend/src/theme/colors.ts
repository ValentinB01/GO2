// Theme colors for go2 app
export const Colors = {
  // Backgrounds
  trueBlack: '#000000',
  deepCharcoal: '#121212',
  cardBg: '#1C1C1E',
  glassBg: 'rgba(28, 28, 30, 0.65)',
  glassDark: 'rgba(10, 10, 10, 0.85)',

  // Text
  textPrimary: '#FFFFFF',
  textSecondary: '#EBEBF5',
  textTertiary: 'rgba(235, 235, 245, 0.6)',
  textInverse: '#000000',

  // Mode accents
  driver: '#0A84FF',
  driverGlow: 'rgba(10, 132, 255, 0.3)',
  passenger: '#30D158',
  passengerGlow: 'rgba(48, 209, 88, 0.3)',
  sender: '#FF9F0A',
  senderGlow: 'rgba(255, 159, 10, 0.3)',

  // Status
  error: '#FF453A',
  warning: '#FFD60A',
  success: '#30D158',

  // Borders
  glassEdge: 'rgba(255, 255, 255, 0.1)',
  border: '#2C2C2E',
  borderLight: 'rgba(255, 255, 255, 0.15)',
};

export type AppMode = 'driver' | 'passenger' | 'sender';

export const getModeColor = (mode: AppMode) => {
  switch (mode) {
    case 'driver': return Colors.driver;
    case 'passenger': return Colors.passenger;
    case 'sender': return Colors.sender;
  }
};

export const getModeGlow = (mode: AppMode) => {
  switch (mode) {
    case 'driver': return Colors.driverGlow;
    case 'passenger': return Colors.passengerGlow;
    case 'sender': return Colors.senderGlow;
  }
};

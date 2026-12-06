/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        brand: {
          sky: '#3B82F6',
          electric: '#388BFF',
          royal: '#2563EB',
          deep: '#1D4ED8',
          ice: '#EFF6FF',
          soft: '#2563EB',
        },
        surface: {
          bg: '#F4F7FB',
          card: '#FFFFFF',
          elevated: '#EEF3FA',
          border: '#DCE5F2',
        },
        finance: {
          income: '#059669',
          expense: '#E11D48',
          warning: '#D97706',
        },
      },
    },
  },
  plugins: [],
};

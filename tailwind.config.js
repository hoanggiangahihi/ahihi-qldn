/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        agribank: {
          DEFAULT: '#8B1D3B',
          dark: '#6E142D',
          light: '#FDF2F4',
          gold: '#D97706',
        },
      },
    },
  },
  plugins: [],
};

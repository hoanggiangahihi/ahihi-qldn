/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        agribank: {
          DEFAULT: '#AE1C3F',
          dark: '#8A1432',
          deep: '#6E0F27',
          bright: '#C82A50',
          light: '#FDF7F8',
          tint: '#F8EAEE',
          border: '#D8B8C1',
          gold: '#D49A24',
        },
      },
    },
  },
  plugins: [],
};

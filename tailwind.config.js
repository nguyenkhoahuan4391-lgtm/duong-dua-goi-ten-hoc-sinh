/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Be Vietnam Pro"', '"Plus Jakarta Sans"', '"Segoe UI"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        school: {
          red: '#DC2626',
          redDark: '#B91C1C',
          track: '#EA580C',
          wall: '#F59E0B',
          leaf: '#15803D',
          ink: '#0F172A',
        },
      },
    },
  },
  plugins: [],
};

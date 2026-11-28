/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: { 50: '#eaf5f7', 100: '#d7edf0', 200: '#b7dfe2', 500: '#1596a0', 600: '#087e8b', 700: '#086d7a', 800: '#123b50' },
        navy: { 700: '#1c596c', 800: '#16485d', 900: '#123b50' },
        mist: '#eaf5f7',
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(10,28,55,.06), 0 4px 16px rgba(10,28,55,.06)' },
    },
  },
  plugins: [],
};

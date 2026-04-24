/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        rappi: {
          orange: '#FF441F',
          dark: '#1A1A2E',
          gray: '#F5F5F5',
        }
      }
    }
  },
  plugins: []
}

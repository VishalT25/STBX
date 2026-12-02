/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: '#0d0c0e',
        surface: '#141316',
        'surface-card': '#18171b',
        'surface-card-hover': '#201f24',
        accent: {
          primary: '#e11d48',
          rose: '#fb7185',
          bordeaux: '#be123c',
        },
        label: {
          primary: '#f5f5f7',
          secondary: '#86868b',
        },
        status: {
          active: '#10b981',
          warning: '#f59e0b',
        },
      },
      fontFamily: {
        display: [
          "'Bricolage Grotesque'",
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
        sans: [
          "'Hanken Grotesk'",
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
        mono: ["'Geist Mono'", "'SF Mono'", 'Menlo', 'monospace'],
      },
      borderRadius: {
        dialog: '28px',
      },
      transitionTimingFunction: {
        spring: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};

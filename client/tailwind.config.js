/** @type {import('tailwindcss').Config} */
import daisyui from 'daisyui';

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'var(--font-body)',
          'Hanken Grotesk',
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          'system-ui',
          'sans-serif'
        ],
        display: [
          'var(--font-heading)',
          'Bricolage Grotesque',
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          'system-ui',
          'sans-serif'
        ],
        heading: [
          'var(--font-heading)',
          'Bricolage Grotesque',
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          'sans-serif'
        ],
        mono: [
          'Geist Mono',
          'ui-monospace',
          'SFMono-Regular',
          '"SF Mono"',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace'
        ],
      },
      colors: {
        maroon: {
          50: '#fff1f2',
          100: '#ffe4e6',
          200: '#fecdd3',
          300: '#fda4af',
          400: '#fb7185',
          500: '#f43f5e',
          600: '#e11d48',
          700: '#be123c', // Wine red
          800: '#9f1239', // Rich maroon
          900: '#881337', // Deep bordeaux
        },
        analog: {
          canvas: '#141314',
          panel: '#191718',
          surface: '#201d1e',
          hover: '#292426',
          border: '#30292b',
          subtle: '#453a3d',
          muted: '#9a8e91',
          text: '#eae5e6',
        }
      },
      boxShadow: {
        'analog-maroon': '0 0 20px -3px rgba(190, 18, 60, 0.3)',
      }
    },
  },
  plugins: [
    daisyui
  ],
  daisyui: {
    themes: [
      {
        maroonwine: {
          "primary": "#be123c",          // Wine Red / Maroon
          "primary-content": "#fff1f2",
          "secondary": "#fb7185",        // Rose highlight
          "accent": "#9f1239",           // Deep Bordeaux
          "neutral": "#292426",
          "base-100": "#141314",        // Warm dark lacquer canvas
          "base-200": "#191718",        // Panels
          "base-300": "#252123",        // Surface / borders
          "base-content": "#eae5e6",    // Off-white
          "info": "#38bdf8",
          "success": "#10b981",
          "warning": "#f59e0b",
          "error": "#f43f5e",
        },
      }
    ],
    defaultTheme: "maroonwine",
    logs: false,
  }
}

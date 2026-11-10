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
        sans: ['Instrument Sans', 'sans-serif'],
        display: ['Space Grotesk', 'sans-serif'],
        mono: ['IBM Plex Mono', 'monospace'],
      },
      colors: {
        aquamarine: {
          50: '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e',
        },
        analog: {
          canvas: '#121515',
          panel: '#171b1a',
          surface: '#1d2221',
          hover: '#242a29',
          border: '#2b3331',
          subtle: '#3b4542',
          muted: '#8e9995',
          text: '#e3e7e5',
        }
      }
    },
  },
  plugins: [
    daisyui
  ],
  daisyui: {
    themes: [
      {
        swissanalog: {
          "primary": "#14b8a6",          // Aquamarine
          "primary-content": "#042f2e",
          "secondary": "#38bdf8",
          "accent": "#f59e0b",
          "neutral": "#242a29",
          "base-100": "#121515",        // Warm analog canvas
          "base-200": "#171b1a",        // Structured panels
          "base-300": "#222827",        // Sub-elements / borders
          "base-content": "#e3e7e5",    // Warm off-white
          "info": "#38bdf8",
          "success": "#10b981",
          "warning": "#f59e0b",
          "error": "#f43f5e",
        },
      }
    ],
    defaultTheme: "swissanalog",
    logs: false,
  }
}

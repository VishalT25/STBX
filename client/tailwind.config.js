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
        amber: {
          50: '#fffbeb',
          100: '#fef3c7',
          200: '#fde68a',
          300: '#fcd34d',
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706',
          700: '#b45309',
        },
        analog: {
          canvas: '#131414',
          panel: '#181a19',
          surface: '#1e201f',
          hover: '#262928',
          border: '#2b2e2d',
          subtle: '#3d4240',
          muted: '#929895',
          text: '#e8eae8',
        }
      },
      boxShadow: {
        'analog-amber': '0 0 20px -3px rgba(245, 158, 11, 0.25)',
      }
    },
  },
  plugins: [
    daisyui
  ],
  daisyui: {
    themes: [
      {
        warmamber: {
          "primary": "#f59e0b",          // Warm analog amber
          "primary-content": "#1c1404",
          "secondary": "#fbbf24",        // Golden highlight
          "accent": "#ea580c",           // Warm orange
          "neutral": "#262928",
          "base-100": "#131414",        // Warm analog canvas
          "base-200": "#181a19",        // Panels
          "base-300": "#242726",        // Surface / borders
          "base-content": "#e8eae8",    // Warm off-white
          "info": "#38bdf8",
          "success": "#10b981",
          "warning": "#f59e0b",
          "error": "#f43f5e",
        },
      }
    ],
    defaultTheme: "warmamber",
    logs: false,
  }
}

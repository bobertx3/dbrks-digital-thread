/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        accent: 'rgb(var(--accent) / <alpha-value>)',
        'accent-tint': 'rgb(var(--accent-tint) / <alpha-value>)',
        'accent-border': 'rgb(var(--accent-border) / <alpha-value>)',
        good: 'rgb(var(--good) / <alpha-value>)',
        'good-tint': 'rgb(var(--good-tint) / <alpha-value>)',
        info: 'rgb(var(--info) / <alpha-value>)',
        warn: 'rgb(var(--warn) / <alpha-value>)',
        'warn-tint': 'rgb(var(--warn-tint) / <alpha-value>)',
        'warn-border': 'rgb(var(--warn-border) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        'ink-muted': 'rgb(var(--ink-muted) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        'surface-sunken': 'rgb(var(--surface-sunken) / <alpha-value>)',
        line: 'rgb(var(--border) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['"DM Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"DM Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      fontSize: {
        label: ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.06em' }],
      },
      borderRadius: { tile: '10px', card: '12px', modal: '16px' },
    },
  },
  plugins: [],
}

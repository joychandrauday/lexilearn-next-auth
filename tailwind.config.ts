import type { Config } from 'tailwindcss';

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-hind-siliguri)', 'system-ui', 'sans-serif'],
        hind: ['var(--font-hind-siliguri)', 'system-ui', 'sans-serif'],
      },
      colors: {
        primary: {
          DEFAULT: 'var(--color-primary)',
          dark: 'var(--color-primary-dark)',
          tint: 'var(--color-primary-tint)',
        },
        accent: 'var(--color-accent)',
        cream: 'var(--color-bg-cream)',
        ink: 'var(--color-ink)',
        muted: 'var(--color-muted)',
        success: 'var(--color-success)',
        danger: 'var(--color-danger)',
        line: 'var(--color-line)',
        warning: {
          bg: 'var(--color-warning-bg)',
          text: 'var(--color-warning-text)',
        },
      },
    },
  },
  plugins: [],
} as Config;

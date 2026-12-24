/** @type {import('tailwindcss').Config} */
export default {
  content: ["./src/**/*.{html,js,svelte,ts}"],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: 'rgb(var(--color-bg-canvas) / <alpha-value>)',
        surface: 'rgb(var(--color-bg-surface) / <alpha-value>)',
        'surface-alt': 'rgb(var(--color-bg-surface-alt) / <alpha-value>)',
        'surface-muted': 'rgb(var(--color-bg-surface-muted) / <alpha-value>)',
        'surface-deep': 'rgb(var(--color-bg-surface-deep) / <alpha-value>)',
        'surface-input': 'rgb(var(--color-bg-surface-input) / <alpha-value>)',
        'surface-control': 'rgb(var(--color-bg-surface-control) / <alpha-value>)',
        'surface-header': 'rgb(var(--color-bg-surface-header) / <alpha-value>)',
        'surface-hover': 'rgb(var(--color-bg-surface-hover) / <alpha-value>)',
        track: 'rgb(var(--color-bg-track) / <alpha-value>)',
        primary: 'rgb(var(--color-text-primary) / <alpha-value>)',
        secondary: 'rgb(var(--color-text-secondary) / <alpha-value>)',
        muted: 'rgb(var(--color-text-muted) / <alpha-value>)',
        subtle: 'rgb(var(--color-text-subtle) / <alpha-value>)',
        line: 'rgb(var(--color-border) / <alpha-value>)',
        'line-subtle': 'rgb(var(--color-border-subtle) / <alpha-value>)',
        'line-dim': 'rgb(var(--color-border-dim) / <alpha-value>)',
        'line-strong': 'rgb(var(--color-border-strong) / <alpha-value>)',
        accent: 'rgb(var(--color-accent) / <alpha-value>)',
      }
    }
  },

  plugins: []
};

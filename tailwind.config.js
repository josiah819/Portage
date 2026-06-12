/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: 'rgb(var(--c-bg) / <alpha-value>)',
        surface: 'rgb(var(--c-surface) / <alpha-value>)',
        sunken: 'rgb(var(--c-sunken) / <alpha-value>)',
        line: 'rgb(var(--c-line) / <alpha-value>)',
        ink: 'rgb(var(--c-ink) / <alpha-value>)',
        dim: 'rgb(var(--c-dim) / <alpha-value>)',
        faint: 'rgb(var(--c-faint) / <alpha-value>)',
        pine: 'rgb(var(--c-pine) / <alpha-value>)',
        'pine-deep': 'rgb(var(--c-pine-deep) / <alpha-value>)',
        ember: 'rgb(var(--c-ember) / <alpha-value>)',
        lake: 'rgb(var(--c-lake) / <alpha-value>)',
        gold: 'rgb(var(--c-gold) / <alpha-value>)',
        danger: 'rgb(var(--c-danger) / <alpha-value>)',
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['"Hanken Grotesk"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgb(24 32 27 / 0.04), 0 4px 14px rgb(24 32 27 / 0.05)',
        lift: '0 2px 6px rgb(24 32 27 / 0.07), 0 14px 34px rgb(24 32 27 / 0.11)',
        pop: '0 10px 38px rgb(16 24 19 / 0.16), 0 2px 8px rgb(16 24 19 / 0.08)',
        drawer: '-16px 0 48px rgb(16 24 19 / 0.16)',
        ghost: '0 18px 44px rgb(16 24 19 / 0.26), 0 4px 12px rgb(16 24 19 / 0.18)',
      },
      spacing: {
        'safe-top': 'env(safe-area-inset-top)',
        'safe-bottom': 'env(safe-area-inset-bottom)',
      },
      transitionTimingFunction: {
        swift: 'cubic-bezier(0.22, 1, 0.36, 1)',
        spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
      keyframes: {
        rise: {
          '0%': { opacity: '0', transform: 'translateY(10px) scale(0.99)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        pulseDot: {
          '0%, 100%': { transform: 'scale(1)', opacity: '1' },
          '50%': { transform: 'scale(1.35)', opacity: '0.6' },
        },
      },
      animation: {
        rise: 'rise 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-in': 'fadeIn 0.3s ease-out both',
        shimmer: 'shimmer 2.2s linear infinite',
        'pulse-dot': 'pulseDot 2s ease-in-out infinite',
      },
      screens: { xs: '475px' },
    },
  },
  plugins: [],
}

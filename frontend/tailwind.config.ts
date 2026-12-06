import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#FAF9F6',
        cream: '#F3F0E9',
        sage: {
          DEFAULT: '#A8BFA3',
          light: '#E4EDE2',
          dark: '#6D8C67',
        },
        lavender: {
          DEFAULT: '#C7BCEB',
          light: '#EFEBF9',
          dark: '#7968B0',
        },
        peach: {
          DEFAULT: '#F4C7B8',
          light: '#FCECE6',
          dark: '#C9755A',
        },
        sun: {
          DEFAULT: '#F3E4AE',
          light: '#FBF6E2',
          dark: '#A68B2E',
        },
        coral: {
          DEFAULT: '#E8A598',
          light: '#FBEAE7',
          dark: '#B84A39',
        },
        charcoal: '#30352F',
        mutedgrey: '#858A83',
        borderwarm: '#EAE6DD',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '20px',
        xl2: '22px',
      },
      boxShadow: {
        soft: '0 8px 30px -12px rgba(48, 53, 47, 0.08)',
        card: '0 4px 20px -6px rgba(48, 53, 47, 0.06), 0 1px 3px rgba(48, 53, 47, 0.03)',
        float: '0 16px 40px -14px rgba(48, 53, 47, 0.12)',
      },
    },
  },
  plugins: [],
}

export default config

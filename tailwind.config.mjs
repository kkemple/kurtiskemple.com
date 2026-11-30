/** @type {import('tailwindcss').Config} */
import defaultTheme from 'tailwindcss/defaultTheme.js'
export default {
  content: [
    // Add your content sources here
    "./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}",
  ],
  theme: {
    extend: {
      colors: {
        'raptures-light': '#F6F3E7',
        'naval-night': '#011C39',
        'poseidon': '#143C5D',
        'silver-thistle-beige': '#E7D5C5',
        'honey-crusted-chicken': '#FFBB55',
        'autumn-fire': '#C44E4F',
      },
      fontFamily: {
        sans: ['var(--font-open-sans)', ...defaultTheme.fontFamily.sans],
        heading: ['var(--font-abril-fatface)', ...defaultTheme.fontFamily.serif],
      },
      fontSize: {
        'h1': ['clamp(1.4rem, 2.8vw, 2.1rem)', { lineHeight: '1.2' }],
        'h2': ['1.6rem', { lineHeight: '1.15' }],
        'h3': ['1.4rem', { lineHeight: '1.15' }],
        'h4': ['1.05rem', { lineHeight: '1.15' }],
        'h5': ['0.875rem', { lineHeight: '1.15' }],
        'h6': ['0.7rem', { lineHeight: '1.15' }],
      }
    },
  },
  plugins: [],
}

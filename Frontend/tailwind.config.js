import forms from '@tailwindcss/forms';
import containerQueries from '@tailwindcss/container-queries';

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './*.{js,ts,jsx,tsx}', './components/**/*.{js,ts,jsx,tsx}', './lib/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#784e97',
        'primary-hover': '#8e62b0',
        'accent-teal': '#8FD9D9',
        'background-light': '#f3f0ff',
        'background-dark': '#1d1a23',
        'surface-dark': '#2A2534',
        'input-bg': '#211f23',
        'input-border': '#48434c',
      },
      fontFamily: {
        display: ['Plus Jakarta Sans', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: '0.5rem',
        lg: '1rem',
        xl: '1.5rem',
        '2xl': '2rem',
        full: '9999px',
      },
      boxShadow: {
        glow: '0 0 15px rgba(120, 78, 151, 0.3)',
        'glow-teal': '0 0 10px rgba(143, 217, 217, 0.2)',
      },
    },
  },
  plugins: [forms, containerQueries],
};

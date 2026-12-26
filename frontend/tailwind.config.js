import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#effaff',
          100: '#dff6ff',
          500: '#06b6d4',
          600: '#0284c7',
          700: '#0369a1',
          900: '#0c4a6e'
        },
        ink: '#102a43'
      },
      boxShadow: {
        soft: '0 18px 50px rgba(16, 42, 67, 0.08)',
        glow: '0 20px 70px rgba(14, 165, 233, 0.18)'
      }
    }
  },
  plugins: [forms]
};

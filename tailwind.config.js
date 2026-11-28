/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php',
    './storage/framework/views/*.php',
    './resources/views/**/*.blade.php',
    './resources/js/**/*.{ts,tsx,js,jsx}',
  ],
  theme: {
    extend: {
      screens: {
        fhd: { raw: '(min-width: 1536px) and (min-height: 820px)' },
      },
    },
  },
  plugins: [],
}

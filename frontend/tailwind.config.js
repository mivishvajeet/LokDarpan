/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        editorial: ['Newsreader', 'Georgia', 'Times New Roman', 'serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        paper: '#F4F1E9',
        surface: '#FAF9F6',
        ink: '#171916',
        muted: '#68645C',
        rule: '#D6D3CB',
        vermilion: '#A94332',
        forest: '#496B58',
        brass: '#A58A52',
      },
    },
  },
  plugins: [],
};

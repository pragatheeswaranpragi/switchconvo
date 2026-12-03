/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          'system-ui',
          'sans-serif'
        ],
        mono: [
          '"SF Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace'
        ]
      },
      colors: {
        sequoia: {
          canvas: '#0D0E12',
          heading: '#F5F5F7',
          secondary: '#86868B',
          blue: '#0A84FF',
          indigo: '#5E5CE6',
          teal: '#64D2FF',
          green: '#30D158',
          orange: '#FF9F0A',
          coral: '#FF6B57'
        }
      },
      boxShadow: {
        glass: '0 20px 50px rgba(0, 0, 0, 0.5)',
        'glass-sm': '0 12px 32px rgba(0, 0, 0, 0.38)',
        'blue-glow': '0 8px 28px rgba(10, 132, 255, 0.38)'
      }
    }
  },
  plugins: []
};

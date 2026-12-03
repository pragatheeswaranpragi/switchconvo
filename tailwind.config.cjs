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
          canvas: '#F5F5F7',
          heading: '#1D1D1F',
          secondary: '#6E6E73',
          tertiary: '#86868B',
          blue: '#007AFF',
          indigo: '#5856D6',
          teal: '#0071A4',
          green: '#34C759',
          orange: '#FF9500',
          coral: '#FF3B30'
        }
      },
      boxShadow: {
        glass: '0 20px 50px rgba(15, 23, 42, 0.08), 0 2px 8px rgba(15, 23, 42, 0.04)',
        'glass-sm': '0 10px 28px rgba(15, 23, 42, 0.06), 0 1px 4px rgba(15, 23, 42, 0.04)',
        'blue-glow': '0 8px 24px rgba(0, 122, 255, 0.28)'
      }
    }
  },
  plugins: []
};

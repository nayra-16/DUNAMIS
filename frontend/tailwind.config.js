/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // DUNAMIS Official Palette
        dunamis: {
          'black-deep': '#111111',
          'gold-champagne': '#C5A15C',
          'gold-light': '#D4B87A',
          'gold-dark': '#A68542',
          ivory: '#F6F5F1',
          'ivory-dark': '#E8E6DF',
          white: '#FFFFFF',
        },
        // Semantic colors
        primary: {
          DEFAULT: '#C5A15C',
          light: '#D4B87A',
          dark: '#A68542',
          foreground: '#111111',
        },
        secondary: {
          DEFAULT: '#111111',
          light: '#2D2D2D',
          dark: '#0A0A0A',
          foreground: '#F6F5F1',
        },
        background: {
          DEFAULT: '#F6F5F1',
          dark: '#111111',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          dark: '#1A1A1A',
        },
        muted: {
          DEFAULT: '#E8E6DF',
          dark: '#2D2D2D',
          foreground: '#6B6B6B',
          darkForeground: '#9CA3AF',
        },
        accent: {
          DEFAULT: '#C5A15C',
          foreground: '#111111',
        },
        destructive: {
          DEFAULT: '#DC2626',
          foreground: '#FFFFFF',
        },
        success: {
          DEFAULT: '#16A34A',
          foreground: '#FFFFFF',
        },
        warning: {
          DEFAULT: '#F59E0B',
          foreground: '#111111',
        },
        info: {
          DEFAULT: '#2563EB',
          foreground: '#FFFFFF',
        },
        border: {
          DEFAULT: '#E5E4DF',
          dark: '#2E303A',
        },
        ring: {
          DEFAULT: '#C5A15C',
        },
      },
      fontFamily: {
        heading: ['Playfair Display', 'Cormorant Garamond', 'Georgia', 'serif'],
        body: ['Inter', 'DM Sans', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      fontSize: {
        'display-xl': ['4.5rem', { lineHeight: '1.1', letterSpacing: '-0.02em' }],
        'display-lg': ['3.5rem', { lineHeight: '1.15', letterSpacing: '-0.01em' }],
        'display-md': ['2.5rem', { lineHeight: '1.2', letterSpacing: '0' }],
        'display-sm': ['2rem', { lineHeight: '1.25', letterSpacing: '0' }],
        'heading-xl': ['1.5rem', { lineHeight: '1.3', letterSpacing: '-0.01em' }],
        'heading-lg': ['1.25rem', { lineHeight: '1.35', letterSpacing: '0' }],
        'heading-md': ['1.125rem', { lineHeight: '1.4', letterSpacing: '0' }],
        'heading-sm': ['1rem', { lineHeight: '1.45', letterSpacing: '0' }],
        'body-lg': ['1.125rem', { lineHeight: '1.6', letterSpacing: '0.01em' }],
        'body-md': ['1rem', { lineHeight: '1.6', letterSpacing: '0.01em' }],
        'body-sm': ['0.875rem', { lineHeight: '1.5', letterSpacing: '0.01em' }],
        caption: ['0.75rem', { lineHeight: '1.5', letterSpacing: '0.02em' }],
      },
      spacing: {
        1: '0.25rem', // 4px
        2: '0.5rem', // 8px
        3: '0.75rem', // 12px
        4: '1rem', // 16px
        5: '1.5rem', // 24px
        6: '2rem', // 32px
        8: '3rem', // 48px
        10: '4rem', // 64px
        12: '6rem', // 96px
        16: '8rem', // 128px
        20: '10rem', // 160px
      },
      borderRadius: {
        sm: '0.25rem', // 4px
        md: '0.5rem', // 8px
        lg: '0.75rem', // 12px
        xl: '1rem', // 16px
        '2xl': '1.5rem', // 24px
        full: '9999px',
      },
      boxShadow: {
        sm: '0 1px 2px rgba(17, 17, 17, 0.05)',
        md: '0 4px 12px rgba(17, 17, 17, 0.08)',
        lg: '0 12px 32px rgba(17, 17, 17, 0.12)',
        xl: '0 20px 48px rgba(17, 17, 17, 0.15)',
        gold: '0 4px 20px rgba(197, 161, 92, 0.3)',
        'gold-lg': '0 8px 32px rgba(197, 161, 92, 0.4)',
        inner: 'inset 0 2px 4px rgba(17, 17, 17, 0.05)',
      },
      transitionDuration: {
        fast: '150ms',
        normal: '250ms',
        slow: '350ms',
      },
      transitionTimingFunction: {
        'ease-in-out': 'cubic-bezier(0.4, 0, 0.2, 1)',
        'ease-out': 'cubic-bezier(0, 0, 0.2, 1)',
        'ease-in': 'cubic-bezier(0.4, 0, 1, 1)',
      },
      zIndex: {
        dropdown: '100',
        sticky: '200',
        fixed: '300',
        'modal-backdrop': '400',
        modal: '500',
        popover: '600',
        tooltip: '700',
        toast: '800',
      },
      screens: {
        xs: '480px',
        sm: '640px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
        '2xl': '1440px',
        '3xl': '1920px',
      },
    },
  },
  plugins: [],
};

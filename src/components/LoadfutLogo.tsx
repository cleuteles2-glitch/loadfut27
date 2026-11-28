interface LoadfutLogoProps {
  size?: 'sm' | 'md' | 'lg'
  withText?: boolean
  inverted?: boolean
}

export function LoadfutLogo({ size = 'md', withText = false, inverted = false }: LoadfutLogoProps) {
  const dim = size === 'sm' ? 24 : size === 'lg' ? 40 : 30

  return (
    <span className="inline-flex items-center gap-2 select-none">
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="lf-green-grad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#059669" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>
        <rect
          width="40"
          height="40"
          rx="11"
          fill={inverted ? '#FFFFFF' : 'url(#lf-green-grad)'}
        />
        {/* Geometric L */}
        <path
          d="M10 11H14.5V24.5H20.5L18.8 29H10V11Z"
          fill={inverted ? '#059669' : '#FFFFFF'}
        />
        {/* Geometric F + Speed/Lightning Cut */}
        <path
          d="M21 11H31L29.2 15.2H24.8V18.2H28.8L27.1 22.2H24.8V29H20.5L21 11Z"
          fill={inverted ? '#064E3B' : '#D1FAE5'}
        />
        {/* Speed Bolt Accent */}
        <path
          d="M27.8 22.2L31.5 22.2L26.2 31L27.5 25.5H25.2L27.8 22.2Z"
          fill={inverted ? '#10B981' : '#FFFFFF'}
        />
      </svg>
      {withText && (
        <span
          className={`font-diatype-condensed text-lg font-bold tracking-wider uppercase ${
            inverted ? 'text-white' : 'text-[#0F1F17]'
          }`}
        >
          LOAD<span className={inverted ? 'text-[#D1FAE5]' : 'text-[#059669]'}>FUT</span>
        </span>
      )}
    </span>
  )
}

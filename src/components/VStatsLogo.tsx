interface VStatsLogoProps {
  size?: 'sm' | 'md' | 'lg'
  withText?: boolean
}

export function VStatsLogo({ size = 'md', withText = false }: VStatsLogoProps) {
  const dim = size === 'sm' ? 22 : size === 'lg' ? 38 : 28

  return (
    <span className="inline-flex items-center gap-2 select-none">
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="10" fill="#a3e635" fillOpacity="0.14" />
        <path
          d="M9.5 10.5L17.2 26.5H19.4L27 10.5H22.6L18.3 20.1L13.9 10.5H9.5Z"
          fill="#a3e635"
        />
        <path
          d="M23.2 10.5L26.8 10.5L24.5 15.2L22.2 12.8L23.2 10.5Z"
          fill="#d9f99d"
        />
      </svg>
      {withText && (
        <span className="font-diatype-condensed text-lg font-bold tracking-wider text-white uppercase">
          VSTATS
        </span>
      )}
    </span>
  )
}

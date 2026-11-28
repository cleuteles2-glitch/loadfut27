import { useState } from 'react'

interface TeamCrestProps {
  name: string
  short: string
  color: string
  logoUrl?: string
  size?: 'sm' | 'md' | 'lg'
}

export function TeamCrest({ name, short, color, logoUrl, size = 'md' }: TeamCrestProps) {
  const [imgError, setImgError] = useState(false)

  const dim =
    size === 'sm'
      ? 'w-7 h-7 text-[9px]'
      : size === 'lg'
        ? 'w-14 h-14 text-sm'
        : 'w-9 h-9 text-[10px]'

  if (logoUrl && !imgError) {
    return (
      <div
        title={name}
        className={`${dim} rounded-full bg-white border border-[#DCE7E0] p-1 flex items-center justify-center shrink-0 shadow-xs overflow-hidden`}
      >
        <img
          src={logoUrl}
          alt={name}
          onError={() => setImgError(true)}
          className="w-full h-full object-contain"
        />
      </div>
    )
  }

  return (
    <div
      title={name}
      className={`${dim} rounded-full flex items-center justify-center font-extrabold tracking-tight text-white shrink-0 select-none border-2 border-white shadow-sm`}
      style={{
        background: `radial-gradient(circle at 30% 25%, ${color}, ${color}cc 75%, #064E3B 100%)`,
        boxShadow: `0 2px 10px ${color}33`,
      }}
    >
      {short.slice(0, 3)}
    </div>
  )
}

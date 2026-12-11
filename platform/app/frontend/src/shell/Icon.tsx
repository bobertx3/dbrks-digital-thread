/** Minimal outline icon set — 20px stroke icons, matching the ORBIT sidebar. */
const PATHS: Record<string, string> = {
  book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H19v14H6.5A2.5 2.5 0 0 0 4 19.5zM4 5.5v14',
  'check-circle': 'M9 12l2 2 4-4M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 11v2',
  layers: 'M12 3l9 5-9 5-9-5 9-5zm9 9l-9 5-9-5m18 4l-9 5-9-5',
  'git-branch': 'M6 4v10m0 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm12-6a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm0 6c0 4-4 4-6 6',
  sparkles: 'M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3zm6 10l.9 2.1L21 16l-2.1.9L18 19l-.9-2.1L15 16l2.1-.9L18 13z',
  list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  shield: 'M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6l8-3z',
  database: 'M12 3c4.4 0 8 1.1 8 2.5S16.4 8 12 8 4 6.9 4 5.5 7.6 3 12 3zM4 5.5v13c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5v-13M4 12c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5',
  architecture: 'M5 3h5v5H5zM14 3h5v5h-5zM9.5 12.5h5v5h-5zM7.5 8v2.5h9V8M12 17.5V21',
  stack: 'M4 6h16M4 12h16M4 18h16',
  moon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z',
  sun: 'M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19',
  compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm3.5 5.5l-2 5-5 2 2-5 5-2z',
  chevron: 'M6 9l6 6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  arrow: 'M5 12h13m0 0l-5-5m5 5l-5 5',
  alert: 'M12 9v4m0 3h.01M10.3 4.3L2.6 17.4A1.9 1.9 0 0 0 4.3 20h15.4a1.9 1.9 0 0 0 1.7-2.6L13.7 4.3a1.9 1.9 0 0 0-3.4 0z',
  wrench: 'M14.5 5.5a4 4 0 1 0 4 4l-9 9a2.8 2.8 0 0 1-4-4l9-9z',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-2.5 8-2.5 8h17S18 15 18 8zM10.3 20a2 2 0 0 0 3.4 0',
  brain: 'M9.5 4a3 3 0 0 0-3 3 2.8 2.8 0 0 0-1 5.4V15a3 3 0 0 0 4 2.8V4.6a3 3 0 0 0-.5 0zm5 0a3 3 0 0 1 3 3 2.8 2.8 0 0 1 1 5.4V15a3 3 0 0 1-4 2.8V4.6a3 3 0 0 1 .5 0z',
  play: 'M7 4.5l12 7.5-12 7.5z',
  check: 'M4.5 12.5l5 5 10-11',
}

export function Icon({
  name,
  size = 20,
  className,
}: {
  name: string
  size?: number
  className?: string
}) {
  const d = PATHS[name] ?? PATHS.list
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  )
}

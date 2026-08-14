/** Navigation model. `starred` pages are on the 5-minute CIO demo path. */
export type PageId =
  | 'how-it-works'
  | 'executive-summary'
  | 'line-readiness'
  | 'root-cause'
  | 'nonconformance'
  | 'genealogy'
  | 'ask'
  | 'agent-activity'
  | 'provenance'

export interface NavItem {
  id: PageId
  label: string
  icon: string
  starred?: boolean
  stub?: boolean
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

export const NAV: NavGroup[] = [
  {
    label: 'Command center',
    items: [
      { id: 'how-it-works', label: 'How It Works', icon: 'book', stub: true },
      { id: 'executive-summary', label: 'Executive Summary', icon: 'check-circle', starred: true },
      { id: 'line-readiness', label: 'Line Readiness', icon: 'activity', starred: true },
    ],
  },
  {
    label: 'Root cause',
    items: [
      { id: 'root-cause', label: 'Root Cause Explorer', icon: 'target', starred: true },
      { id: 'nonconformance', label: 'Nonconformance History', icon: 'layers', stub: true },
      { id: 'genealogy', label: 'Material & Lot Genealogy', icon: 'git-branch', stub: true },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { id: 'ask', label: 'Ask Threadafix', icon: 'sparkles', starred: true },
      { id: 'agent-activity', label: 'Agent Activity', icon: 'list', stub: true },
    ],
  },
  {
    label: 'Settings',
    items: [{ id: 'provenance', label: 'Model & Data Provenance', icon: 'shield', stub: true }],
  },
]

export const PERSONAS = [
  'Plant Quality Lead',
  'Process Engineer',
  'Data Scientist',
] as const
export type Persona = (typeof PERSONAS)[number]

import { useEffect, useState } from 'react'

import { ElevationView } from './pages/ElevationView'
import { ArchitectureModal } from './modals/ArchitectureModal'
import { DataAiStackModal } from './modals/DataAiStackModal'
import { ShapModal } from './modals/ShapModal'

type ModalId = 'architecture' | 'stack' | 'shap' | null

export default function App() {
  const [modal, setModal] = useState<ModalId>(null)

  // Esc closes whichever modal is open.
  useEffect(() => {
    if (!modal) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setModal(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal])

  return (
    <div className="h-full bg-[#0a1017]">
      <ElevationView
        onArchitecture={() => setModal('architecture')}
        onStack={() => setModal('stack')}
        onShap={() => setModal('shap')}
      />

      {modal === 'architecture' && <ArchitectureModal onClose={() => setModal(null)} />}
      {modal === 'stack' && <DataAiStackModal onClose={() => setModal(null)} />}
      {modal === 'shap' && <ShapModal onClose={() => setModal(null)} />}
    </div>
  )
}

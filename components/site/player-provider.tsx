'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import MediaPlayer from './media-player'
import type { ContentItem } from '@/lib/content'

const PlayerContext = createContext<(item: ContentItem) => void>(() => {})

/** Cualquier sección puede abrir el reproductor sin duplicar el estado. */
export function useMediaPlayer() {
  return useContext(PlayerContext)
}

export default function PlayerProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ContentItem | null>(null)

  return (
    <PlayerContext.Provider value={setActive}>
      {children}
      {active && <MediaPlayer item={active} onClose={() => setActive(null)} />}
    </PlayerContext.Provider>
  )
}

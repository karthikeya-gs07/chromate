import { useEffect, useState } from 'react'

// While active, the visible area above the on-screen keyboard (top offset + height), else null.
// Lets a screen pin itself to what's visible so the input and the preview stay in view.
export default function useVisualViewport(active: boolean) {
  const [box, setBox] = useState<{ top: number; height: number } | null>(null)

  useEffect(() => {
    const vv = window.visualViewport
    if (!active || !vv) return
    const read = () => setBox({ top: vv.offsetTop, height: vv.height })
    read()
    vv.addEventListener('resize', read)
    vv.addEventListener('scroll', read)
    return () => {
      vv.removeEventListener('resize', read)
      vv.removeEventListener('scroll', read)
      setBox(null)
    }
  }, [active])

  return active ? box : null
}

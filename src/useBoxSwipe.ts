import { useEffect, useEffectEvent, useRef } from 'react'

const edge = 20
const threshold = 55
const horizontal = (dx: number, dy: number) => Math.abs(dx) > Math.abs(dy) * 1.5

export function useBoxSwipe(onSwipe: (step: number) => void) {
  const grid = useRef<HTMLDivElement>(null)
  const changeBox = useEffectEvent(onSwipe)

  useEffect(() => {
    const el = grid.current!
    let start: Touch | undefined
    let swiping = false

    function cancel() {
      start = undefined
      swiping = false
    }

    function begin(e: TouchEvent) {
      cancel()
      if (e.touches.length !== 1) return
      start = e.touches[0]
      // Some browsers reserve edge swipes as early as touchstart. Only
      // claim the empty gutters beside the grid, never a tappable cell.
      const x = start.clientX
      if (e.target === el && (x < edge || x > window.innerWidth - edge) && e.cancelable) {
        e.preventDefault()
      }
    }

    function move(e: TouchEvent) {
      if (!start || e.touches.length !== 1) return cancel()
      const current = e.touches[0]
      if (current.identifier !== start.identifier) return cancel()
      const dx = current.clientX - start.clientX
      const dy = current.clientY - start.clientY
      if (!swiping) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return
        if (!horizontal(dx, dy)) return cancel()
        swiping = true
      }
      if (e.cancelable) e.preventDefault()
    }

    function end(e: TouchEvent) {
      const last = e.changedTouches[0]
      if (!start || e.touches.length || last.identifier !== start.identifier) return cancel()
      const dx = last.clientX - start.clientX
      const dy = last.clientY - start.clientY
      cancel()
      if (Math.abs(dx) <= threshold || !horizontal(dx, dy)) return
      if (e.cancelable) e.preventDefault()
      changeBox(dx < 0 ? 1 : -1)
    }

    // React delegates passive touch listeners, which cannot cancel native navigation.
    el.addEventListener('touchstart', begin, { passive: false })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', end, { passive: false })
    el.addEventListener('touchcancel', cancel)
    return () => {
      el.removeEventListener('touchstart', begin)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', end)
      el.removeEventListener('touchcancel', cancel)
    }
  }, [])

  return grid
}

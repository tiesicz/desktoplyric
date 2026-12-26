import { saveSettings, ui } from './state.svelte'

export const drag = { active: false }

/** Gespeicherter Versatz in px dieses Bildschirms: mit der Fenstergröße beim Speichern (w/h) skaliert,
 *  damit Positionen vom großen Monitor auf einem kleineren an der gleichen Stelle landen */
const offset = (id: string) => {
  const p = ui.settings.positions[id]
  if (!p) return { x: 0, y: 0 }
  return { x: p.x * innerWidth / (p.w ?? innerWidth), y: p.y * innerHeight / (p.h ?? innerHeight) }
}

/** Element per Maus verschieben; Versatz wird pro id in den Einstellungen gespeichert. */
export function draggable(node: HTMLElement, id: string) {
  // in vw/vh, damit es bei jeder Fenstergröße ohne Neuberechnung passt
  const apply = () => {
    const p = ui.settings.positions[id]
    node.style.translate = !p ? '' : p.w && p.h ? `${(p.x / p.w) * 100}vw ${(p.y / p.h) * 100}vh` : `${p.x}px ${p.y}px`
  }
  apply()

  function down(e: PointerEvent) {
    if (e.button !== 0 || (e.target as Element).closest('button, input, select, a, [data-nodrag]')) return
    const start = offset(id)
    const sx = e.clientX, sy = e.clientY
    let moved = false
    drag.active = true
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy
      if (!moved) {
        if (Math.hypot(dx, dy) < 4) return
        // erst ab echter Bewegung festhalten, sonst landen Klicks (Lyrics-Zeile, Ring) beim Container
        moved = true
        node.setPointerCapture(ev.pointerId)
      }
      node.style.translate = `${start.x + dx}px ${start.y + dy}px`
    }
    const up = (ev: PointerEvent) => {
      node.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      drag.active = false
      if (!moved) return
      // der Klick nach dem Ziehen soll nichts auslösen
      const swallow = (c: Event) => c.stopPropagation()
      window.addEventListener('click', swallow, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0)
      saveSettings({ positions: { ...ui.settings.positions, [id]: { x: start.x + ev.clientX - sx, y: start.y + ev.clientY - sy, w: innerWidth, h: innerHeight } } })
    }
    node.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up) // auch wenn ohne Bewegung außerhalb losgelassen wird
  }

  node.addEventListener('pointerdown', down)
  $effect(apply) // z. B. nach „Positionen zurücksetzen“
  return { destroy: () => node.removeEventListener('pointerdown', down) }
}

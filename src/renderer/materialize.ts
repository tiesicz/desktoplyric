import { cubicOut } from 'svelte/easing'

/** Glasfläche „materialisiert“ sich: Unschärfe, Größe und Deckkraft zusammen, vom Auslöser aus
 *  (transform-origin im CSS des Elements). Rein und raus auf demselben Weg. */
export function materialize(_node: Element, { duration = 280, x = 0, y = 0 } = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  return {
    duration: reduce ? 150 : duration,
    easing: cubicOut,
    css: (t: number) => reduce ? `opacity:${t}` :
      `opacity:${t};transform:translate(${(1 - t) * x}px,${(1 - t) * y}px) scale(${0.94 + 0.06 * t});filter:blur(${(1 - t) * 10}px)`
  }
}

<script lang="ts">
  let { playing }: { playing: boolean } = $props()
</script>

<!-- Reine CSS-Animation; pausiert, wenn nichts läuft -->
<span class="eq" class:paused={!playing} aria-hidden="true"><i></i><i></i><i></i><i></i></span>

<style>
  .eq { display: inline-flex; align-items: flex-end; gap: 2px; width: 16px; height: 14px; }
  i { flex: 1; height: 100%; background: currentColor; border-radius: 1px; transform-origin: bottom; animation: bounce 0.9s ease-in-out infinite; }
  i:nth-child(2) { animation-delay: -0.35s; animation-duration: 0.75s; }
  i:nth-child(3) { animation-delay: -0.6s; animation-duration: 1.05s; }
  i:nth-child(4) { animation-delay: -0.15s; animation-duration: 0.85s; }
  .paused i { animation-play-state: paused; }
  @keyframes bounce {
    0%, 100% { transform: scaleY(0.25); }
    50% { transform: scaleY(1); }
  }
</style>

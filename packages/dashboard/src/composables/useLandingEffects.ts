import { onMounted, onUnmounted, ref } from 'vue';

export function useScrollProgress() {
  const progress = ref(0);
  const scrolled = ref(false);

  function onScroll() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    progress.value = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
    scrolled.value = window.scrollY > 24;
  }

  onMounted(() => {
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  });

  onUnmounted(() => {
    window.removeEventListener('scroll', onScroll);
  });

  return { progress, scrolled };
}

export function handleSpotlightMove(e: MouseEvent) {
  const el = e.currentTarget as HTMLElement | null;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  el.style.setProperty('--my', `${e.clientY - rect.top}px`);
}

export function handleMagneticMove(e: MouseEvent, strength = 0.22) {
  const el = e.currentTarget as HTMLElement | null;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
  const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
  el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
}

export function handleMagneticLeave(e: MouseEvent) {
  const el = e.currentTarget as HTMLElement | null;
  if (!el) return;
  el.style.transform = 'translate3d(0, 0, 0)';
}

export function useTilt3D(maxDeg = 7) {
  const tiltStyle = ref<Record<string, string>>({
    transform: 'perspective(1100px) rotateX(0deg) rotateY(0deg)',
  });
  const glareStyle = ref<Record<string, string>>({ opacity: '0' });

  function onTiltMove(e: MouseEvent) {
    const el = e.currentTarget as HTMLElement | null;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * maxDeg * 2;
    const ry = (px - 0.5) * maxDeg * 2;
    tiltStyle.value = {
      transform: `perspective(1100px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale3d(1.01, 1.01, 1.01)`,
    };
    glareStyle.value = {
      opacity: '1',
      background: `radial-gradient(circle 280px at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(22,163,74,0.12), transparent 70%)`,
    };
  }

  function onTiltLeave() {
    tiltStyle.value = {
      transform: 'perspective(1100px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)',
    };
    glareStyle.value = { opacity: '0' };
  }

  return { tiltStyle, glareStyle, onTiltMove, onTiltLeave };
}

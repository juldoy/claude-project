/** Couleur déterministe à partir d'un texte (pochettes de secours). */
export function hashColors(text: string): [string, string] {
  let h = 0;
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const a = h % 360;
  return [`hsl(${a} 85% 60%)`, `hsl(${(a + 70) % 360} 80% 45%)`];
}

/** Deux couleurs vives dominantes d'une pochette (via canvas). */
export function extractColors(src: string): Promise<[string, string] | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 24;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, size, size);
        const d = ctx.getImageData(0, 0, size, size).data;
        const px: { r: number; g: number; b: number; s: number }[] = [];
        for (let i = 0; i < d.length; i += 4) {
          const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const s = max === 0 ? 0 : (max - min) / max;
          px.push({ r, g, b, s: s * (max / 255) });
        }
        px.sort((a, b) => b.s - a.s);
        const c1 = px[0];
        const c2 = px.find((p) => Math.abs(p.r - c1.r) + Math.abs(p.g - c1.g) + Math.abs(p.b - c1.b) > 120) ?? px[Math.floor(px.length / 3)];
        const css = (p: typeof c1) => `rgb(${p.r} ${p.g} ${p.b})`;
        resolve([css(c1), css(c2)]);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

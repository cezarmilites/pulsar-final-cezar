import { useEffect, useRef } from "react";

/** A quiet, deterministic sky keeps the same constellations on every visit. */
export function CosmicScene({ reducedMotion }: { reducedMotion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let frame = 0;
    let lastDraw = 0;
    let width = 0;
    let height = 0;
    let stars: { x: number; y: number; radius: number; phase: number; color: string; rate: number }[] = [];
    const colors = ["#d7e9ff", "#a8adff", "#b999ff", "#6de5e0", "#ffffff"];
    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      let seed = 7319;
      const random = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      stars = Array.from({ length: Math.min(260, Math.round(width * height / 5200)) }, () => ({
        x: random() * width,
        y: random() * height,
        radius: 0.45 + Math.pow(random(), 3) * 1.65,
        phase: random() * Math.PI * 2,
        color: colors[Math.floor(random() * colors.length)],
        rate: 0.6 + random() * 0.8,
      }));
      draw(0);
    };
    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      for (const star of stars) {
        const glow = reducedMotion ? 0.68 : 0.57 + 0.28 * Math.sin(time / 1000 * star.rate + star.phase);
        ctx.globalAlpha = glow;
        ctx.fillStyle = star.color;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fill();
        if (star.radius > 1.65) {
          ctx.globalAlpha = glow * 0.55;
          ctx.strokeStyle = star.color;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(star.x - 4, star.y); ctx.lineTo(star.x + 4, star.y);
          ctx.moveTo(star.x, star.y - 4); ctx.lineTo(star.x, star.y + 4);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    };
    const tick = (time: number) => {
      if (document.hidden || reducedMotion) return;
      if (time - lastDraw > 40) { draw(time); lastDraw = time; }
      frame = requestAnimationFrame(tick);
    };
    const visibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden && !reducedMotion) frame = requestAnimationFrame(tick);
    };
    resize();
    visibility();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [reducedMotion]);

  return (
    <div className={`cosmic-scene ${reducedMotion ? "cosmic-still" : ""}`} aria-hidden="true">
      <div className="cosmic-nebula cosmic-nebula-violet" />
      <div className="cosmic-nebula cosmic-nebula-teal" />
      <canvas ref={canvasRef} className="cosmic-stars" />
      <i className="cosmic-meteor cosmic-meteor-one" />
      <i className="cosmic-meteor cosmic-meteor-two" />
    </div>
  );
}

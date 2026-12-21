(() => {
  const year = document.querySelector("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reducedMotion.matches) return;

  const intro = document.querySelector(".intro");
  const slices = intro?.querySelectorAll(".pizza-slice");
  const main = document.querySelector("main");
  if (!intro || !slices?.length || !main) return;
  slices[0].addEventListener("error", () => {
    document.documentElement.classList.remove("has-scroll-intro");
  }, { once: true });
  document.documentElement.classList.add("has-scroll-intro");

  let scheduled = false;
  const smoothstep = (value) => {
    const t = Math.min(1, Math.max(0, value));
    return t * t * (3 - 2 * t);
  };
  const update = () => {
    const distance = Math.max(1, intro.offsetHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, -intro.getBoundingClientRect().top / distance));
    const cut = smoothstep((progress - 0.12) / 0.66);
    const gap = 30 * cut;
    slices.forEach((slice, index) => {
      const angle = ((index * 45 + 22.5) * Math.PI) / 180;
      slice.style.setProperty("--slice-x", `${(Math.sin(angle) * gap).toFixed(1)}px`);
      slice.style.setProperty("--slice-y", `${(-Math.cos(angle) * gap).toFixed(1)}px`);
    });
    intro.style.setProperty("--pizza-opacity", (1 - smoothstep((progress - 0.78) / 0.22)).toFixed(3));
    const reveal = smoothstep((progress - 0.48) / 0.52);
    intro.style.setProperty("--intro-cover", (1 - reveal).toFixed(3));
    intro.style.setProperty("--hint-opacity", (1 - Math.min(1, progress * 7)).toFixed(3));
    scheduled = false;
  };
  const onScroll = () => {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(update);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  update();
})();

(() => {
  const year = document.querySelector("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reducedMotion.matches) return;

  const intro = document.querySelector(".intro");
  const logo = intro?.querySelector(".intro__logo");
  const cheese = intro?.querySelector(".intro__cheese");
  const main = document.querySelector("main");
  if (!intro || !logo || !cheese || !main) return;
  logo.addEventListener("error", () => {
    document.documentElement.classList.remove("has-scroll-intro");
  }, { once: true });
  cheese.addEventListener("error", () => { cheese.style.display = "none"; }, { once: true });
  document.documentElement.classList.add("has-scroll-intro");

  let scheduled = false;
  const smoothstep = (value) => {
    const t = Math.min(1, Math.max(0, value));
    return t * t * (3 - 2 * t);
  };
  const update = () => {
    const distance = Math.max(1, intro.offsetHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, -intro.getBoundingClientRect().top / distance));
    const reveal = smoothstep((progress - 0.48) / 0.52);
    const melt = smoothstep(progress / 0.82);
    intro.style.setProperty("--cheese-y", `${(window.innerHeight * 0.46 * melt).toFixed(1)}px`);
    intro.style.setProperty("--cheese-stretch", (1 + melt * 0.42).toFixed(3));
    intro.style.setProperty("--cheese-opacity", (1 - smoothstep((progress - 0.72) / 0.28)).toFixed(3));
    intro.style.setProperty("--intro-cover", (1 - reveal).toFixed(3));
    intro.style.setProperty("--logo-opacity", (1 - smoothstep((progress - 0.58) / 0.34)).toFixed(3));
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

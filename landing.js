(() => {
  const year = document.querySelector("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reducedMotion.matches) return;

  const intro = document.querySelector(".intro");
  const logo = intro?.querySelector(".intro__logo");
  const brandLogo = document.querySelector(".brand__stamp");
  const main = document.querySelector("main");
  if (!intro || !logo || !brandLogo || !main) return;
  logo.addEventListener("error", () => {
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
    const grow = smoothstep(progress / 0.4);
    const move = smoothstep((progress - 0.56) / 0.42);
    const expandedScale = Math.min(window.innerWidth, window.innerHeight) * 0.82 / logo.offsetWidth;
    const restingScale = brandLogo.offsetWidth / logo.offsetWidth;
    const logoScale = progress < 0.4
      ? 1 + (expandedScale - 1) * grow
      : expandedScale + (restingScale - expandedScale) * move;
    const target = brandLogo.getBoundingClientRect();
    const pin = intro.querySelector(".intro__pin").getBoundingClientRect();
    const targetX = target.left + target.width / 2;
    const targetY = target.top + target.height / 2;
    intro.style.setProperty("--logo-scale", logoScale.toFixed(3));
    intro.style.setProperty("--logo-x", ((targetX - pin.left - pin.width / 2) * move).toFixed(1) + "px");
    intro.style.setProperty("--logo-y", ((targetY - pin.top - pin.height / 2) * move).toFixed(1) + "px");
    intro.style.setProperty("--intro-cover", (1 - smoothstep((progress - 0.34) / 0.46)).toFixed(3));
    intro.style.setProperty("--logo-opacity", (1 - Math.min(1, Math.max(0, (progress - 0.94) / 0.06))).toFixed(3));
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

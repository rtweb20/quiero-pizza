(() => {
  const year = document.querySelector("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reducedMotion.matches) return;

  const intro = document.querySelector(".intro");
  const logoPieces = intro?.querySelectorAll(".intro__logo-piece");
  const main = document.querySelector("main");
  const welcome = main?.querySelector(".welcome");
  const threads = main?.querySelector(".cheese-threads");
  if (!intro || logoPieces?.length !== 2 || !main || !welcome || !threads) return;
  logoPieces[0].addEventListener("error", () => {
    document.documentElement.classList.remove("has-scroll-intro");
  }, { once: true });
  threads.querySelector("img")?.addEventListener("error", () => { threads.style.display = "none"; }, { once: true });
  document.documentElement.classList.add("has-scroll-intro");

  let scheduled = false;
  const smoothstep = (value) => {
    const t = Math.min(1, Math.max(0, value));
    return t * t * (3 - 2 * t);
  };
  const update = () => {
    const distance = Math.max(1, intro.offsetHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, -intro.getBoundingClientRect().top / distance));
    const reveal = smoothstep((progress - 0.18) / 0.36);
    const logoSplit = smoothstep((progress - 0.18) / 0.3) * logoPieces[0].offsetHeight * 0.9;
    intro.style.setProperty("--logo-split", `${logoSplit.toFixed(1)}px`);
    intro.style.setProperty("--intro-cover", (1 - reveal).toFixed(3));
    intro.style.setProperty("--logo-opacity", (1 - smoothstep((progress - 0.48) / 0.2)).toFixed(3));
    intro.style.setProperty("--hint-opacity", (1 - Math.min(1, progress * 7)).toFixed(3));

    const mainTop = main.getBoundingClientRect().top;
    const welcomeRect = welcome.getBoundingClientRect();
    const welcomeTop = welcomeRect.top - mainTop;
    const threadsHeight = Math.max(1, main.scrollHeight - welcomeTop);
    threads.style.top = `${welcomeTop.toFixed(1)}px`;
    threads.style.height = `${threadsHeight.toFixed(1)}px`;
    const fallStart = welcomeRect.top + window.scrollY - window.innerHeight * 0.78;
    const fallEnd = Math.max(fallStart + 1, document.documentElement.scrollHeight - window.innerHeight);
    const fall = Math.min(1, Math.max(0, (window.scrollY - fallStart) / (fallEnd - fallStart)));
    threads.style.setProperty("--threads-scale", (0.02 + smoothstep(fall) * 0.98).toFixed(3));
    threads.style.setProperty("--threads-opacity", (smoothstep(fall / 0.14) * 0.5).toFixed(3));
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

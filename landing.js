(() => {
  const year = document.querySelector("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const intro = document.querySelector(".pizza-intro");
  const skipIntro = intro?.querySelector(".pizza-intro__skip");
  if (intro && skipIntro && !reducedMotion) {
    const pageContent = [...document.body.children].filter((element) => element !== intro);
    pageContent.forEach((element) => { element.inert = true; });
    document.documentElement.classList.add("has-pizza-intro");
    window.scrollTo(0, 0);
    skipIntro.focus({ preventScroll: true });

    let leaving = false;
    let exitTimer;
    const finishIntro = () => {
      if (leaving) return;
      leaving = true;
      window.clearTimeout(exitTimer);
      intro.classList.add("is-leaving");
      window.setTimeout(() => {
        intro.remove();
        document.documentElement.classList.remove("has-pizza-intro");
        pageContent.forEach((element) => { element.inert = false; });
      }, 760);
    };

    skipIntro.addEventListener("click", finishIntro);
    exitTimer = window.setTimeout(finishIntro, 3450);
  }

  const items = document.querySelectorAll(".reveal");
  if (!items.length) return;
  if (reducedMotion || !("IntersectionObserver" in window)) {
    items.forEach((item) => item.classList.add("is-visible"));
    return;
  }

  document.documentElement.classList.add("js-motion");
  const observer = new IntersectionObserver((entries, currentObserver) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      currentObserver.unobserve(entry.target);
    });
  }, { threshold: 0.14, rootMargin: "0px 0px -35px 0px" });

  items.forEach((item) => observer.observe(item));
})();

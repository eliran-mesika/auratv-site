(() => {
  const $ = (selector) => document.querySelector(selector);
  const rtl = document.documentElement.dir === "rtl";
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  const screen = $(".screen");
  const image = $(".screen img");
  const backdrop = $(".backdrop");
  const categories = [...document.querySelectorAll(".switch a")];
  // Positions in the original four-by-three demo artwork sheet.
  const names = [
    "Sandstone",
    "Blue Current",
    "After Midnight",
    "Polar Light",
    "Orbit One",
    "Rain in May",
    "Wild Lines",
    "Quiet Passage",
    "In Motion",
    "The Keeper",
    "Island Run",
    "Winter Sky",
  ];
  const featured = [1, 3, 5, 1];
  const colors = ["#43ceeb", "#b4c8fc", "#9c375c", "#43ceeb"];
  const position = (i) => ((i % 4) * 100) / 3 + "% " + Math.floor(i / 4) * 50 + "%";
  let active = 0;

  // Always keep both official destinations available, including on desktop.
  const android = navigator.userAgentData?.platform === "Android" || /android/i.test(navigator.userAgent);
  $(".actions").classList.toggle("android", android);

  function show(index) {
    active = (index + categories.length) % categories.length;
    const link = categories[active];
    for (const item of categories) item.setAttribute("aria-current", String(item === link));
    screen.href = link.href;
    image.alt = link.dataset.alt;
    image.src = link.href.replace(".jpg", "-960.webp");
    backdrop.style.backgroundPosition = position(featured[active]);
    $(".opening").style.setProperty("--lit", colors[active]);
    if (!document.documentElement.hasAttribute("data-motion") && motion.matches && backdrop.animate)
      backdrop.animate([{ opacity: 0.1 }, {}], { duration: 420, easing: "ease-out" });
  }

  categories[0].setAttribute("aria-current", "true");
  categories.forEach((a, i) => {
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (i !== active) show(i);
    });
  });
  $(".stage").addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    show(active + (e.key === "ArrowRight" ? 1 : -1) * (rtl ? -1 : 1));
    categories[active].focus({ preventScroll: true });
  });

  let touch;
  let swiped = false;
  screen.addEventListener("pointerdown", (e) => {
    swiped = false;
    touch = e.isPrimary && e.pointerType === "touch" ? e : null;
  });
  screen.addEventListener("pointercancel", () => {
    touch = null;
  });
  screen.addEventListener("pointerup", (e) => {
    if (!touch || touch.pointerId !== e.pointerId) return;
    const dx = e.clientX - touch.clientX;
    const dy = e.clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > Math.max(35, Math.abs(dy) * 1.5)) {
      swiped = true;
      show(active + (dx < 0 ? 1 : -1) * (rtl ? -1 : 1));
    }
  });

  const zoom = $("#zoom");
  const full = new Image();
  screen.addEventListener("click", (e) => {
    if (swiped && e.detail) {
      e.preventDefault();
      swiped = false;
      return;
    }
    if (!zoom.showModal || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    full.alt = image.alt;
    full.src = screen.href;
    zoom.append(full);
    zoom.showModal();
  });
  zoom.addEventListener("click", () => zoom.close());
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          $(".showcase").classList.add("arriving");
          observer.disconnect();
        }
      },
      { threshold: 0.18 },
    );
    observer.observe($(".showcase"));
  }

  const remote = $("#remote");
  if (!remote.showModal) return;
  const grid = $(".posters");
  const large = $(".large");
  const ok = $(".ok");
  let selected = 0;

  function highlight(i) {
    selected = i;
    for (const [n, tile] of tiles.entries()) {
      tile.setAttribute("aria-current", String(n === i));
      tile.tabIndex = n === i ? 0 : -1;
    }
    $(".selection").textContent = names[i];
    large.style.backgroundPosition = position(i);
  }
  function enlarge(open) {
    grid.hidden = open;
    large.hidden = !open;
    ok.setAttribute("aria-pressed", String(open));
    if (open && grid.contains(document.activeElement)) ok.focus();
  }
  const tiles = names.map((name, i) => {
    const button = document.createElement("button");
    button.className = "poster";
    button.setAttribute("aria-label", name);
    button.style.backgroundPosition = position(i);
    button.onclick = () => {
      highlight(i);
      enlarge(true);
    };
    grid.append(button);
    return button;
  });
  // Logical column zero is on the right in Hebrew. Keep the physical arrow directions.
  function move(key) {
    const column = selected % 4;
    const vertical = key === "up" || key === "down";
    const step = (key === "right" ? 1 : -1) * (rtl ? -1 : 1);
    const next = vertical
      ? (selected + (key === "down" ? 4 : -4) + tiles.length) % tiles.length
      : selected - column + ((column + step + 4) % 4);
    highlight(next);
    if (grid.contains(document.activeElement)) tiles[next].focus({ preventScroll: true });
  }
  for (const key of ["left", "right", "up", "down"]) {
    $(".pad ." + key).onclick = () => move(key);
  }
  ok.onclick = () => enlarge(large.hidden);
  remote.addEventListener("keydown", (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      move(e.key.slice(5).toLowerCase());
      if (!grid.contains(e.target)) ok.focus({ preventScroll: true });
    }
  });
  remote.addEventListener("cancel", (e) => {
    if (!large.hidden) {
      e.preventDefault();
      enlarge(false);
    }
  });
  $("#remote .close").onclick = () => remote.close();
  remote.addEventListener("click", (e) => {
    if (e.target !== remote) return;
    const rect = remote.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
      remote.close();
  });
  $("#try-remote").hidden = false;
  $("#try-remote").onclick = () => {
    highlight(featured[active]);
    enlarge(false);
    remote.showModal();
  };
})();

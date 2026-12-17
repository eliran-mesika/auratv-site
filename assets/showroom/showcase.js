(() => {
  const root = document.querySelector(".showcase");
  const controls = root.querySelector(".selector");
  const dots = controls.querySelectorAll(".positions i");
  const status = controls.querySelector('[role="status"]');
  const slides = [root.querySelector(".feature")];
  const pending = [...root.querySelectorAll("template")];
  const count = 1 + pending.length;
  const direction = document.documentElement.dir === "rtl" ? -1 : 1;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const wrap = (n) => ((n % count) + count) % count;
  let selected = 0,
    position = 0,
    animation = 0,
    drag = null;

  // Keep the first paint static. The other spreads live in inert templates
  // until a visitor reaches for the carousel.
  function prepare() {
    if (slides.length === count) return;
    for (const template of pending) {
      const slide = template.content.firstElementChild;
      if (slide.dataset.clip) {
        const conversion = slides[0].querySelector(".conversion").cloneNode(true);
        conversion.querySelector("[data-demo]").href = slide.dataset.clip;
        slide.querySelector(".spread").append(conversion);
      }
      slide.inert = true;
      slide.setAttribute("aria-hidden", "true");
      slides.push(slide);
      template.replaceWith(slide);
    }
    draw();
  }

  // Position in slide widths. Wrap off-screen slides without duplicating links or IDs.
  function draw() {
    slides.forEach((slide, i) => {
      const distance = wrap(i - position + count / 2) - count / 2;
      slide.style.transform = "translate3d(" + distance * direction * 100 + "%,0,0)";
    });
  }

  function select(next, velocity = 0) {
    prepare();
    cancelAnimationFrame(animation);
    if (selected !== next) {
      if (slides[wrap(selected)].contains(document.activeElement)) {
        controls.querySelector('[data-step="1"]').focus({ preventScroll: true });
      }
      selected = next;
      const current = wrap(selected);
      slides.forEach((slide, i) => {
        slide.inert = i !== current;
        if (slide.inert) slide.setAttribute("aria-hidden", "true");
        else slide.removeAttribute("aria-hidden");
        dots[i].classList.toggle("selected", i === current);
      });
      const active = slides[current];
      status.textContent = active.dataset.name + " · " + (current + 1) + " / " + count;
      root.dispatchEvent(new CustomEvent("showcasechange", { detail: active }));
    }

    // Critically damped spring with the release speed in slides per second.
    // A new drag can take over the current rendered position on any frame.
    const start = performance.now();
    const offset = position - selected;
    const speed = velocity + 22 * offset;
    function tick(time) {
      const t = Math.max(0, (time - start) / 1000);
      position = selected + (offset + speed * t) * Math.exp(-22 * t);
      if (document.documentElement.hasAttribute("data-motion") || reduced.matches || t > 0.48 || (t > 0.1 && Math.abs(selected - position) < 0.0005)) {
        position = selected;
        animation = 0;
      } else animation = requestAnimationFrame(tick);
      draw();
    }
    tick(start);
  }
  controls.addEventListener("click", (event) => {
    const button = event.target.closest("[data-step]");
    if (button) select(selected + Number(button.dataset.step));
  });
  controls.addEventListener("focusin", prepare, { once: true });
  controls.addEventListener("pointerenter", prepare, { once: true });
  root.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    select(selected + (event.key === "ArrowRight" ? direction : -direction));
  });

  root.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest("button, a") || drag) return;
    prepare();
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      last: event.clientX,
      time: event.timeStamp,
      speed: 0,
      tracking: false,
    };
    root.setPointerCapture(event.pointerId);
  });
  root.addEventListener("pointermove", (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    if (!drag.tracking) {
      const dy = event.clientY - drag.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 5) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        drag = null;
        root.releasePointerCapture(event.pointerId);
        return;
      }
      cancelAnimationFrame(animation);
      drag.tracking = true;
      drag.origin = position;
      drag.width = root.clientWidth;
      root.classList.add("dragging");
    }
    const dt = event.timeStamp - drag.time;
    if (dt > 0) {
      drag.speed = (event.clientX - drag.last) / dt;
      drag.last = event.clientX;
      drag.time = event.timeStamp;
    }
    position = drag.origin - (direction * dx) / drag.width;
    draw();
  });
  function finish(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const gesture = drag;
    drag = null;
    if (!gesture.tracking) return;
    root.classList.remove("dragging");
    if (event.type !== "pointerup") return select(selected);
    const speed = event.timeStamp - gesture.time > 85 ? 0 : gesture.speed;
    const dx = event.clientX - gesture.x;
    const flick = Math.abs(dx) > 12 && Math.abs(speed) > 0.45 && Math.sign(speed) === Math.sign(dx);
    const move = flick || Math.abs(dx) > Math.min(152, gesture.width * 0.2);
    const next = Math.round(gesture.origin) - (move ? Math.sign(dx) * direction : 0);
    const velocity = Math.max(-6, Math.min(6, (-direction * speed * 1000) / gesture.width));
    select(next, velocity);
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    root.addEventListener(type, finish);
  root.classList.add("ready");
  controls.hidden = false;
})();

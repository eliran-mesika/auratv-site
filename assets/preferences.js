(() => {
  const root = document.documentElement;
  const trigger = document.querySelector("#access-open");
  const panel = document.createElement("dialog");
  if (!trigger || !panel.show) return;

  const [title, close, size, contrast, links, motion, reset, statement, done, hint] = {
    en: ["Accessibility", "Close", "Text size", "High contrast", "Underline links", "Reduce motion",
      "Reset settings", "Accessibility statement", "Settings reset",
      "Changes apply immediately. Press Escape to close."],
    he: ["נגישות", "סגירה", "גודל טקסט", "ניגודיות גבוהה", "קו תחתון לקישורים", "הפחתת תנועה",
      "איפוס הגדרות", "הצהרת נגישות", "ההגדרות אופסו",
      "השינויים חלים מיד. לסגירה לחצו על מקש Escape."],
    "pt-br": ["Acessibilidade", "Fechar", "Tamanho do texto", "Alto contraste", "Sublinhar links", "Reduzir movimento",
      "Redefinir", "Declaração de acessibilidade", "Ajustes redefinidos", "Os ajustes são imediatos. Pressione Esc para fechar."],
    id: ["Aksesibilitas", "Tutup", "Ukuran teks", "Kontras tinggi", "Garis bawahi tautan", "Kurangi gerakan",
      "Atur ulang", "Pernyataan aksesibilitas", "Setelan diatur ulang", "Perubahan langsung berlaku. Tekan Esc untuk menutup."],
    ko: ["접근성", "닫기", "글자 크기", "고대비", "링크 밑줄", "동작 줄이기",
      "설정 초기화", "접근성 안내", "설정이 초기화되었습니다",
      "변경 사항은 즉시 적용됩니다. 닫으려면 Esc 키를 누르세요."],
  }[root.lang];
  const path = { en: "/", he: "/he/", ko: "/ko/", "pt-br": "/pt-br/", id: "/id/" }[root.lang];
  panel.id = "access-panel";
  trigger.setAttribute("aria-controls", panel.id);
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "access-title");
  // Supply a short description so readers do not assemble one from every control.
  panel.setAttribute("aria-describedby", "access-hint");
  panel.innerHTML = `
    <span id="access-hint" hidden>${hint}</span>
    <form method="dialog">
      <div><h2 id="access-title">${title}</h2><button autofocus>${close}</button></div>
      <label>${size}
        <select name="scale" dir="ltr">
          <option value="1">100%</option><option value="1.25">125%</option>
          <option value="1.5">150%</option><option value="1.75">175%</option>
          <option value="2">200%</option>
        </select>
      </label>
      <label><input type="checkbox" name="contrast">${contrast}</label>
      <label><input type="checkbox" name="links">${links}</label>
      <label><input type="checkbox" name="motion">${motion}</label>
      <div><button type="button">${reset}</button><a href="${path}accessibility/">${statement}</a></div>
      <span role="status"></span>
    </form>`;
  document.body.append(panel);
  const form = panel.querySelector("form");
  const scale = form.elements.scale;
  const toggles = [...form.querySelectorAll("input")];
  const status = form.querySelector('[role="status"]');
  const key = "mesikalabs.accessibility.v1";
  function apply() {
    const settings = { scale: scale.value };
    root.style.setProperty("--text-scale", scale.value);
    root.toggleAttribute("data-enlarged", scale.value !== "1");
    for (const input of toggles) {
      settings[input.name] = input.checked;
      root.toggleAttribute("data-" + input.name, input.checked);
    }
    return settings;
  }

  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if ([...scale.options].some(option => option.value === saved?.scale)) {
      scale.value = saved.scale;
      for (const input of toggles) input.checked = saved[input.name] === true;
    }
  } catch { /* Storage is optional. */ }
  apply();
  form.addEventListener("change", (event) => {
    status.textContent = "";
    const settings = apply();
    try { localStorage.setItem(key, JSON.stringify(settings)); } catch { /* Page only. */ }
    event.target.scrollIntoView({ block: "nearest" });
  });
  form.querySelector('[type="button"]').onclick = () => {
    form.reset();
    apply();
    try { localStorage.removeItem(key); } catch { /* Page only. */ }
    status.textContent = done;
  };
  // Native modal inertness rebuilds the NVDA browse buffer at the skip link
  // on dismissal. Keep that buffer stable and isolate input while open.
  const first = form.querySelector("button[autofocus]");
  const last = form.querySelector("a");
  document.addEventListener("keydown", event => {
    if (!panel.open || event.defaultPrevented || event.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      panel.close();
    } else if (event.key === "Tab" && event.target === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  });
  document.addEventListener("focusin", event => {
    if (panel.open && !panel.contains(event.target)) first.focus();
  }, true);
  document.addEventListener("pointerdown", event => {
    if (panel.open && !panel.contains(event.target)) event.preventDefault();
  }, true);
  document.addEventListener("click", event => {
    if (panel.open && !panel.contains(event.target)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  trigger.onclick = () => {
    status.textContent = "";
    panel.show();
    panel.scrollTop = 0;
  };
  panel.addEventListener("close", () => {
    if (!panel.open && document.activeElement !== trigger) trigger.focus();
  });
  trigger.hidden = false;
})();

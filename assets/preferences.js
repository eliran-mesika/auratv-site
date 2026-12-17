(() => {
  const root = document.documentElement;
  const trigger = document.querySelector("#access-open");
  const panel = document.createElement("dialog");
  if (!trigger || !panel.showModal) return;

  const [title, close, size, contrast, links, motion, reset, statement, done] = {
    en: ["Accessibility", "Close", "Text size", "High contrast", "Underline links", "Reduce motion",
      "Reset settings", "Accessibility statement", "Settings reset"],
    he: ["נגישות", "סגירה", "גודל טקסט", "ניגודיות גבוהה", "קו תחתון לקישורים", "הפחתת תנועה",
      "איפוס הגדרות", "הצהרת נגישות", "ההגדרות אופסו"],
    ko: ["접근성", "닫기", "글자 크기", "고대비", "링크 밑줄", "동작 줄이기",
      "설정 초기화", "접근성 안내", "설정이 초기화되었습니다"],
  }[root.lang];
  const path = { en: "/", he: "/he/", ko: "/ko/" }[root.lang];
  panel.id = "access-panel";
  panel.setAttribute("aria-labelledby", "access-title");
  panel.innerHTML = `
    <form method="dialog">
      <div><strong id="access-title">${title}</strong><button autofocus>${close}</button></div>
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
  trigger.onclick = () => {
    status.textContent = "";
    panel.showModal();
    panel.scrollTop = 0;
  };
  panel.addEventListener("close", () => trigger.focus());
  trigger.hidden = false;
})();

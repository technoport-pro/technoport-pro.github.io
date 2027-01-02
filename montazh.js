(function () {
  "use strict";

  const WEB3FORMS_ACCESS_KEY = "d2ebd125-a171-4706-b6a6-410318684659";
  const TG_ADMIN_URL = "https://t.me/ZOV00752";
  const METRIKA_ID = 115817422;

  const DIR_TO_CARD = {
    ventilation: "montazh-vent",
    conditioning: "montazh-ac",
    heating: "montazh-heat",
  };

  const HASH_TO_DIR = {
    "#montazh-vent": "ventilation",
    "#montazh-ac": "conditioning",
    "#montazh-heat": "heating",
  };

  const DIR_DEFAULT_POWER = {
    ventilation: "vent_450",
    conditioning: "ac_09",
    heating: "heat_rad",
  };

  // Тарифы прямого монтажа и 1 п.м. трассы коммуникаций (материалы + работа)
  const POWER_TARIFFS = {
    ac_09:        { label: "Кондиционер 07/09", base: 15000, includedM: 3, perM: 2200, unit: "блок" },
    ac_12:        { label: "Кондиционер 12",    base: 17000, includedM: 3, perM: 2500, unit: "блок" },
    ac_18:        { label: "Кондиционер 18",    base: 20000, includedM: 3, perM: 2900, unit: "блок" },
    ac_24:        { label: "Кондиционер 24",    base: 24000, includedM: 3, perM: 3400, unit: "блок" },
    ac_36:        { label: "Кондиционер 36+",   base: 32000, includedM: 3, perM: 4200, unit: "комплект" },
    vent_exhaust: { label: "Вытяжной вентилятор", base: 9500, includedM: 0, perM: 2800, unit: "шт." },
    vent_450:     { label: "ПВУ / приточка до 450 м³/ч", base: 28000, includedM: 0, perM: 3200, unit: "установка" },
    vent_800:     { label: "ПВУ / приточка 500–800 м³/ч", base: 38000, includedM: 0, perM: 3900, unit: "установка" },
    vent_1500:    { label: "ПВУ / приточка 900–1500 м³/ч", base: 52000, includedM: 0, perM: 4800, unit: "установка" },
    vent_2500:    { label: "ПВУ / приточка 1500+ м³/ч", base: 72000, includedM: 0, perM: 5900, unit: "установка" },
    heat_rad:     { label: "Отопление / радиаторная точка", base: 6500, includedM: 0, perM: 1900, unit: "точка" },
  };

  function reachGoal(name, params) {
    if (typeof window.ym === "function") {
      try {
        window.ym(METRIKA_ID, "reachGoal", name, params || {});
      } catch (_err) {}
    }
  }

  function formatRub(val) {
    return Math.round(Number(val) || 0).toLocaleString("ru-RU") + " ₽";
  }

  function checkedValues(name) {
    const out = [];
    document.querySelectorAll('input[name="' + name + '"]:checked').forEach(function (el) {
      out.push(el.value);
    });
    return out;
  }

  function syncCardHighlights() {
    Object.keys(DIR_TO_CARD).forEach(function (dir) {
      const card = document.getElementById(DIR_TO_CARD[dir]);
      const cb = document.querySelector('input[name="mnt_dir"][data-dir="' + dir + '"]');
      if (card) card.classList.toggle("is-active", Boolean(cb && cb.checked));
    });
  }

  function calcInstallEstimate() {
    const instCb = document.getElementById("mnt-scope-install");
    const box = document.getElementById("mnt-calc-box");
    const totalEl = document.getElementById("mnt-calc-total");
    const detailEl = document.getElementById("mnt-calc-detail");
    const powerEl = document.getElementById("mnt-power");
    const trackEl = document.getElementById("mnt-track-len");
    const unitsEl = document.getElementById("mnt-units");

    const enabled = Boolean(instCb && instCb.checked);
    if (box) box.classList.toggle("is-hidden", !enabled);
    if (!enabled) return null;

    const pKey = (powerEl && powerEl.value) || "vent_450";
    const t = POWER_TARIFFS[pKey] || POWER_TARIFFS.vent_450;
    const trackLen = Math.max(1, Math.min(150, Math.round(parseFloat((trackEl && trackEl.value) || "5") || 5)));
    const units = Math.max(1, Math.min(50, Math.round(parseFloat((unitsEl && unitsEl.value) || "1") || 1)));

    const billableM = Math.max(0, trackLen - t.includedM);
    const trackCostOne = billableM * t.perM;
    const perUnit = t.base + trackCostOne;
    const grandTotal = perUnit * units;

    const detailText = t.includedM > 0
      ? "На 1 ед.: база " + formatRub(t.base) + " (до " + t.includedM + " м включено)" +
        (billableM > 0 ? " + " + billableM + " м × " + formatRub(t.perM) : "") +
        (units > 1 ? " · × " + units + " ед." : "")
      : "На 1 ед.: база " + formatRub(t.base) + " + " + billableM + " м × " + formatRub(t.perM) +
        (units > 1 ? " · × " + units + " ед." : "");

    if (totalEl) totalEl.textContent = "≈ " + formatRub(grandTotal);
    if (detailEl) detailEl.textContent = detailText;

    return {
      label: t.label,
      trackLen: trackLen,
      units: units,
      perM: t.perM,
      grandTotal: grandTotal,
      line:
        "Расчёт прямого монтажа: " + t.label + ", трасса " + trackLen + " м/ед., кол-во " + units +
        " → ориентир ≈ " + formatRub(grandTotal) + " (" + detailText + ")",
    };
  }

  function setDirection(dir, exclusive) {
    const cbs = document.querySelectorAll('input[name="mnt_dir"]');
    cbs.forEach(function (cb) {
      if (cb.getAttribute("data-dir") === dir) cb.checked = true;
      else if (exclusive) cb.checked = false;
    });
    const powerEl = document.getElementById("mnt-power");
    if (powerEl && DIR_DEFAULT_POWER[dir]) {
      powerEl.value = DIR_DEFAULT_POWER[dir];
    }
    syncCardHighlights();
    updatePreview();
  }

  function collectData() {
    const dirs = checkedValues("mnt_dir");
    const scopes = checkedValues("mnt_scope");
    const objType = ((document.getElementById("mnt-object") || {}).value || "").trim();
    const location = ((document.getElementById("mnt-location") || {}).value || "").trim();
    const area = ((document.getElementById("mnt-area") || {}).value || "").trim();
    const stage = ((document.getElementById("mnt-stage") || {}).value || "").trim();
    const project = ((document.getElementById("mnt-project") || {}).value || "").trim();
    const timing = ((document.getElementById("mnt-timing") || {}).value || "").trim();
    const name = ((document.getElementById("mnt-name") || {}).value || "").trim() || "Клиент";
    const contact = ((document.getElementById("mnt-contact") || {}).value || "").trim();
    const comment = ((document.getElementById("mnt-comment") || {}).value || "").trim();

    const calc = calcInstallEstimate();
    const dirText = dirs.length ? dirs.join(", ") : "Не указано (уточнить)";
    const scopeText = scopes.length ? scopes.join(", ") : "Покупка и монтаж";
    const summary = [
      "Заявка на поставку и монтаж (TechnoPort)",
      "Направление: " + dirText,
      "Состав работ: " + scopeText,
      calc ? calc.line : "Монтаж: не требуется (только покупка / проект)",
      objType ? "Объект: " + objType : "",
      location ? "Где находится: " + location : "",
      area ? "Площадь: " + area + " м²" : "",
      stage ? "Стадия готовности: " + stage : "",
      project ? "Проект / планировка: " + project : "",
      timing ? "Желаемые сроки: " + timing : "",
      "Имя / компания: " + name,
      contact ? "Контакт: " + contact : "",
      comment ? "Комментарий: " + comment : "",
    ]
      .filter(Boolean)
      .join("\n");

    return { dirs: dirs, dirText: dirText, scopeText: scopeText, objType: objType, location: location, area: area, name: name, contact: contact, comment: comment, summary: summary };
  }

  function updatePreview() {
    const preview = document.getElementById("mnt-preview");
    const d = collectData();
    if (preview) preview.textContent = d.summary;
  }

  function autofillAuth() {
    if (!window.TechnoPortAuth || typeof window.TechnoPortAuth.getProfile !== "function") return;
    const prof = window.TechnoPortAuth.getProfile();
    if (!prof) return;
    const nameEl = document.getElementById("mnt-name");
    const contactEl = document.getElementById("mnt-contact");
    if (nameEl && !nameEl.value.trim()) nameEl.value = prof.name;
    if (contactEl && !contactEl.value.trim()) contactEl.value = prof.contact;
  }

  function applyUrlDirection() {
    let dir = "";
    try {
      const params = new URLSearchParams(window.location.search || "");
      dir = (params.get("dir") || "").trim().toLowerCase();
    } catch (_err) {}
    if (!dir && window.location.hash && HASH_TO_DIR[window.location.hash]) {
      dir = HASH_TO_DIR[window.location.hash];
    }
    if (dir && DIR_TO_CARD[dir]) {
      setDirection(dir, true);
    } else {
      syncCardHighlights();
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    autofillAuth();
    applyUrlDirection();
    updatePreview();

    const form = document.getElementById("montazh-form");
    const statusBox = document.getElementById("mnt-status");
    const statusText = document.getElementById("mnt-status-text");
    const sendTgBtn = document.getElementById("mnt-send-tg");

    document.querySelectorAll(".mnt-pick-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const dir = btn.getAttribute("data-dir") || "";
        if (dir) setDirection(dir, false);
        const target = document.getElementById("order");
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    if (form) {
      form.addEventListener("input", function () {
        syncCardHighlights();
        updatePreview();
      });
      form.addEventListener("change", function () {
        syncCardHighlights();
        updatePreview();
      });
    }

    if (form && statusBox && statusText) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        const d = collectData();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(d.summary).catch(function () {});
        }
        reachGoal("send_order", { channel: "email", page: "montazh", topic: d.dirText });

        statusText.textContent = "Отправляем анкету команде TechnoPort...";
        statusBox.classList.add("visible");

        const isEmail =
          d.contact.indexOf("@") !== -1 &&
          d.contact.indexOf(".") !== -1 &&
          d.contact.indexOf(" ") === -1;

        const payload = {
          access_key: WEB3FORMS_ACCESS_KEY,
          subject: "Заявка на поставку и монтаж TechnoPort: " + d.dirText,
          from_name: "TechnoPort Montazh",
          name: d.name,
          email: isEmail ? d.contact : "noreply@technoport-pro.ru",
          contact: d.contact,
          topic: d.dirText + " — " + d.scopeText,
          message: d.summary,
          page: window.location.href,
        };
        if (isEmail) payload.replyto = d.contact;

        fetch("https://api.web3forms.com/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload),
        })
          .then(function (res) {
            return res.json().then(function (data) {
              return { ok: res.ok && data && data.success === true, message: (data && data.message) || "" };
            });
          })
          .then(function (result) {
            if (result.ok) {
              statusText.textContent = "✅ Анкета отправлена команде TechnoPort! Мы свяжемся с вами для расчёта поставки и монтажа.";
            } else {
              statusText.textContent =
                "Не удалось отправить автоматически" +
                (result.message ? " (" + result.message + ")" : "") +
                " — текст анкеты скопирован. Нажмите «Отправить анкету в Telegram».";
            }
          })
          .catch(function () {
            statusText.textContent =
              "Не удалось отправить автоматически — текст анкеты скопирован. Нажмите «Отправить анкету в Telegram».";
          });
      });

      if (sendTgBtn) {
        sendTgBtn.addEventListener("click", function () {
          if (!form.reportValidity()) return;
          const d = collectData();
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(d.summary).catch(function () {});
          }
          reachGoal("send_order", { channel: "telegram", page: "montazh", topic: d.dirText });
          window.open(TG_ADMIN_URL + "?text=" + encodeURIComponent(d.summary), "_blank", "noopener");
          statusText.textContent = "✅ Анкета открыта в Telegram и скопирована в буфер обмена.";
          statusBox.classList.add("visible");
        });
      }
    }

    document.querySelectorAll('a[href*="TechnoPort2575bot"]').forEach(function (a) {
      a.addEventListener("click", function () {
        reachGoal("click_bot", { source: "montazh" });
      });
    });
  });
})();

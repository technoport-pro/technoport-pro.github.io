(function () {
  const WEB3FORMS_ACCESS_KEY = "d2ebd125-a171-4706-b6a6-410318684659";

  const OBJECT_CONFIG = {
    office: { label: "Офис", rate: 2.5, peopleNorm: 60, coolW: 110, heatW: 90, workShare: 0.45 },
    cafe: { label: "Кафе / ресторан", rate: 6.0, peopleNorm: 40, coolW: 180, heatW: 110, workShare: 0.5 },
    apartment: { label: "Квартира / дом", rate: 1.5, peopleNorm: 45, coolW: 95, heatW: 85, workShare: 0.42 },
    retail: { label: "Магазин / салон", rate: 3.0, peopleNorm: 35, coolW: 130, heatW: 95, workShare: 0.45 },
    warehouse: { label: "Склад / производство", rate: 2.0, peopleNorm: 45, coolW: 70, heatW: 75, workShare: 0.4 },
  };

  const SYSTEM_CONFIG = {
    supply_exhaust: { label: "Приточно-вытяжная", equipFactor: 1.0, workFactor: 1.0, brands: "Ровен, Shuft, Royal Clima, Breezart, Turkov" },
    supply: { label: "Только приток", equipFactor: 0.65, workFactor: 0.72, brands: "Ровен, Shuft, Royal Clima, Breezart, Turkov" },
    exhaust: { label: "Только вытяжка", equipFactor: 0.45, workFactor: 0.58, brands: "Ровен, Shuft, Royal Clima" },
    ac: { label: "Кондиционирование", equipFactor: 0.52, workFactor: 0.48, brands: "Ballu, Midea, Hisense, Haier" },
  };

  const TIER_MULT = {
    economy: 0.82,
    standard: 1.0,
    premium: 1.38,
  };

  function roundRub(value) {
    return Math.round(value / 500) * 500;
  }

  function formatRub(value) {
    return Math.round(value).toLocaleString("ru-RU") + " ₽";
  }

  function recalc() {
    const objKey = document.getElementById("calc-object").value;
    const sysKey = document.getElementById("calc-system").value;
    const areaInput = document.getElementById("calc-area");
    const areaRange = document.getElementById("calc-area-range");
    const height = parseFloat(document.getElementById("calc-height").value) || 3.0;
    const people = Math.max(1, parseInt(document.getElementById("calc-people").value, 10) || 1);
    const tierKey = document.getElementById("calc-tier").value;

    const area = Math.max(10, Math.min(50000, parseFloat(areaInput.value) || 120));
    areaRange.value = Math.min(2000, Math.max(20, area));

    const obj = OBJECT_CONFIG[objKey] || OBJECT_CONFIG.office;
    const sys = SYSTEM_CONFIG[sysKey] || SYSTEM_CONFIG.supply_exhaust;
    const tier = TIER_MULT[tierKey] || 1.0;

    const byVolume = area * height * obj.rate;
    const byPeople = people * obj.peopleNorm;
    const airflow = Math.ceil(Math.max(byVolume, byPeople) / 10) * 10;

    const coolKw = (area * obj.coolW + people * 120) / 1000;
    const heatKw = sysKey === "ac" ? coolKw * 0.85 : (airflow * 0.34 * 25) / 1000;

    let baseEquip;
    if (sysKey === "ac") {
      baseEquip = (coolKw * 18500 + area * 420) * tier;
    } else {
      baseEquip = (airflow * 145 + area * 1650) * sys.equipFactor * tier;
    }
    const works = (baseEquip * obj.workShare + area * 1400) * sys.workFactor;
    const total = roundRub(baseEquip + works);
    const priceMin = roundRub(total * 0.88);
    const priceMax = roundRub(total * 1.12);

    document.getElementById("kpi-airflow").textContent =
      sysKey === "ac" ? "—" : airflow.toLocaleString("ru-RU") + " м³/ч";
    document.getElementById("kpi-power").textContent =
      coolKw.toFixed(1) + " / " + heatKw.toFixed(1) + " кВт";
    document.getElementById("kpi-total").textContent = formatRub(total);
    document.getElementById("kpi-range").textContent =
      "Вилка (±12%): " + formatRub(priceMin) + " – " + formatRub(priceMax);
    document.getElementById("calc-brands").textContent =
      "Бренды для подбора: " + sys.brands + ".";
  }

  const areaRange = document.getElementById("calc-area-range");
  const areaInput = document.getElementById("calc-area");

  if (areaRange && areaInput) {
    areaRange.addEventListener("input", function () {
      areaInput.value = areaRange.value;
      recalc();
    });
    areaInput.addEventListener("input", recalc);

    ["calc-object", "calc-system", "calc-height", "calc-people", "calc-tier"].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.addEventListener("change", recalc);
      if (el && el.tagName === "INPUT") el.addEventListener("input", recalc);
    });
    recalc();
  }

  // Preset topic buttons on cards
  document.querySelectorAll("[data-topic]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const topic = btn.getAttribute("data-topic");
      const sel = document.getElementById("lead-topic");
      if (sel && topic) {
        sel.value = topic;
      }
      const contact = document.getElementById("contact");
      if (contact) {
        contact.scrollIntoView({ behavior: "smooth" });
      }
      const nameInput = document.getElementById("lead-name");
      if (nameInput) {
        setTimeout(function () { nameInput.focus(); }, 350);
      }
    });
  });

  // Contact form handler (Email via Web3Forms + Telegram button)
  const form = document.getElementById("lead-form");
  const statusBox = document.getElementById("form-status");
  const statusText = document.getElementById("form-status-text");
  const sendTgBtn = document.getElementById("lead-send-tg");

  function collectLeadForm() {
    const name = (document.getElementById("lead-name").value || "").trim();
    const contact = (document.getElementById("lead-contact").value || "").trim();
    const topic = (document.getElementById("lead-topic").value || "").trim();
    const commentEl = document.getElementById("lead-comment");
    const comment = (commentEl.value || "").trim();
    const summary =
      "Заявка с сайта TechnoPort\n" +
      "Тема: " + topic + "\n" +
      "Имя / компания: " + name + "\n" +
      "Контакт: " + contact + "\n" +
      (comment ? "Задача: " + comment : "");
    return { name, contact, topic, comment, commentEl, summary };
  }

  if (form && statusBox && statusText) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const d = collectLeadForm();

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(d.summary).catch(function () {});
      }
      if (typeof window.ym === "function") {
        window.ym(115817422, "reachGoal", "send_order", { channel: "email", topic: d.topic });
      }

      statusText.textContent = "Отправляем заявку на почту...";
      statusBox.classList.add("visible");

      if (WEB3FORMS_ACCESS_KEY) {
        const isEmail =
          d.contact.indexOf("@") !== -1 &&
          d.contact.indexOf(".") !== -1 &&
          d.contact.indexOf(" ") === -1;
        const payload = {
          access_key: WEB3FORMS_ACCESS_KEY,
          subject: "Заявка с сайта TechnoPort: " + d.topic,
          from_name: "TechnoPort Site",
          name: d.name,
          email: isEmail ? d.contact : "noreply@technoport-pro.ru",
          contact: d.contact,
          topic: d.topic,
          message: d.comment || "Без дополнительного комментария",
          page: window.location.href,
        };
        if (isEmail) {
          payload.replyto = d.contact;
        }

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
              statusText.textContent =
                "✅ Заявка отправлена на почту команды TechnoPort! Мы скоро свяжемся с вами.";
              d.commentEl.value = "";
            } else {
              statusText.textContent =
                "Не удалось отправить автоматически" +
                (result.message ? " (" + result.message + ")" : "") +
                " — текст скопирован в буфер обмена. Нажмите «Отправить в Telegram».";
            }
          })
          .catch(function () {
            statusText.textContent =
              "Не удалось отправить автоматически — текст скопирован в буфер обмена. Нажмите «Отправить в Telegram».";
          });
      }
    });

    if (sendTgBtn) {
      sendTgBtn.addEventListener("click", function () {
        if (!form.reportValidity()) return;
        const d = collectLeadForm();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(d.summary).catch(function () {});
        }
        if (typeof window.ym === "function") {
          window.ym(115817422, "reachGoal", "send_order", { channel: "telegram", topic: d.topic });
        }
        window.open("https://t.me/ZOV00752?text=" + encodeURIComponent(d.summary), "_blank", "noopener");
        statusText.textContent =
          "✅ Заявка подготовлена и открыта в Telegram (текст также скопирован в буфер обмена).";
        statusBox.classList.add("visible");
      });
    }
  }

  document.querySelectorAll('a[href*="TechnoPort2575bot"]').forEach(function (a) {
    a.addEventListener("click", function () {
      if (typeof window.ym === "function") {
        window.ym(115817422, "reachGoal", "click_bot", { source: "index" });
      }
    });
  });
})();

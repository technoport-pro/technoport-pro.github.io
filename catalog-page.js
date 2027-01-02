(function () {
  "use strict";

  const WEB3FORMS_ACCESS_KEY = "d2ebd125-a171-4706-b6a6-410318684659";
  const BOT_URL = "https://t.me/TechnoPort2575bot";
  const TG_ADMIN_URL = "https://t.me/ZOV00752";
  const METRIKA_ID = 115817422;

  const MODE = (document.body && document.body.getAttribute("data-catalog-mode")) || "conditioning";

  const TIER_LABELS = {
    economy: "Эконом",
    standard: "Стандарт",
    premium: "Премиум",
  };

  const TYPE_LABELS = {
    ac: "Кондиционер",
    supply_exhaust: "ПВУ с рекуперацией",
    supply: "Приточная установка",
    exhaust: "Вытяжной вентилятор",
  };

  const APP_LABELS = {
    wall: "Настенный",
    semi: "Кассетный / канальный",
    any: "Универсальный",
  };

  const AC_OBJ_LOAD = {
    apartment: { label: "Квартира / дом", wPerM2: 100 },
    office: { label: "Офис / кабинет", wPerM2: 115 },
    retail: { label: "Магазин / салон", wPerM2: 130 },
    cafe: { label: "Кафе / ресторан", wPerM2: 150 },
  };

  const VENT_OBJ_NORM = {
    office: { label: "Офис", rate: 2.5, perPerson: 60 },
    apartment: { label: "Квартира / дом", rate: 1.5, perPerson: 45 },
    cafe: { label: "Кафе / ресторан", rate: 6.0, perPerson: 40 },
    retail: { label: "Магазин / салон", rate: 3.0, perPerson: 35 },
    warehouse: { label: "Склад / производство", rate: 2.0, perPerson: 45 },
  };

  let allItems = [];
  let recommendedTarget = null;
  let lastQuizSummary = "";

  function reachGoal(name, params) {
    if (typeof window.ym === "function") {
      try {
        window.ym(METRIKA_ID, "reachGoal", name, params || {});
      } catch (_err) {}
    }
  }

  function esc(val) {
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatRub(value) {
    return Math.round(Number(value) || 0).toLocaleString("ru-RU") + " ₽";
  }

  function formatCapacity(item) {
    if (!item.capacity) return "По запросу";
    if (item.capacity_unit === "kw") {
      return Number(item.capacity).toFixed(1).replace(/\.0$/, "") + " кВт";
    }
    if (item.capacity_unit === "m3h") {
      return Math.round(Number(item.capacity)).toLocaleString("ru-RU") + " м³/ч";
    }
    return String(item.capacity) + " " + String(item.capacity_unit || "");
  }

  function getInstallState() {
    const toggleEl = document.getElementById("cat-install-toggle");
    const lenEl = document.getElementById("cat-track-len");
    const enabled = Boolean(toggleEl && toggleEl.checked);
    const defaultLen = MODE === "conditioning" ? 3 : 10;
    const minLen = MODE === "conditioning" ? 1 : 3;
    const maxLen = MODE === "conditioning" ? 50 : 120;
    const rawLen = lenEl ? parseFloat(lenEl.value) : defaultLen;
    const trackLen = isNaN(rawLen) ? defaultLen : Math.max(minLen, Math.min(maxLen, Math.round(rawLen)));
    return { enabled: enabled, trackLen: trackLen };
  }

  function calcAcInstall(capKw, trackLenM) {
    const kw = Number(capKw) || 2.5;
    let baseRub = 15000;
    let perMeterRub = 2200;
    if (kw <= 2.8) {
      baseRub = 15000; perMeterRub = 2200;
    } else if (kw <= 3.8) {
      baseRub = 17000; perMeterRub = 2500;
    } else if (kw <= 5.5) {
      baseRub = 20000; perMeterRub = 2900;
    } else if (kw <= 7.8) {
      baseRub = 24000; perMeterRub = 3400;
    } else {
      baseRub = 32000; perMeterRub = 4200;
    }
    const includedM = 3;
    const extraM = Math.max(0, trackLenM - includedM);
    const trackExtraRub = extraM * perMeterRub;
    return {
      baseRub: baseRub,
      includedM: includedM,
      extraM: extraM,
      perMeterRub: perMeterRub,
      trackExtraRub: trackExtraRub,
      installTotal: baseRub + trackExtraRub,
      label:
        extraM > 0
          ? "база (до 3 м) + " + extraM + " м × " + formatRub(perMeterRub)
          : "база (до 3 м трассы включено)",
    };
  }

  function calcVentInstall(systemType, capM3h, trackLenM) {
    const cap = Number(capM3h) || 500;
    let baseRub = 28000;
    let perMeterRub = 3200;
    if (systemType === "exhaust") {
      baseRub = 9500; perMeterRub = 2800;
    } else if (cap <= 450) {
      baseRub = 28000; perMeterRub = 3200;
    } else if (cap <= 800) {
      baseRub = 38000; perMeterRub = 3900;
    } else if (cap <= 1500) {
      baseRub = 52000; perMeterRub = 4800;
    } else {
      baseRub = 72000; perMeterRub = 5900;
    }
    const meters = Math.max(1, trackLenM);
    const trackExtraRub = meters * perMeterRub;
    return {
      baseRub: baseRub,
      includedM: 0,
      extraM: meters,
      perMeterRub: perMeterRub,
      trackExtraRub: trackExtraRub,
      installTotal: baseRub + trackExtraRub,
      label: "монтаж узла + " + meters + " м × " + formatRub(perMeterRub),
    };
  }

  function calcInstall(item, trackLenM) {
    if (MODE === "conditioning") return calcAcInstall(item.capacity, trackLenM);
    return calcVentInstall(item.system_type, item.capacity, trackLenM);
  }

  function acClassByKw(kw) {
    if (kw <= 2.8) return "09 (до ~25 м²)";
    if (kw <= 3.8) return "12 (до ~35 м²)";
    if (kw <= 5.5) return "18 (до ~50 м²)";
    if (kw <= 7.8) return "24 (до ~70 м²)";
    if (kw <= 11.0) return "36 (до ~100 м², полупромышленный)";
    return "Мультисплит / полупромышленный комплекс";
  }

  function matchScore(item) {
    if (recommendedTarget == null || !item.capacity) return null;
    const cap = Number(item.capacity);
    if (MODE === "conditioning") {
      const ratio = cap / recommendedTarget;
      if (ratio >= 0.9 && ratio <= 1.35) return 0;
      if (ratio > 1.35 && ratio <= 1.8) return 1;
      return 2;
    }
    const ratio = cap / recommendedTarget;
    if (ratio >= 0.95 && ratio <= 1.55) return 0;
    if (ratio > 1.55 && ratio <= 2.2) return 1;
    return 2;
  }

  function prefillOrder(subjectText, commentText, meta) {
    const form = document.getElementById("order-form");
    const topicEl = document.getElementById("order-topic");
    const commentEl = document.getElementById("order-comment");
    if (topicEl && subjectText) topicEl.value = subjectText;
    if (commentEl && commentText) commentEl.value = commentText;
    if (meta) reachGoal("select_equipment", meta);
    if (form) {
      form.scrollIntoView({ behavior: "smooth", block: "center" });
      if (commentEl) {
        setTimeout(function () {
          commentEl.focus({ preventScroll: true });
        }, 450);
      }
    }
  }

  function populateBrands(items) {
    const sel = document.getElementById("flt-brand");
    if (!sel) return;
    const brands = [];
    items.forEach(function (it) {
      if (it.brand && brands.indexOf(it.brand) === -1) brands.push(it.brand);
    });
    brands.sort(function (a, b) {
      return a.localeCompare(b, "ru");
    });
    const prev = sel.value;
    sel.innerHTML = '<option value="all">Все бренды (' + brands.length + ')</option>';
    brands.forEach(function (b) {
      const opt = document.createElement("option");
      opt.value = b;
      opt.textContent = b;
      sel.appendChild(opt);
    });
    if (prev && brands.indexOf(prev) !== -1) sel.value = prev;
  }

  function renderCatalog() {
    const grid = document.getElementById("catalog-grid");
    const countEl = document.getElementById("catalog-count");
    const trackWrap = document.getElementById("cat-track-wrap");
    if (!grid) return;

    const instState = getInstallState();
    if (trackWrap) {
      trackWrap.classList.toggle("is-disabled", !instState.enabled);
    }

    const fltPrimary = (document.getElementById("flt-type") || {}).value || "all";
    const fltTier = (document.getElementById("flt-tier") || {}).value || "all";
    const fltBrand = (document.getElementById("flt-brand") || {}).value || "all";
    const fltSearch = (((document.getElementById("flt-search") || {}).value) || "").trim().toLowerCase();
    const fltSort = (document.getElementById("flt-sort") || {}).value || "recommended";

    let list = allItems.filter(function (it) {
      if (MODE === "conditioning") {
        if (fltPrimary !== "all" && it.application !== fltPrimary) return false;
      } else {
        if (fltPrimary !== "all" && it.system_type !== fltPrimary) return false;
      }
      if (fltTier !== "all" && it.tier !== fltTier) return false;
      if (fltBrand !== "all" && it.brand !== fltBrand) return false;
      if (fltSearch) {
        const hay = (it.brand + " " + it.model + " " + (it.notes || "")).toLowerCase();
        if (hay.indexOf(fltSearch) === -1) return false;
      }
      return true;
    });

    list.sort(function (a, b) {
      if (fltSort === "price_asc") return a.rrc_rub - b.rrc_rub;
      if (fltSort === "price_desc") return b.rrc_rub - a.rrc_rub;
      if (fltSort === "cap_asc") return (a.capacity || 0) - (b.capacity || 0);
      const sa = matchScore(a);
      const sb = matchScore(b);
      if (sa !== null && sb !== null && sa !== sb) return sa - sb;
      return a.rrc_rub - b.rrc_rub;
    });

    if (countEl) {
      countEl.textContent = "Показано позиций: " + list.length + " из " + allItems.length;
    }

    if (!list.length) {
      grid.innerHTML =
        '<div class="cat-empty">По выбранным фильтрам ничего не найдено. Сбросьте фильтры или ' +
        '<button type="button" class="link-btn" id="cat-reset-inline">покажите весь каталог</button>.</div>';
      const resetInline = document.getElementById("cat-reset-inline");
      if (resetInline) resetInline.addEventListener("click", resetFilters);
      return;
    }

    const html = list
      .map(function (it) {
        const tierLabel = TIER_LABELS[it.tier] || it.tier || "Стандарт";
        const typeLabel = MODE === "conditioning"
          ? (APP_LABELS[it.application] || "Сплит-система")
          : (TYPE_LABELS[it.system_type] || "Вентиляция");
        const sc = matchScore(it);
        const isBest = sc === 0;
        const cardCls = "cat-card" + (isBest ? " is-recommended" : "");
        const badgeHtml = isBest ? '<span class="cat-rec-badge">★ Подходит по расчёту</span>' : "";
        const priceText = formatRub(it.rrc_rub);
        const capText = formatCapacity(it);

        let priceBlockHtml = "";
        let actionsHtml = "";

        if (instState.enabled) {
          const ic = calcInstall(it, instState.trackLen);
          const total = it.rrc_rub + ic.installTotal;
          priceBlockHtml =
            '<div class="cat-price-breakdown">' +
              '<div class="cat-price-row"><span>Оборудование (РРЦ)</span><strong>' + esc(priceText) + "</strong></div>" +
              '<div class="cat-price-row"><span>Прямой монтаж (трасса ' + instState.trackLen + ' м)</span><strong>' + esc(formatRub(ic.installTotal)) + "</strong></div>" +
              '<div style="font-size:11.5px;color:#64748b;">' + esc(ic.label) + "</div>" +
              '<div class="cat-total-line"><span>Итого под ключ</span><span>' + esc(formatRub(total)) + "</span></div>" +
            "</div>";
          actionsHtml =
            '<div class="cat-actions">' +
              '<button type="button" class="btn btn-primary btn-sm cat-buy-install-btn" ' +
                'data-brand="' + esc(it.brand) + '" ' +
                'data-model="' + esc(it.model) + '" ' +
                'data-price="' + esc(priceText) + '" ' +
                'data-cap="' + esc(capText) + '" ' +
                'data-inst="' + esc(formatRub(ic.installTotal)) + '" ' +
                'data-inst-detail="' + esc(ic.label) + '" ' +
                'data-total="' + esc(formatRub(total)) + '">' +
                "Купить + монтаж" +
              "</button>" +
              '<button type="button" class="btn btn-outline btn-sm cat-buy-only-btn" ' +
                'data-brand="' + esc(it.brand) + '" ' +
                'data-model="' + esc(it.model) + '" ' +
                'data-price="' + esc(priceText) + '" ' +
                'data-cap="' + esc(capText) + '">' +
                "Только купить" +
              "</button>" +
            "</div>";
        } else {
          priceBlockHtml = '<div class="cat-price">' + esc(priceText) + ' <small>РРЦ</small></div>';
          actionsHtml =
            '<div class="cat-actions">' +
              '<button type="button" class="btn btn-primary btn-sm cat-buy-only-btn" ' +
                'data-brand="' + esc(it.brand) + '" ' +
                'data-model="' + esc(it.model) + '" ' +
                'data-price="' + esc(priceText) + '" ' +
                'data-cap="' + esc(capText) + '">' +
                "Купить оборудование" +
              "</button>" +
              '<a class="btn btn-outline btn-sm" href="' + BOT_URL + '" target="_blank" rel="noopener">В боте</a>' +
            "</div>";
        }

        return (
          '<article class="' + cardCls + '">' +
            badgeHtml +
            '<div class="cat-card-top">' +
              '<span class="cat-brand">' + esc(it.brand) + "</span>" +
              '<span class="cat-tier tier-' + esc(it.tier) + '">' + esc(tierLabel) + "</span>" +
            "</div>" +
            '<h3 class="cat-model">' + esc(it.model) + "</h3>" +
            '<div class="cat-specs">' +
              "<span>⚡ " + esc(capText) + "</span>" +
              "<span>📦 " + esc(typeLabel) + "</span>" +
            "</div>" +
            (it.notes ? '<p class="cat-notes">' + esc(it.notes) + "</p>" : "") +
            '<div class="cat-bottom">' +
              priceBlockHtml +
              actionsHtml +
            "</div>" +
          "</article>"
        );
      })
      .join("");

    grid.innerHTML = html;

    grid.querySelectorAll(".cat-buy-only-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const brand = btn.getAttribute("data-brand") || "";
        const model = btn.getAttribute("data-model") || "";
        const price = btn.getAttribute("data-price") || "";
        const cap = btn.getAttribute("data-cap") || "";
        const topic = "Только покупка (без монтажа): " + brand;
        const details = [
          "Формат: только покупка оборудования (без монтажа).",
          "Оборудование: " + brand + " " + model + " (" + cap + ", РРЦ " + price + ").",
          lastQuizSummary ? "Параметры из подбора: " + lastQuizSummary : "",
          "Нужно подтверждение наличия и сроков поставки.",
        ]
          .filter(Boolean)
          .join("\n");
        prefillOrder(topic, details, { mode: MODE, brand: brand, model: model, with_install: false });
      });
    });

    grid.querySelectorAll(".cat-buy-install-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const brand = btn.getAttribute("data-brand") || "";
        const model = btn.getAttribute("data-model") || "";
        const price = btn.getAttribute("data-price") || "";
        const cap = btn.getAttribute("data-cap") || "";
        const inst = btn.getAttribute("data-inst") || "";
        const instDetail = btn.getAttribute("data-inst-detail") || "";
        const total = btn.getAttribute("data-total") || "";
        const st = getInstallState();
        const topic = "Покупка + прямой монтаж: " + brand;
        const details = [
          "Формат: покупка оборудования + прямой монтаж.",
          "Оборудование: " + brand + " " + model + " (" + cap + ", РРЦ " + price + ").",
          "Прямой монтаж (трасса " + st.trackLen + " м): " + inst + " (" + instDetail + ").",
          "Ориентир итого под ключ: " + total + ".",
          lastQuizSummary ? "Параметры из подбора: " + lastQuizSummary : "",
        ]
          .filter(Boolean)
          .join("\n");
        prefillOrder(topic, details, { mode: MODE, brand: brand, model: model, with_install: true, track_m: st.trackLen });
      });
    });
  }

  function resetFilters() {
    const ids = ["flt-type", "flt-tier", "flt-brand", "flt-search", "flt-sort"];
    ids.forEach(function (id) {
      const el = document.getElementById(id);
      if (!el) return;
      if (id === "flt-search") el.value = "";
      else if (id === "flt-sort") el.value = "recommended";
      else el.value = "all";
    });
    renderCatalog();
  }

  function runAcQuiz(trackGoal) {
    const areaEl = document.getElementById("qz-ac-area");
    const rangeEl = document.getElementById("qz-ac-range");
    const objEl = document.getElementById("qz-ac-object");
    const outKw = document.getElementById("qz-ac-kw");
    const outClass = document.getElementById("qz-ac-class");
    const outNote = document.getElementById("qz-ac-note");
    if (!areaEl || !objEl || !outKw) return;

    const area = Math.max(10, Math.min(300, parseFloat(areaEl.value) || 25));
    if (rangeEl) rangeEl.value = Math.min(150, Math.max(15, area));
    const obj = AC_OBJ_LOAD[objEl.value] || AC_OBJ_LOAD.apartment;
    const kw = Math.round(((area * obj.wPerM2) / 1000) * 10) / 10;

    recommendedTarget = kw;
    lastQuizSummary = obj.label + ", площадь " + area + " м² → ориентир ~" + kw.toFixed(1) + " кВт холода.";
    outKw.textContent = kw.toFixed(1) + " кВт";
    if (outClass) outClass.textContent = acClassByKw(kw);
    if (outNote) {
      outNote.textContent = "Для " + obj.label.toLowerCase() + " " + area + " м² рекомендуемые модели подсвечены в каталоге ниже.";
    }
    if (trackGoal) reachGoal("quiz_submit", { mode: "conditioning", area: area, kw: kw });
    renderCatalog();
  }

  function runVentQuiz(trackGoal) {
    const areaEl = document.getElementById("qz-vent-area");
    const heightEl = document.getElementById("qz-vent-height");
    const peopleEl = document.getElementById("qz-vent-people");
    const objEl = document.getElementById("qz-vent-object");
    const outFlow = document.getElementById("qz-vent-flow");
    const outHeat = document.getElementById("qz-vent-heat");
    const outNote = document.getElementById("qz-vent-note");
    if (!areaEl || !heightEl || !peopleEl || !objEl || !outFlow) return;

    const area = Math.max(15, Math.min(5000, parseFloat(areaEl.value) || 100));
    const height = Math.max(2.2, Math.min(12, parseFloat(heightEl.value) || 3.0));
    const people = Math.max(1, Math.min(500, parseInt(peopleEl.value, 10) || 10));
    const obj = VENT_OBJ_NORM[objEl.value] || VENT_OBJ_NORM.office;

    const byVol = area * height * obj.rate;
    const byPeople = people * obj.perPerson;
    const airflow = Math.ceil(Math.max(byVol, byPeople) / 10) * 10;
    const heatKw = Math.round(((airflow * 0.34 * 25) / 1000) * 10) / 10;

    recommendedTarget = airflow;
    lastQuizSummary =
      obj.label + ", " + area + " м², потолок " + height + " м, " + people +
      " чел. → воздухообмен ~" + airflow + " м³/ч.";
    outFlow.textContent = airflow.toLocaleString("ru-RU") + " м³/ч";
    if (outHeat) outHeat.textContent = heatKw.toFixed(1) + " кВт";
    if (outNote) {
      outNote.textContent = "Ориентир по СП 60.13330 (ΔT=25°C зимой). Подходящие установки подсвечены в каталоге ниже.";
    }
    if (trackGoal) reachGoal("quiz_submit", { mode: "ventilation", area: area, airflow: airflow });
    renderCatalog();
  }

  function bindQuizAndFilters() {
    if (MODE === "conditioning") {
      const areaEl = document.getElementById("qz-ac-area");
      const rangeEl = document.getElementById("qz-ac-range");
      const objEl = document.getElementById("qz-ac-object");
      const goBtn = document.getElementById("qz-ac-apply");
      if (areaEl && rangeEl) {
        areaEl.addEventListener("input", function () { runAcQuiz(false); });
        rangeEl.addEventListener("input", function () { areaEl.value = rangeEl.value; runAcQuiz(false); });
      }
      if (objEl) objEl.addEventListener("change", function () { runAcQuiz(false); });
      if (goBtn) {
        goBtn.addEventListener("click", function () {
          runAcQuiz(true);
          const cat = document.getElementById("catalog");
          if (cat) cat.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
      runAcQuiz(false);
    } else {
      ["qz-vent-area", "qz-vent-height", "qz-vent-people", "qz-vent-object"].forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener("input", function () { runVentQuiz(false); });
        el.addEventListener("change", function () { runVentQuiz(false); });
      });
      const goBtn = document.getElementById("qz-vent-apply");
      if (goBtn) {
        goBtn.addEventListener("click", function () {
          runVentQuiz(true);
          const cat = document.getElementById("catalog");
          if (cat) cat.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
      runVentQuiz(false);
    }

    const instToggle = document.getElementById("cat-install-toggle");
    const trackLenEl = document.getElementById("cat-track-len");
    const instOnlyBtn = document.getElementById("cat-install-only-btn");
    if (instToggle) instToggle.addEventListener("change", renderCatalog);
    if (trackLenEl) {
      trackLenEl.addEventListener("input", renderCatalog);
      trackLenEl.addEventListener("change", renderCatalog);
    }
    if (instOnlyBtn) {
      instOnlyBtn.addEventListener("click", function () {
        const st = getInstallState();
        const refCap = recommendedTarget || (MODE === "conditioning" ? 2.5 : 500);
        const ic = MODE === "conditioning"
          ? calcAcInstall(refCap, st.trackLen)
          : calcVentInstall("supply_exhaust", refCap, st.trackLen);
        const topic = MODE === "conditioning"
          ? "Только прямой монтаж кондиционера (своё оборудование)"
          : "Только прямой монтаж вентиляции (своё оборудование)";
        const details = [
          "Формат: только прямой монтаж (оборудование заказчика).",
          "Длина трассы коммуникаций: " + st.trackLen + " м.",
          "Ориентир стоимости монтажа: " + formatRub(ic.installTotal) + " (" + ic.label + ").",
          lastQuizSummary ? "Параметры объекта: " + lastQuizSummary : "",
        ]
          .filter(Boolean)
          .join("\n");
        prefillOrder(topic, details, { mode: MODE, only_install: true, track_m: st.trackLen });
      });
    }

    ["flt-type", "flt-tier", "flt-brand", "flt-sort"].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.addEventListener("change", renderCatalog);
    });
    const searchEl = document.getElementById("flt-search");
    if (searchEl) searchEl.addEventListener("input", renderCatalog);
    const resetBtn = document.getElementById("flt-reset");
    if (resetBtn) resetBtn.addEventListener("click", resetFilters);

    document.querySelectorAll(".brand-chip-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const brand = btn.getAttribute("data-brand") || "";
        const sel = document.getElementById("flt-brand");
        if (sel && Array.from(sel.options).some(function (o) { return o.value === brand; })) {
          sel.value = brand;
          renderCatalog();
          const cat = document.getElementById("catalog");
          if (cat) cat.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
        const topic = MODE === "conditioning"
          ? "Под заказ кондиционер: " + brand
          : "Под заказ вентиляция / комплектация: " + brand;
        const details = [
          "Интересует подбор и поставка: " + brand + ".",
          lastQuizSummary ? "Параметры объекта: " + lastQuizSummary : "",
        ]
          .filter(Boolean)
          .join("\n");
        prefillOrder(topic, details, { mode: MODE, brand: brand, on_order: true });
      });
    });
  }

  function bindOrderForm() {
    const form = document.getElementById("order-form");
    const statusBox = document.getElementById("order-status");
    const statusText = document.getElementById("order-status-text");
    const sendTgBtn = document.getElementById("order-send-tg");
    if (!form || !statusBox || !statusText) return;

    function collect() {
      const name = ((document.getElementById("order-name") || {}).value || "").trim() || "Клиент";
      const contact = ((document.getElementById("order-contact") || {}).value || "").trim();
      const city = ((document.getElementById("order-city") || {}).value || "").trim();
      const topic = ((document.getElementById("order-topic") || {}).value || "").trim() || (MODE === "conditioning" ? "Кондиционирование" : "Вентиляция");
      const commentEl = document.getElementById("order-comment");
      const comment = ((commentEl || {}).value || "").trim();
      const summary = [
        "Заявка с сайта TechnoPort (" + topic + ")",
        "Имя: " + name,
        "Контакт: " + contact,
        city ? "Город / объект: " + city : "",
        comment ? "Детали: " + comment : "",
      ]
        .filter(Boolean)
        .join("\n");
      return { name: name, contact: contact, city: city, topic: topic, comment: comment, commentEl: commentEl, summary: summary };
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const d = collect();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(d.summary).catch(function () {});
      }
      reachGoal("send_order", { channel: "email", topic: d.topic, page: MODE });

      statusText.textContent = "Отправляем заявку команде TechnoPort...";
      statusBox.classList.add("visible");

      const isEmail = d.contact.indexOf("@") !== -1 && d.contact.indexOf(".") !== -1 && d.contact.indexOf(" ") === -1;
      const payload = {
        access_key: WEB3FORMS_ACCESS_KEY,
        subject: "Заявка с сайта TechnoPort: " + d.topic,
        from_name: "TechnoPort Catalog",
        name: d.name,
        email: isEmail ? d.contact : "noreply@technoport-pro.ru",
        contact: d.contact,
        city: d.city,
        topic: d.topic,
        message: d.comment || "Без дополнительного комментария",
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
            statusText.textContent = "✅ Заявка отправлена! Мы подготовим расчёт и свяжемся с вами.";
          } else {
            statusText.textContent =
              "Не удалось отправить автоматически" +
              (result.message ? " (" + result.message + ")" : "") +
              " — текст скопирован. Нажмите «Отправить в Telegram».";
          }
        })
        .catch(function () {
          statusText.textContent =
            "Не удалось отправить автоматически — текст скопирован. Нажмите «Отправить в Telegram».";
        });
    });

    if (sendTgBtn) {
      sendTgBtn.addEventListener("click", function () {
        if (!form.reportValidity()) return;
        const d = collect();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(d.summary).catch(function () {});
        }
        reachGoal("send_order", { channel: "telegram", topic: d.topic, page: MODE });
        window.open(TG_ADMIN_URL + "?text=" + encodeURIComponent(d.summary), "_blank", "noopener");
        statusText.textContent = "✅ Заявка открыта в Telegram и скопирована в буфер обмена.";
        statusBox.classList.add("visible");
      });
    }
  }

  function loadCatalog() {
    const grid = document.getElementById("catalog-grid");
    const updatedEl = document.getElementById("catalog-updated");
    if (grid) {
      grid.innerHTML = '<div class="cat-empty">Загружаем актуальный каталог РРЦ...</div>';
    }
    fetch("./catalog.json?v=2", { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        const items = Array.isArray(data && data.items) ? data.items : [];
        if (MODE === "conditioning") {
          allItems = items.filter(function (it) { return it.system_type === "ac"; });
        } else {
          allItems = items.filter(function (it) {
            return it.system_type === "supply_exhaust" || it.system_type === "supply" || it.system_type === "exhaust";
          });
        }
        if (updatedEl && data.updated_at) {
          updatedEl.textContent = "Актуальность РРЦ: " + data.updated_at;
        }
        populateBrands(allItems);
        renderCatalog();
      })
      .catch(function () {
        if (grid) {
          grid.innerHTML =
            '<div class="cat-empty">Не удалось загрузить каталог. Попробуйте обновить страницу или напишите нам в <a href="' +
            TG_ADMIN_URL +
            '" target="_blank" rel="noopener">Telegram</a>.</div>';
        }
      });
  }

  document.addEventListener("DOMContentLoaded", function () {
    bindQuizAndFilters();
    bindOrderForm();
    loadCatalog();

    document.querySelectorAll('a[href*="TechnoPort2575bot"]').forEach(function (a) {
      a.addEventListener("click", function () {
        reachGoal("click_bot", { source: MODE });
      });
    });
  });
})();

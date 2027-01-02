/* Единый лёгкий аккаунт / быстрый вход без пароля — TechnoPort (без внешних зависимостей) */
(function () {
  "use strict";

  const STORAGE_KEY = "technoport_lead_gate_v1";
  const METRIKA_ID = 115817422;
  // Публичный ключ Web3Forms (web3forms.com) — если задан, контакты сразу приходят на ventstil@bk.ru.
  // НИКОГДА не вставляйте сюда TELEGRAM_BOT_TOKEN!
  const WEB3FORMS_ACCESS_KEY = "d2ebd125-a171-4706-b6a6-410318684659";

  let pendingAction = null;
  let modalInjected = false;

  function reachGoal(goal, params) {
    try {
      if (typeof window.ym === "function") {
        window.ym(METRIKA_ID, "reachGoal", goal, params || {});
      }
    } catch {
      /* ignore analytics errors */
    }
  }

  function getProfile() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (obj && typeof obj.name === "string" && obj.name.trim() && typeof obj.contact === "string" && obj.contact.trim()) {
        return { name: obj.name.trim(), contact: obj.contact.trim(), ts: obj.ts || "" };
      }
    } catch {
      /* ignore */
    }
    return null;
  }

  function saveProfile(name, contact) {
    const prof = {
      name: String(name || "").trim(),
      contact: String(contact || "").trim(),
      ts: new Date().toISOString(),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prof));
    } catch {
      /* ignore quota errors */
    }
    return prof;
  }

  function clearProfile() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }

  function shortDisplayName(name) {
    const clean = String(name || "").trim();
    if (!clean) return "Профиль";
    const first = clean.split(/\s+/)[0];
    return first.length > 14 ? first.slice(0, 13) + "…" : first;
  }

  function updateHeaderButton() {
    const btn = document.getElementById("tp-account-btn");
    if (!btn) return;
    const prof = getProfile();
    if (prof) {
      btn.classList.add("signed-in");
      btn.textContent = `👤 ${shortDisplayName(prof.name)} ✓`;
      btn.title = `${prof.name} (${prof.contact}) — нажмите, чтобы изменить или выйти`;
    } else {
      btn.classList.remove("signed-in");
      btn.textContent = "👤 Войти / Регистрация";
      btn.title = "Быстрый вход или регистрация без пароля для скачивания Excel и КП A4 PDF";
    }
  }

  function autofillPageForms(prof) {
    if (!prof) return;
    const leadName = document.getElementById("lead-name");
    const leadContact = document.getElementById("lead-contact");
    if (leadName && !leadName.value.trim()) leadName.value = prof.name;
    if (leadContact && !leadContact.value.trim()) leadContact.value = prof.contact;

    const kpSender = document.getElementById("kp-sender-name");
    const kpEmail = document.getElementById("kp-sender-email");
    if (kpSender && kpSender.value === "TechnoPort — климатические системы") {
      kpSender.value = prof.name;
    }
    if (
      kpEmail &&
      kpEmail.value === "ventstil@bk.ru" &&
      prof.contact.includes("@") &&
      prof.contact.includes(".")
    ) {
      kpEmail.value = prof.contact;
    }
  }

  function sendLeadIfConfigured(prof, actionName) {
    if (!WEB3FORMS_ACCESS_KEY) return;
    try {
      const isEmail =
        prof.contact.includes("@") &&
        prof.contact.includes(".") &&
        !prof.contact.includes(" ");
      fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: WEB3FORMS_ACCESS_KEY,
          subject: `TechnoPort: быстрый вход (${actionName})`,
          from_name: "TechnoPort Site",
          name: prof.name,
          email: isEmail ? prof.contact : "noreply@technoport-pro.ru",
          contact: prof.contact,
          message: `Быстрый вход на сайте (${actionName}). Контакт: ${prof.contact}`,
          page: window.location.href,
        }),
      }).catch(() => {});
    } catch {
      /* ignore network errors */
    }
  }

  function injectModal() {
    if (modalInjected || document.getElementById("tp-auth-backdrop")) {
      modalInjected = true;
      return;
    }
    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div class="kp-modal-backdrop" id="tp-auth-backdrop" aria-hidden="true">
        <div class="kp-modal" style="max-width: 460px;" role="dialog" aria-modal="true" aria-labelledby="tp-auth-title">
          <div class="kp-modal-head">
            <h3 id="tp-auth-title">👤 Быстрый вход (без пароля)</h3>
            <button class="kp-modal-close" type="button" id="tp-auth-close" aria-label="Закрыть">×</button>
          </div>
          <form id="tp-auth-form">
            <div class="kp-modal-body">
              <p id="tp-auth-desc" style="margin:0; font-size:13px; color:#475569; line-height:1.45;">
                Калькуляторы и нормативы бесплатны без регистрации. Укажите контакт один раз — это откроет скачивание <strong>Excel (CSV)</strong>, <strong>КП A4 PDF</strong> и автозаполнение заявок. Пароль и подтверждение почты не нужны.
              </p>
              <div class="eng-field">
                <label for="tp-auth-name">Имя или название компании</label>
                <input id="tp-auth-name" type="text" required placeholder="Алексей / ООО ВентМонтаж">
              </div>
              <div class="eng-field">
                <label for="tp-auth-contact">Email или Telegram</label>
                <input id="tp-auth-contact" type="text" required placeholder="mail@company.ru или @username">
              </div>
              <label style="display:flex; align-items:flex-start; gap:8px; font-size:11.5px; color:#64748b; cursor:pointer;">
                <input id="tp-auth-consent" type="checkbox" checked required style="margin-top:2px;">
                <span>Согласен с <a href="offerta.html" target="_blank" rel="noopener" style="color:#0284c7; text-decoration:underline;">Политикой обработки ПДн (152-ФЗ)</a>.</span>
              </label>
            </div>
            <div class="kp-modal-foot">
              <button class="btn btn-ghost btn-sm" type="button" id="tp-auth-logout" style="display:none; margin-right:auto; color:#b91c1c; border-color:#fecaca; background:#fef2f2;">Выйти</button>
              <button class="btn btn-ghost btn-sm" type="button" id="tp-auth-cancel">Отмена</button>
              <button class="btn btn-emerald btn-sm" type="submit" id="tp-auth-submit">Войти и открыть доступ →</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.body.appendChild(wrap.firstElementChild);
    modalInjected = true;

    document.getElementById("tp-auth-close").addEventListener("click", closeModal);
    document.getElementById("tp-auth-cancel").addEventListener("click", closeModal);
    document.getElementById("tp-auth-backdrop").addEventListener("click", (e) => {
      if (e.target.id === "tp-auth-backdrop") closeModal();
    });
    document.getElementById("tp-auth-logout").addEventListener("click", () => {
      clearProfile();
      updateHeaderButton();
      window.dispatchEvent(new CustomEvent("technoport:auth-changed", { detail: null }));
      closeModal();
    });
    document.getElementById("tp-auth-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("tp-auth-name").value.trim();
      const contact = document.getElementById("tp-auth-contact").value.trim();
      if (!name || !contact) return;

      const prof = saveProfile(name, contact);
      const act = pendingAction;
      updateHeaderButton();
      autofillPageForms(prof);
      reachGoal("lead_register", { action: act ? act.actionName : "header_login" });
      sendLeadIfConfigured(prof, act ? act.actionName : "header_login");
      window.dispatchEvent(new CustomEvent("technoport:auth-changed", { detail: prof }));
      closeModal();

      if (act && typeof act.callback === "function") {
        act.callback(prof);
      }
    });
    document.addEventListener("keydown", (e) => {
      const bd = document.getElementById("tp-auth-backdrop");
      if (e.key === "Escape" && bd && bd.classList.contains("open")) {
        closeModal();
      }
    });
  }

  function openModal(actionName, callback) {
    injectModal();
    pendingAction = actionName ? { actionName, callback: callback || null } : null;
    const prof = getProfile();
    const titleEl = document.getElementById("tp-auth-title");
    const submitEl = document.getElementById("tp-auth-submit");
    const logoutEl = document.getElementById("tp-auth-logout");
    const nameEl = document.getElementById("tp-auth-name");
    const contactEl = document.getElementById("tp-auth-contact");

    if (prof) {
      titleEl.textContent = "👤 Мой профиль";
      submitEl.textContent = "Сохранить";
      logoutEl.style.display = "";
      nameEl.value = prof.name;
      contactEl.value = prof.contact;
    } else {
      titleEl.textContent = "👤 Быстрый вход (без пароля)";
      submitEl.textContent = actionName && actionName !== "header_login"
        ? "Открыть скачивание и PDF →"
        : "Войти и открыть доступ →";
      logoutEl.style.display = "none";
      nameEl.value = "";
      contactEl.value = "";
    }

    const bd = document.getElementById("tp-auth-backdrop");
    bd.classList.add("open");
    bd.setAttribute("aria-hidden", "false");
    setTimeout(() => nameEl.focus(), 80);
  }

  function closeModal() {
    const bd = document.getElementById("tp-auth-backdrop");
    if (!bd) return;
    bd.classList.remove("open");
    bd.setAttribute("aria-hidden", "true");
    pendingAction = null;
  }

  function requireAccess(actionName, callback) {
    const prof = getProfile();
    if (prof) {
      callback(prof);
      return;
    }
    openModal(actionName, callback);
  }

  function initMobileNav() {
    const header = document.querySelector(".header");
    const nav = header ? header.querySelector(".nav") : null;
    const actions = header ? header.querySelector(".header-actions") : null;
    if (!header || !nav || !actions || document.getElementById("tp-menu-btn")) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "tp-menu-btn";
    btn.className = "mobile-menu-btn";
    btn.setAttribute("aria-label", "Открыть меню");
    btn.setAttribute("aria-expanded", "false");
    btn.textContent = "☰";
    actions.appendChild(btn);

    const mobileNav = document.createElement("nav");
    mobileNav.id = "tp-mobile-nav";
    mobileNav.className = "mobile-nav";
    mobileNav.setAttribute("aria-label", "Мобильное меню");

    Array.from(nav.children).forEach((child) => {
      if (child.classList && child.classList.contains("nav-dropdown")) {
        const trigger = child.querySelector(".nav-trigger");
        const menu = child.querySelector(".nav-menu");
        if (!trigger || !menu) return;

        const group = document.createElement("div");
        group.className = "mobile-group";

        const gBtn = document.createElement("button");
        gBtn.type = "button";
        gBtn.className = "mobile-group-btn";
        gBtn.setAttribute("aria-expanded", "false");
        const labelText = (trigger.textContent || "").replace("▾", "").trim();
        gBtn.innerHTML = `<span>${labelText}</span><span class="nav-caret" aria-hidden="true">▾</span>`;

        const sub = document.createElement("div");
        sub.className = "mobile-sub";

        menu.querySelectorAll("a").forEach((a) => {
          const link = document.createElement("a");
          link.href = a.getAttribute("href") || "#";
          link.textContent = a.textContent.trim();
          link.addEventListener("click", () => setOpen(false));
          sub.appendChild(link);
        });

        gBtn.addEventListener("click", () => {
          const willOpen = !group.classList.contains("is-open");
          mobileNav.querySelectorAll(".mobile-group.is-open").forEach((other) => {
            if (other !== group) {
              other.classList.remove("is-open");
              const ob = other.querySelector(".mobile-group-btn");
              if (ob) ob.setAttribute("aria-expanded", "false");
            }
          });
          group.classList.toggle("is-open", willOpen);
          gBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
        });

        group.appendChild(gBtn);
        group.appendChild(sub);
        mobileNav.appendChild(group);
      } else if (child.tagName === "A") {
        const link = document.createElement("a");
        link.href = child.getAttribute("href") || "#";
        link.textContent = child.textContent.trim();
        link.addEventListener("click", () => setOpen(false));
        mobileNav.appendChild(link);
      }
    });

    const quickContact = actions.querySelector(".header-contact-btn");
    if (quickContact) {
      const cLink = document.createElement("a");
      cLink.href = quickContact.getAttribute("href") || "index.html#contact";
      cLink.textContent = "📞 Контакты";
      cLink.addEventListener("click", () => setOpen(false));
      mobileNav.appendChild(cLink);
    }

    header.appendChild(mobileNav);

    function setOpen(open) {
      mobileNav.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
      btn.textContent = open ? "✕" : "☰";
    }

    btn.addEventListener("click", () => {
      setOpen(!mobileNav.classList.contains("open"));
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && mobileNav.classList.contains("open")) {
        setOpen(false);
      }
    });

    document.addEventListener("click", (e) => {
      if (mobileNav.classList.contains("open") && !header.contains(e.target)) {
        setOpen(false);
      }
    });
  }

  function initDropdownNav() {
    const header = document.querySelector(".header");
    if (!header) return;
    const dropdowns = Array.from(header.querySelectorAll(".nav-dropdown"));
    if (!dropdowns.length) return;

    function closeAll(except) {
      dropdowns.forEach((dd) => {
        if (dd === except) return;
        dd.classList.remove("is-open");
        const trig = dd.querySelector(".nav-trigger");
        if (trig) trig.setAttribute("aria-expanded", "false");
      });
    }

    dropdowns.forEach((dd) => {
      const trig = dd.querySelector(".nav-trigger");
      const menu = dd.querySelector(".nav-menu");
      if (!trig || !menu) return;

      trig.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const willOpen = !dd.classList.contains("is-open");
        closeAll(dd);
        dd.classList.toggle("is-open", willOpen);
        trig.setAttribute("aria-expanded", willOpen ? "true" : "false");
      });

      menu.querySelectorAll("a").forEach((a) => {
        a.addEventListener("click", () => {
          closeAll(null);
        });
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAll(null);
    });

    document.addEventListener("click", (e) => {
      if (!header.contains(e.target)) {
        closeAll(null);
      }
    });
  }

  function init() {
    updateHeaderButton();
    autofillPageForms(getProfile());
    initDropdownNav();
    initMobileNav();
    const btn = document.getElementById("tp-account-btn");
    if (btn) {
      btn.addEventListener("click", () => openModal("header_login", null));
    }
  }

  window.TechnoPortAuth = {
    getProfile,
    openModal,
    closeModal,
    requireAccess,
    logout: () => {
      clearProfile();
      updateHeaderButton();
      window.dispatchEvent(new CustomEvent("technoport:auth-changed", { detail: null }));
    },
    reachGoal,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

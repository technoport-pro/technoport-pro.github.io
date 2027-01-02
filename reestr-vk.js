/* TechnoPort — Реестр ВК / ИД онлайн (100% локальная обработка в браузере, без внешних CDN) */
(function () {
  "use strict";

  const DOC_TYPES = [
    "АВК",
    "Сертификат",
    "Декларация",
    "Паспорт",
    "Протокол",
    "АОСР",
    "Исп. схема",
    "Документ",
  ];

  let rows = [];
  let nextId = 1;

  const dropzone = document.getElementById("rvk-dropzone");
  const fileInput = document.getElementById("rvk-files");
  const pickBtn = document.getElementById("rvk-pick");
  const demoBtn = document.getElementById("rvk-demo");
  const clearBtn = document.getElementById("rvk-clear");
  const progressEl = document.getElementById("rvk-progress");
  const searchInput = document.getElementById("rvk-search");
  const filterSelect = document.getElementById("rvk-filter");
  const dedupBtn = document.getElementById("rvk-dedup");
  const exportCsvBtn = document.getElementById("rvk-export-csv");
  const exportPdfBtn = document.getElementById("rvk-export-pdf");
  const tbody = document.getElementById("rvk-tbody");

  const kpiFiles = document.getElementById("rvk-kpi-files");
  const kpiPages = document.getElementById("rvk-kpi-pages");
  const kpiDups = document.getElementById("rvk-kpi-dups");
  const kpiSize = document.getElementById("rvk-kpi-size");

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatSize(bytes) {
    if (bytes >= 1024 * 1024) {
      return (bytes / (1024 * 1024)).toFixed(2) + " МБ";
    }
    if (bytes >= 1024) {
      return Math.round(bytes / 1024) + " КБ";
    }
    return bytes + " Б";
  }

  function bytesToHex(buf) {
    const arr = new Uint8Array(buf);
    let out = "";
    for (let i = 0; i < arr.length; i += 1) {
      out += arr[i].toString(16).padStart(2, "0");
    }
    return out;
  }

  function fallbackHash(name, size, buffer) {
    const view = new Uint8Array(buffer);
    const sampleLen = Math.min(view.length, 4096);
    let h1 = 2166136261 >>> 0;
    const meta = size + ":" + name + ":";
    for (let i = 0; i < meta.length; i += 1) {
      h1 ^= meta.charCodeAt(i);
      h1 = Math.imul(h1, 16777619) >>> 0;
    }
    for (let i = 0; i < sampleLen; i += 1) {
      h1 ^= view[i];
      h1 = Math.imul(h1, 16777619) >>> 0;
    }
    return ("fb" + h1.toString(16).padStart(8, "0") + size.toString(16)).slice(0, 16);
  }

  async function computeSha1(file, buffer) {
    try {
      if (window.crypto && window.crypto.subtle && typeof window.crypto.subtle.digest === "function") {
        const digest = await window.crypto.subtle.digest("SHA-1", buffer);
        return bytesToHex(digest);
      }
    } catch {
      /* fallback below */
    }
    return fallbackHash(file.name, file.size, buffer);
  }

  function countPdfPages(buffer, fileName) {
    const isPdf = /\.pdf$/i.test(fileName || "");
    if (!isPdf) return 1;
    try {
      const head = new TextDecoder("iso-8859-1").decode(new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 16)));
      const text = new TextDecoder("iso-8859-1").decode(buffer);
      const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
      if (matches && matches.length > 0) return matches.length;
      if (head.startsWith("%PDF-")) return 1;
    } catch {
      return 1;
    }
    return 1;
  }

  function parseFileName(fileName) {
    const base = String(fileName || "")
      .replace(/\.[^.]+$/, "")
      .replace(/[_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const low = base.toLowerCase();

    let docType = "Документ";
    if (/(?:^|\s|\W)(авк|входн\w*\s+контрол|акт\s+вк)/i.test(low)) {
      docType = "АВК";
    } else if (/аоср|скрыт\w*\s+работ/i.test(low)) {
      docType = "АОСР";
    } else if (/сертифик|\bсс\b|cert/i.test(low)) {
      docType = "Сертификат";
    } else if (/декларац|\bдс\b/i.test(low)) {
      docType = "Декларация";
    } else if (/паспорт|\bпск\b/i.test(low)) {
      docType = "Паспорт";
    } else if (/протокол|испытан/i.test(low)) {
      docType = "Протокол";
    } else if (/схем|исполнительн\w*\s+чертеж/i.test(low)) {
      docType = "Исп. схема";
    }

    const normMatch = base.match(/(?:ГОСТ(?:\s+Р)?|ТУ|СП)\s*[0-9][0-9A-Za-zА-Яа-я.\-\/ ]{1,24}/i);
    const norm = normMatch ? normMatch[0].trim().replace(/[,;.\s]+$/, "") : "";

    const dateMatch = base.match(/\b(\d{2})[.\-_](\d{2})[.\-_](\d{2,4})\b/);
    const dateStr = dateMatch ? `${dateMatch[1]}.${dateMatch[2]}.${dateMatch[3]}` : "";

    const numMatch = base.match(/(?:№|N|#)\s*([А-ЯA-Z0-9][А-ЯA-Z0-9.\-\/]{0,20})/i);
    const numStr = numMatch ? "№" + numMatch[1].replace(/[.,;]+$/, "") : "";

    const numDate = [numStr, dateStr ? "от " + dateStr : ""].filter(Boolean).join(" ").trim();

    let title = base;
    if (normMatch) title = title.replace(normMatch[0], " ");
    if (dateMatch) title = title.replace(dateMatch[0], " ");
    if (numMatch) title = title.replace(numMatch[0], " ");
    title = title.replace(/\s+/g, " ").replace(/^[\s\-.,;]+|[\s\-.,;]+$/g, "");
    if (!title) title = base;

    return { docType, title, norm, numDate };
  }

  function recomputeDuplicates() {
    const firstSeen = new Map();
    for (const r of rows) {
      if (firstSeen.has(r.sha1)) {
        r.isDuplicate = true;
        r.dupOfId = firstSeen.get(r.sha1);
      } else {
        r.isDuplicate = false;
        r.dupOfId = null;
        firstSeen.set(r.sha1, r.id);
      }
    }
  }

  function getFilteredRows() {
    const q = (searchInput.value || "").trim().toLowerCase();
    const mode = filterSelect.value || "all";
    return rows.filter((r) => {
      if (mode === "unique" && r.isDuplicate) return false;
      if (mode === "dups" && !r.isDuplicate) return false;
      if (!q) return true;
      const hay = [r.fileName, r.docType, r.title, r.norm, r.numDate, r.sha1].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }

  function updateKpis() {
    const totalPages = rows.reduce((sum, r) => sum + (Number(r.pages) || 0), 0);
    const dupCount = rows.filter((r) => r.isDuplicate).length;
    const totalBytes = rows.reduce((sum, r) => sum + (Number(r.size) || 0), 0);
    kpiFiles.textContent = String(rows.length);
    kpiPages.textContent = String(totalPages);
    kpiDups.textContent = String(dupCount);
    kpiSize.textContent = (totalBytes / (1024 * 1024)).toFixed(2) + " МБ";
  }

  function render() {
    recomputeDuplicates();
    updateKpis();
    const list = getFilteredRows();

    if (!list.length) {
      const msg = rows.length
        ? "По текущему фильтру ничего не найдено."
        : "Пока нет файлов. Перетащите пачку PDF выше или нажмите «Загрузить демо-пачку (6 файлов)».";
      tbody.innerHTML = `<tr><td colspan="9" class="rvk-empty">${esc(msg)}</td></tr>`;
      return;
    }

    const html = list
      .map((r, idx) => {
        const opts = DOC_TYPES.map(
          (t) => `<option value="${esc(t)}"${r.docType === t ? " selected" : ""}>${esc(t)}</option>`
        ).join("");
        const statusHtml = r.isDuplicate
          ? `<span class="rvk-badge rvk-badge-dup" title="Совпадает контрольная сумма SHA-1 с более ранним файлом">Дубль SHA-1</span>`
          : `<span class="rvk-badge rvk-badge-ok">Уникальный</span>`;
        const shortHash = String(r.sha1 || "").slice(0, 10);
        return `
          <tr class="${r.isDuplicate ? "is-dup" : ""}" data-id="${r.id}">
            <td>${idx + 1}</td>
            <td>
              <div class="rvk-file-name">${esc(r.fileName)}</div>
              <div class="rvk-file-meta">${esc(formatSize(r.size))} · ${esc(shortHash)}</div>
            </td>
            <td style="text-align:center;font-weight:700;">${esc(r.pages)}</td>
            <td><select data-field="docType">${opts}</select></td>
            <td><input type="text" data-field="title" value="${esc(r.title)}"></td>
            <td><input type="text" data-field="norm" value="${esc(r.norm)}" placeholder="ГОСТ / ТУ / СП"></td>
            <td><input type="text" data-field="numDate" value="${esc(r.numDate)}" placeholder="№ и дата"></td>
            <td>${statusHtml}</td>
            <td><button class="rvk-del-btn" type="button" data-action="delete" title="Удалить строку">✕</button></td>
          </tr>
        `;
      })
      .join("");
    tbody.innerHTML = html;
  }

  async function addFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    progressEl.textContent = `Обработка 0 / ${files.length}…`;
    for (let i = 0; i < files.length; i += 1) {
      const f = files[i];
      progressEl.textContent = `Обработка ${i + 1} / ${files.length}: ${f.name}`;
      let buffer;
      try {
        buffer = await f.arrayBuffer();
      } catch {
        continue;
      }
      const sha1 = await computeSha1(f, buffer);
      const pages = countPdfPages(buffer, f.name);
      const parsed = parseFileName(f.name);
      rows.push({
        id: nextId++,
        fileName: f.name,
        size: f.size,
        pages,
        sha1,
        docType: parsed.docType,
        title: parsed.title,
        norm: parsed.norm,
        numDate: parsed.numDate,
        isDuplicate: false,
        dupOfId: null,
      });
    }
    progressEl.textContent = `Готово: добавлено файлов ${files.length}.`;
    render();
    if (window.TechnoPortAuth && typeof window.TechnoPortAuth.reachGoal === "function") {
      window.TechnoPortAuth.reachGoal("reestr_vk_files_added", { count: files.length });
    }
  }

  function loadDemo() {
    const demoSha = "a1b2c3d4e5f60718293a4b5c6d7e8f9011223344";
    const samples = [
      {
        fileName: "АВК_№12_от_14.11.2026_Воздуховоды_оцинкованные_СП_60.13330.pdf",
        size: 428120,
        pages: 2,
        sha1: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b",
      },
      {
        fileName: "Сертификат_Сталь_оцинкованная_ГОСТ_14918-2020_№RU-4481_10.09.2026.pdf",
        size: 1124500,
        pages: 3,
        sha1: demoSha,
      },
      {
        fileName: "Сертификат_Сталь_оцинкованная_КОПИЯ.pdf",
        size: 1124500,
        pages: 3,
        sha1: demoSha,
      },
      {
        fileName: "Паспорт_Клапан_огнезадерживающий_КЛОП-1_№502_02.11.2026.pdf",
        size: 684320,
        pages: 4,
        sha1: "2c26b46b68ffc68ff99b453c1d30413413422d70",
      },
      {
        fileName: "Декларация_Базальтовый_мат_EI120_ТУ_5762-001_№ЕАЭС-912_18.08.2026.pdf",
        size: 954880,
        pages: 2,
        sha1: "4b227777d4dd1fc61c6f884f48641d02b4d121d3",
      },
      {
        fileName: "АОСР_№04_от_22.11.2026_Монтаж_транзитных_воздуховодов.pdf",
        size: 512040,
        pages: 5,
        sha1: "ef2d127de37b942baad06145e54b0c619a1f2232",
      },
    ];
    for (const s of samples) {
      const parsed = parseFileName(s.fileName);
      rows.push({
        id: nextId++,
        fileName: s.fileName,
        size: s.size,
        pages: s.pages,
        sha1: s.sha1,
        docType: parsed.docType,
        title: parsed.title,
        norm: parsed.norm,
        numDate: parsed.numDate,
        isDuplicate: false,
        dupOfId: null,
      });
    }
    progressEl.textContent = "Загружена демо-пачка из 6 файлов (включая 1 точный дубль SHA-1).";
    render();
  }

  function withAccess(actionKey, fn) {
    if (window.TechnoPortAuth && typeof window.TechnoPortAuth.requireAccess === "function") {
      window.TechnoPortAuth.requireAccess(actionKey, fn);
    } else {
      fn();
    }
  }

  function csvCell(val) {
    const s = String(val == null ? "" : val).replace(/"/g, '""');
    return `"${s}"`;
  }

  function doExportCsv() {
    if (!rows.length) {
      progressEl.textContent = "Нет строк для выгрузки — добавьте файлы или демо-пачку.";
      return;
    }
    recomputeDuplicates();
    const list = getFilteredRows();
    const header = [
      "№",
      "Файл",
      "Размер (байт)",
      "Страниц",
      "Тип документа",
      "Наименование / материал",
      "ГОСТ / ТУ / СП",
      "№ и дата",
      "Статус",
      "SHA-1",
    ];
    const lines = [header.map(csvCell).join(";")];
    list.forEach((r, idx) => {
      lines.push(
        [
          idx + 1,
          r.fileName,
          r.size,
          r.pages,
          r.docType,
          r.title,
          r.norm,
          r.numDate,
          r.isDuplicate ? "Дубль SHA-1" : "Уникальный",
          r.sha1,
        ]
          .map(csvCell)
          .join(";")
      );
    });
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "reestr-vk-technoport.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    progressEl.textContent = `Выгружено строк в CSV (Excel): ${list.length}.`;
  }

  function doExportPdf() {
    if (!rows.length) {
      progressEl.textContent = "Нет строк для печати — добавьте файлы или демо-пачку.";
      return;
    }
    recomputeDuplicates();
    const list = getFilteredRows();
    const totalPages = list.reduce((s, r) => s + (Number(r.pages) || 0), 0);
    const dupCount = list.filter((r) => r.isDuplicate).length;
    const today = new Date().toLocaleDateString("ru-RU");
    const trs = list
      .map(
        (r, idx) => `
          <tr style="${r.isDuplicate ? "background:#fffbeb;" : ""}">
            <td style="text-align:center;">${idx + 1}</td>
            <td>${esc(r.docType)}</td>
            <td>${esc(r.title)}</td>
            <td>${esc(r.norm)}</td>
            <td>${esc(r.numDate)}</td>
            <td style="text-align:center;">${esc(r.pages)}</td>
            <td>${esc(r.fileName)}</td>
            <td>${r.isDuplicate ? "Дубль SHA-1" : "Уникальный"}</td>
          </tr>
        `
      )
      .join("");
    const docHtml = `<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><title>Реестр ВК / ИД — TechnoPort</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  body { font-family: Arial, sans-serif; color: #111827; font-size: 11px; margin: 0; }
  h1 { font-size: 16px; margin: 0 0 4px; }
  .meta { color: #475569; margin-bottom: 12px; font-size: 11px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #cbd5e1; padding: 5px 6px; vertical-align: top; word-break: break-word; }
  th { background: #f1f5f9; text-align: left; }
</style></head><body>
  <h1>Реестр входного контроля / исполнительной документации</h1>
  <div class="meta">Дата формирования: ${esc(today)} · Позиций: ${list.length} · Страниц PDF: ${totalPages} · Дублей SHA-1: ${dupCount} · Сформировано в TechnoPort (technoport-pro.ru)</div>
  <table>
    <thead>
      <tr>
        <th>№</th><th>Тип</th><th>Наименование / материал</th><th>ГОСТ / ТУ / СП</th>
        <th>№ и дата</th><th>Стр.</th><th>Файл</th><th>Статус</th>
      </tr>
    </thead>
    <tbody>${trs}</tbody>
  </table>
</body></html>`;
    const win = window.open("", "_blank");
    if (!win) {
      progressEl.textContent = "Разрешите всплывающие окна в браузере для печати PDF.";
      return;
    }
    win.document.open();
    win.document.write(docHtml);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  }

  // Events
  pickBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    fileInput.click();
  });
  dropzone.addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener("change", () => {
    addFiles(fileInput.files);
    fileInput.value = "";
  });
  ["dragenter", "dragover"].forEach((ev) => {
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.add("is-dragover");
    });
  });
  ["dragleave", "drop"].forEach((ev) => {
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.remove("is-dragover");
    });
  });
  dropzone.addEventListener("drop", (e) => {
    if (e.dataTransfer && e.dataTransfer.files) {
      addFiles(e.dataTransfer.files);
    }
  });

  demoBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    loadDemo();
  });
  clearBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    rows = [];
    progressEl.textContent = "Список очищен.";
    render();
  });
  searchInput.addEventListener("input", render);
  filterSelect.addEventListener("change", render);
  dedupBtn.addEventListener("click", () => {
    recomputeDuplicates();
    const before = rows.length;
    rows = rows.filter((r) => !r.isDuplicate);
    const removed = before - rows.length;
    progressEl.textContent = removed ? `Удалено дублей: ${removed}.` : "Дублей SHA-1 не найдено.";
    render();
  });
  exportCsvBtn.addEventListener("click", () => withAccess("reestr_vk_export", doExportCsv));
  exportPdfBtn.addEventListener("click", () => withAccess("reestr_vk_export", doExportPdf));

  tbody.addEventListener("input", (e) => {
    const target = e.target;
    const field = target.getAttribute("data-field");
    if (!field) return;
    const tr = target.closest("tr");
    if (!tr) return;
    const id = Number(tr.getAttribute("data-id"));
    const row = rows.find((r) => r.id === id);
    if (row) row[field] = target.value;
  });
  tbody.addEventListener("change", (e) => {
    const target = e.target;
    const field = target.getAttribute("data-field");
    if (!field) return;
    const tr = target.closest("tr");
    if (!tr) return;
    const id = Number(tr.getAttribute("data-id"));
    const row = rows.find((r) => r.id === id);
    if (row) row[field] = target.value;
  });
  tbody.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action='delete']");
    if (!btn) return;
    const tr = btn.closest("tr");
    if (!tr) return;
    const id = Number(tr.getAttribute("data-id"));
    rows = rows.filter((r) => r.id !== id);
    render();
  });

  render();
})();

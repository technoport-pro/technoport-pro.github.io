/* Инженерные калькуляторы ОВиК — TechnoPort (без внешних зависимостей) */
(function () {
  "use strict";

  const STORAGE_KEY = "technoport_ovik_spec_v1";
  const METRIKA_ID = 115817422;

  function reachGoal(goal, params) {
    try {
      if (typeof window.ym === "function") {
        window.ym(METRIKA_ID, "reachGoal", goal, params || {});
      }
    } catch {
      /* ignore analytics errors */
    }
  }
  const SHEET_AREA_M2 = 1.25 * 2.5; // Стандартный лист 1250x2500 мм = 3.125 м²
  const STEEL_DENSITY = 7.85; // кг на м² при толщине 1 мм

  const STD_ROUND_D = [100, 125, 160, 200, 250, 315, 355, 400, 450, 500, 560, 630, 710, 800, 900, 1000, 1120, 1250];
  const STD_RECT_SIZES = [
    [150, 100], [200, 100], [200, 150], [250, 150], [250, 200],
    [300, 150], [300, 200], [300, 250], [350, 200], [400, 200],
    [400, 250], [400, 300], [500, 250], [500, 300], [500, 400],
    [600, 300], [600, 400], [600, 500], [700, 400], [800, 400],
    [800, 500], [1000, 500], [1000, 600], [1200, 600], [1200, 800],
  ];

  const INSUL_MATERIALS = {
    kflex: { name: "K-Flex ST / Air (каучук)", rollArea: 10, tapePerM2: 0.9, gluePerM2: 0.3 },
    penofol: { name: "Пенофол / ППЭ фольг.", rollArea: 15, tapePerM2: 1.0, gluePerM2: 0.0 },
    lamella: { name: "Ламельный базальтовый мат", rollArea: 6, tapePerM2: 0.9, gluePerM2: 0.25 },
    wool: { name: "Минвата фольг. рулонная", rollArea: 12, tapePerM2: 0.85, gluePerM2: 0.0 },
  };

  const FIRE_SYSTEMS = {
    mbor: {
      name: "Базальтовый мат (МБОР / Огневент / ET-Vent) + клей",
      rollArea: 10,
      tapePerM2: 0.8,
      pinsPerM2: 0,
      byEI: {
        30: { thick: "5 мм", aux: 0.9 },
        45: { thick: "5 мм", aux: 1.0 },
        60: { thick: "8 мм", aux: 1.2 },
        90: { thick: "13 мм", aux: 1.4 },
        120: { thick: "16 мм", aux: 1.6 },
        150: { thick: "20 мм", aux: 1.9 },
        180: { thick: "25 мм", aux: 2.2 },
      },
      auxLabel: "Клей огнезащитный",
      hint: "Фольгированный базальтовый мат на огнезащитном клее. Подходит для большинства систем ОВиК и дымоудаления.",
    },
    conlit: {
      name: "Конструктивная плита/мат (Conlit / Wired Mat) + шпильки",
      rollArea: 6,
      tapePerM2: 0.9,
      pinsPerM2: 9,
      byEI: {
        30: { thick: "25 мм", aux: 0.0 },
        45: { thick: "30 мм", aux: 0.0 },
        60: { thick: "40 мм", aux: 0.0 },
        90: { thick: "50 мм", aux: 0.0 },
        120: { thick: "60 мм", aux: 0.0 },
        150: { thick: "80 мм", aux: 0.0 },
        180: { thick: "100 мм", aux: 0.0 },
      },
      auxLabel: "Приварные шпильки",
      hint: "Плитный/прошивной конструктивный способ без мокрого клея — крепление на приварные шпильки (шаг ~300–350 мм) + скотч.",
    },
    mastic: {
      name: "Огнезащитная обмазка / мастика",
      rollArea: 0,
      tapePerM2: 0,
      pinsPerM2: 0,
      byEI: {
        30: { thick: "0.8 мм", aux: 1.4 },
        45: { thick: "1.1 мм", aux: 1.9 },
        60: { thick: "1.5 мм", aux: 2.5 },
        90: { thick: "2.2 мм", aux: 3.6 },
        120: { thick: "3.0 мм", aux: 4.8 },
        150: { thick: "3.8 мм", aux: 6.1 },
        180: { thick: "4.6 мм", aux: 7.4 },
      },
      auxLabel: "Расход мастики",
      hint: "Покрытие кистью/аппаратом без рулонных материалов. Отлично подходит для сложных фасонных участков.",
    },
  };

  const PIPE_CATALOG = {
    steel: {
      label: "Сталь ВГП / ЭСП",
      items: [
        { name: "Ду 15 (21.3×2.8 мм)", od: 21.3, id: 15.7 },
        { name: "Ду 20 (26.8×2.8 мм)", od: 26.8, id: 21.2 },
        { name: "Ду 25 (33.5×3.2 мм)", od: 33.5, id: 27.1 },
        { name: "Ду 32 (42.3×3.2 мм)", od: 42.3, id: 35.9 },
        { name: "Ду 40 (48.0×3.5 мм)", od: 48.0, id: 41.0 },
        { name: "Ду 50 (60.0×3.5 мм)", od: 60.0, id: 53.0 },
        { name: "Ду 65 (75.5×4.0 мм)", od: 75.5, id: 67.5 },
        { name: "Ду 80 (88.5×4.0 мм)", od: 88.5, id: 80.5 },
        { name: "Ду 100 (108×4.0 мм)", od: 108.0, id: 100.0 },
        { name: "Ду 125 (133×4.0 мм)", od: 133.0, id: 125.0 },
        { name: "Ду 150 (159×4.5 мм)", od: 159.0, id: 150.0 },
        { name: "Ду 200 (219×6.0 мм)", od: 219.0, id: 207.0 },
      ],
    },
    copper: {
      label: "Медь (кондиционеры)",
      items: [
        { name: '1/4" (6.35×0.8 мм)', od: 6.35, id: 4.75 },
        { name: '3/8" (9.52×0.8 мм)', od: 9.52, id: 7.92 },
        { name: '1/2" (12.7×0.8 мм)', od: 12.7, id: 11.1 },
        { name: '5/8" (15.88×1.0 мм)', od: 15.88, id: 13.88 },
        { name: '3/4" (19.05×1.0 мм)', od: 19.05, id: 17.05 },
        { name: '7/8" (22.23×1.0 мм)', od: 22.23, id: 20.23 },
        { name: '1 1/8" (28.58×1.2 мм)', od: 28.58, id: 26.18 },
        { name: '1 3/8" (34.93×1.2 мм)', od: 34.93, id: 32.53 },
      ],
    },
    ppr: {
      label: "ППР (полипропилен)",
      items: [
        { name: "ППР Ø20 PN20 (20×3.4)", od: 20.0, id: 13.2 },
        { name: "ППР Ø25 PN20 (25×4.2)", od: 25.0, id: 16.6 },
        { name: "ППР Ø32 PN20 (32×5.4)", od: 32.0, id: 21.2 },
        { name: "ППР Ø40 PN20 (40×6.7)", od: 40.0, id: 26.6 },
        { name: "ППР Ø50 PN20 (50×8.3)", od: 50.0, id: 33.4 },
        { name: "ППР Ø63 PN20 (63×10.5)", od: 63.0, id: 42.0 },
        { name: "ППР Ø75 PN20 (75×12.5)", od: 75.0, id: 50.0 },
        { name: "ППР Ø90 PN20 (90×15.0)", od: 90.0, id: 60.0 },
        { name: "ППР Ø110 PN20 (110×18.3)", od: 110.0, id: 73.4 },
      ],
    },
    pex: {
      label: "PEX / металлопластик",
      items: [
        { name: "PEX 16×2.2 мм", od: 16.0, id: 11.6 },
        { name: "PEX 20×2.8 мм", od: 20.0, id: 14.4 },
        { name: "PEX 25×3.5 мм", od: 25.0, id: 18.0 },
        { name: "PEX 32×4.4 мм", od: 32.0, id: 23.2 },
        { name: "PEX 40×5.5 мм", od: 40.0, id: 29.0 },
        { name: "PEX 50×6.9 мм", od: 50.0, id: 36.2 },
        { name: "PEX 63×8.6 мм", od: 63.0, id: 45.8 },
      ],
    },
  };

  // Описание фасонных частей (прямоугольные)
  const RECT_SHAPES = {
    straight: {
      label: "Прямой участок",
      fields: [
        { id: "a", label: "Ширина A, мм", val: 400 },
        { id: "b", label: "Высота B, мм", val: 250 },
        { id: "l", label: "Длина L, мм", val: 1250 },
      ],
      calc(v) {
        const A = v.a / 1000, B = v.b / 1000, L = v.l / 1000;
        return {
          area: 2 * (A + B) * L,
          maxDim: Math.max(v.a, v.b),
          flangeM: 2 * 2 * (A + B),
          desc: `${v.a}×${v.b} мм, L=${v.l} мм`,
          formula: "S = 2 × (A + B) × L",
        };
      },
    },
    bend: {
      label: "Отвод",
      fields: [
        { id: "a", label: "Ширина A (в плоскости изг.), мм", val: 400 },
        { id: "b", label: "Высота B, мм", val: 250 },
        { id: "r", label: "Внутр. радиус R, мм", val: 150 },
        { id: "ang", label: "Угол α, град", val: 90 },
      ],
      calc(v) {
        const A = v.a / 1000, B = v.b / 1000, R = v.r / 1000;
        const rad = (Math.min(180, Math.max(1, v.ang)) * Math.PI) / 180;
        const lAvg = (R + A / 2) * rad;
        return {
          area: 2 * (A + B) * lAvg,
          maxDim: Math.max(v.a, v.b),
          flangeM: 2 * 2 * (A + B),
          desc: `${v.a}×${v.b} мм, R=${v.r}, ${v.ang}°`,
          formula: "S = 2 × (A + B) × (R + A/2) × α",
        };
      },
    },
    trans_rr: {
      label: "Переход □→□",
      fields: [
        { id: "a1", label: "A₁, мм", val: 500 },
        { id: "b1", label: "B₁, мм", val: 300 },
        { id: "a2", label: "A₂, мм", val: 300 },
        { id: "b2", label: "B₂, мм", val: 200 },
        { id: "l", label: "Длина L, мм", val: 400 },
      ],
      calc(v) {
        const A1 = v.a1 / 1000, B1 = v.b1 / 1000;
        const A2 = v.a2 / 1000, B2 = v.b2 / 1000;
        const L = v.l / 1000;
        const sA = Math.hypot(L, (B1 - B2) / 2);
        const sB = Math.hypot(L, (A1 - A2) / 2);
        return {
          area: (A1 + A2) * sA + (B1 + B2) * sB,
          maxDim: Math.max(v.a1, v.b1, v.a2, v.b2),
          flangeM: 2 * (A1 + B1) + 2 * (A2 + B2),
          desc: `${v.a1}×${v.b1} → ${v.a2}×${v.b2}, L=${v.l} мм`,
          formula: "S = (A₁+A₂)·sₐ + (B₁+B₂)·sᵦ",
        };
      },
    },
    trans_rc: {
      label: "Переход □→○",
      fields: [
        { id: "a", label: "Ширина A, мм", val: 400 },
        { id: "b", label: "Высота B, мм", val: 250 },
        { id: "d", label: "Диаметр ØD, мм", val: 250 },
        { id: "l", label: "Длина L, мм", val: 350 },
      ],
      calc(v) {
        const A = v.a / 1000, B = v.b / 1000, D = v.d / 1000, L = v.l / 1000;
        const p1 = 2 * (A + B), p2 = Math.PI * D;
        const dEq = (p1 + p2) / (2 * Math.PI);
        const slant = Math.hypot(L, Math.abs(Math.sqrt(A * B) - D) / 2);
        return {
          area: ((p1 + p2) / 2) * slant + 0.04 * (A + B) * (dEq > 0 ? 1 : 0),
          maxDim: Math.max(v.a, v.b, v.d),
          flangeM: p1,
          desc: `${v.a}×${v.b} → Ø${v.d}, L=${v.l} мм`,
          formula: "S ≈ ((P□ + P○) / 2) × образующая + отбортовка",
        };
      },
    },
    tee: {
      label: "Тройник",
      fields: [
        { id: "a", label: "Осн. A, мм", val: 400 },
        { id: "b", label: "Осн. B, мм", val: 250 },
        { id: "l", label: "Длина осн. L, мм", val: 500 },
        { id: "a1", label: "Отвод A₁, мм", val: 250 },
        { id: "b1", label: "Отвод B₁, мм", val: 200 },
        { id: "l1", label: "Вылет отв. L₁, мм", val: 150 },
      ],
      calc(v) {
        const A = v.a / 1000, B = v.b / 1000, L = v.l / 1000;
        const A1 = v.a1 / 1000, B1 = v.b1 / 1000, L1 = v.l1 / 1000;
        const mainArea = 2 * (A + B) * L;
        const branchArea = 2 * (A1 + B1) * L1;
        return {
          area: Math.max(0.01, mainArea + branchArea - A1 * B1),
          maxDim: Math.max(v.a, v.b, v.a1, v.b1),
          flangeM: 4 * (A + B) + 2 * (A1 + B1),
          desc: `${v.a}×${v.b} (L=${v.l}) + ${v.a1}×${v.b1} (L₁=${v.l1})`,
          formula: "S = 2(A+B)L + 2(A₁+B₁)L₁ − A₁·B₁",
        };
      },
    },
    tap: {
      label: "Врезка",
      fields: [
        { id: "a", label: "Ширина A, мм", val: 250 },
        { id: "b", label: "Высота B, мм", val: 200 },
        { id: "l", label: "Длина L, мм", val: 150 },
      ],
      calc(v) {
        const A = v.a / 1000, B = v.b / 1000, L = v.l / 1000;
        return {
          area: 2 * (A + B) * (L + 0.05),
          maxDim: Math.max(v.a, v.b),
          flangeM: 2 * (A + B),
          desc: `${v.a}×${v.b} мм, L=${v.l} мм`,
          formula: "S = 2 × (A + B) × (L + отбортовка 50 мм)",
        };
      },
    },
    offset: {
      label: "Утка",
      fields: [
        { id: "a", label: "Ширина A, мм", val: 400 },
        { id: "b", label: "Высота B, мм", val: 250 },
        { id: "l", label: "Длина L, мм", val: 600 },
        { id: "e", label: "Смещение E, мм", val: 200 },
      ],
      calc(v) {
        const A = v.a / 1000, B = v.b / 1000, L = v.l / 1000, E = v.e / 1000;
        const axis = Math.hypot(L, E);
        return {
          area: 2 * (A + B) * axis,
          maxDim: Math.max(v.a, v.b),
          flangeM: 4 * (A + B),
          desc: `${v.a}×${v.b} мм, L=${v.l}, E=${v.e} мм`,
          formula: "S = 2 × (A + B) × √(L² + E²)",
        };
      },
    },
    cap: {
      label: "Заглушка",
      fields: [
        { id: "a", label: "Ширина A, мм", val: 400 },
        { id: "b", label: "Высота B, мм", val: 250 },
      ],
      calc(v) {
        const A = v.a / 1000, B = v.b / 1000;
        return {
          area: A * B + 2 * (A + B) * 0.04,
          maxDim: Math.max(v.a, v.b),
          flangeM: 2 * (A + B),
          desc: `${v.a}×${v.b} мм`,
          formula: "S = A × B + бортик 40 мм",
        };
      },
    },
  };

  // Описание фасонных частей (круглые)
  const ROUND_SHAPES = {
    straight: {
      label: "Прямой участок",
      fields: [
        { id: "d", label: "Диаметр ØD, мм", val: 250 },
        { id: "l", label: "Длина L, мм", val: 3000 },
      ],
      calc(v) {
        const D = v.d / 1000, L = v.l / 1000;
        return {
          area: Math.PI * D * L,
          maxDim: v.d,
          perim: Math.PI * D,
          desc: `Ø${v.d} мм, L=${v.l} мм`,
          formula: "S = π × D × L",
        };
      },
    },
    bend: {
      label: "Отвод",
      fields: [
        { id: "d", label: "Диаметр ØD, мм", val: 250 },
        { id: "r", label: "Радиус R (по оси), мм", val: 250 },
        { id: "ang", label: "Угол α, град", val: 90 },
      ],
      calc(v) {
        const D = v.d / 1000, R = v.r / 1000;
        const rad = (Math.min(180, Math.max(1, v.ang)) * Math.PI) / 180;
        return {
          area: Math.PI * D * R * rad,
          maxDim: v.d,
          perim: Math.PI * D,
          desc: `Ø${v.d} мм, R=${v.r}, ${v.ang}°`,
          formula: "S = π × D × R × α",
        };
      },
    },
    trans: {
      label: "Переход",
      fields: [
        { id: "d1", label: "Диаметр ØD₁, мм", val: 315 },
        { id: "d2", label: "Диаметр ØD₂, мм", val: 200 },
        { id: "l", label: "Длина L, мм", val: 300 },
      ],
      calc(v) {
        const D1 = v.d1 / 1000, D2 = v.d2 / 1000, L = v.l / 1000;
        const slant = Math.hypot(L, (D1 - D2) / 2);
        return {
          area: (Math.PI * (D1 + D2) / 2) * slant + Math.PI * (D1 + D2) * 0.04,
          maxDim: Math.max(v.d1, v.d2),
          perim: Math.PI * D1,
          desc: `Ø${v.d1} → Ø${v.d2}, L=${v.l} мм`,
          formula: "S = π·(D₁+D₂)/2 · s + шейки",
        };
      },
    },
    tee: {
      label: "Тройник",
      fields: [
        { id: "d", label: "Основной ØD, мм", val: 250 },
        { id: "l", label: "Длина осн. L, мм", val: 400 },
        { id: "d1", label: "Ответвление ØD₁, мм", val: 160 },
        { id: "l1", label: "Вылет отв. L₁, мм", val: 120 },
      ],
      calc(v) {
        const D = v.d / 1000, L = v.l / 1000, D1 = v.d1 / 1000, L1 = v.l1 / 1000;
        const area = Math.PI * D * L + Math.PI * D1 * L1 - (Math.PI * D1 * D1) / 4;
        return {
          area: Math.max(0.01, area),
          maxDim: Math.max(v.d, v.d1),
          perim: Math.PI * D,
          desc: `Ø${v.d} (L=${v.l}) + Ø${v.d1} (L₁=${v.l1})`,
          formula: "S = π·D·L + π·D₁·L₁ − π·D₁²/4",
        };
      },
    },
    tap: {
      label: "Врезка",
      fields: [
        { id: "d", label: "Диаметр ØD, мм", val: 160 },
        { id: "l", label: "Длина L, мм", val: 120 },
      ],
      calc(v) {
        const D = v.d / 1000, L = v.l / 1000;
        return {
          area: Math.PI * D * (L + 0.045),
          maxDim: v.d,
          perim: Math.PI * D,
          desc: `Ø${v.d} мм, L=${v.l} мм`,
          formula: "S = π × D × (L + отбортовка 45 мм)",
        };
      },
    },
    cap: {
      label: "Заглушка",
      fields: [
        { id: "d", label: "Диаметр ØD, мм", val: 250 },
      ],
      calc(v) {
        const D = v.d / 1000;
        return {
          area: (Math.PI * D * D) / 4 + Math.PI * D * 0.04,
          maxDim: v.d,
          perim: Math.PI * D,
          desc: `Ø${v.d} мм`,
          formula: "S = π·D²/4 + бортик 40 мм",
        };
      },
    },
    nipple: {
      label: "Ниппель / муфта",
      fields: [
        { id: "d", label: "Диаметр ØD, мм", val: 250 },
        { id: "l", label: "Длина L, мм", val: 100 },
      ],
      calc(v) {
        const D = v.d / 1000, L = v.l / 1000;
        return {
          area: Math.PI * D * L,
          maxDim: v.d,
          perim: Math.PI * D,
          desc: `Ø${v.d} мм, L=${v.l} мм`,
          formula: "S = π × D × L",
        };
      },
    },
    umbrella: {
      label: "Зонт",
      fields: [
        { id: "d", label: "Диаметр трубы ØD, мм", val: 250 },
        { id: "dk", label: "Диаметр зонта ØDк, мм", val: 450 },
        { id: "h", label: "Высота конуса H, мм", val: 180 },
      ],
      calc(v) {
        const D = v.d / 1000, Dk = v.dk / 1000, H = v.h / 1000;
        const slant = Math.hypot(Dk / 2, H);
        return {
          area: Math.PI * (Dk / 2) * slant + Math.PI * D * 0.1,
          maxDim: Math.max(v.d, v.dk),
          perim: Math.PI * D,
          desc: `Ø${v.d} / колпак Ø${v.dk}, H=${v.h} мм`,
          formula: "S = π·(Dк/2)·s + шейка 100 мм",
        };
      },
    },
  };

  // Подбор толщины стали по СП 60.13330 (класс герметичности А/Б, не дымоудаление)
  function steelThicknessSP60(maxDimMm, isRound) {
    if (isRound) {
      if (maxDimMm <= 200) return 0.5;
      if (maxDimMm <= 450) return 0.6;
      if (maxDimMm <= 800) return 0.7;
      if (maxDimMm <= 1250) return 1.0;
      if (maxDimMm <= 1600) return 1.2;
      return 1.4;
    }
    if (maxDimMm <= 250) return 0.5;
    if (maxDimMm <= 1000) return 0.7;
    if (maxDimMm <= 2000) return 0.9;
    return 1.2;
  }

  // SVG-схемы изделий (чистые векторные иллюстрации, без CDN)
  function renderShapeSvg(group, shape) {
    const stroke = "#0284c7";
    const fill = "#e0f2fe";
    const dim = "#334155";
    if (group === "rect") {
      switch (shape) {
        case "straight":
          return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
            <polygon points="22,38 118,22 156,42 60,58" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <polygon points="22,38 60,58 60,96 22,76" fill="#bae6fd" stroke="${stroke}" stroke-width="2"/>
            <polygon points="60,58 156,42 156,80 60,96" fill="#f0f9ff" stroke="${stroke}" stroke-width="2"/>
            <text x="16" y="106" font-size="11" fill="${dim}" font-weight="700">A×B</text>
            <text x="112" y="106" font-size="11" fill="${dim}" font-weight="700">L</text>
          </svg>`;
        case "bend":
          return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
            <path d="M28,96 L28,60 Q28,22 66,22 L144,22 L144,62 L76,62 Q68,62 68,70 L68,96 Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <text x="40" y="112" font-size="11" fill="${dim}" font-weight="700">A×B</text>
            <text x="86" y="47" font-size="11" fill="${dim}" font-weight="700">R, α°</text>
          </svg>`;
        case "trans_rr":
          return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
            <polygon points="22,22 54,22 54,96 22,96" fill="#bae6fd" stroke="${stroke}" stroke-width="2"/>
            <polygon points="54,22 146,42 146,76 54,96" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <text x="18" y="113" font-size="10.5" fill="${dim}" font-weight="700">A₁×B₁</text>
            <text x="122" y="95" font-size="10.5" fill="${dim}" font-weight="700">A₂×B₂</text>
            <text x="95" y="113" font-size="11" fill="${dim}" font-weight="700">L</text>
          </svg>`;
        case "trans_rc":
          return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
            <polygon points="22,24 54,24 54,94 22,94" fill="#bae6fd" stroke="${stroke}" stroke-width="2"/>
            <polygon points="54,24 140,40 140,78 54,94" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <ellipse cx="140" cy="59" rx="12" ry="19" fill="#f0f9ff" stroke="${stroke}" stroke-width="2"/>
            <text x="20" y="112" font-size="10.5" fill="${dim}" font-weight="700">A×B</text>
            <text x="126" y="112" font-size="10.5" fill="${dim}" font-weight="700">ØD</text>
          </svg>`;
        case "tee":
          return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
            <rect x="20" y="52" width="140" height="40" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <rect x="68" y="18" width="44" height="34" fill="#bae6fd" stroke="${stroke}" stroke-width="2"/>
            <text x="80" y="13" font-size="10.5" fill="${dim}" font-weight="700">A₁×B₁</text>
            <text x="72" y="110" font-size="10.5" fill="${dim}" font-weight="700">A×B, L</text>
          </svg>`;
        case "tap":
          return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
            <rect x="52" y="28" width="76" height="58" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <path d="M40,86 L140,86" stroke="${stroke}" stroke-width="3"/>
            <path d="M46,80 L52,86 M134,80 L128,86" stroke="${stroke}" stroke-width="2"/>
            <text x="74" y="61" font-size="11" fill="${dim}" font-weight="700">A×B</text>
            <text x="136" y="61" font-size="11" fill="${dim}" font-weight="700">L</text>
          </svg>`;
        case "offset":
          return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
            <path d="M18,74 L56,74 L108,34 L162,34 L162,64 L118,64 L66,104 L18,104 Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <text x="82" y="26" font-size="11" fill="${dim}" font-weight="700">E</text>
            <text x="84" y="116" font-size="11" fill="${dim}" font-weight="700">L</text>
          </svg>`;
        default:
          return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
            <rect x="44" y="26" width="92" height="62" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <rect x="52" y="34" width="76" height="46" fill="#bae6fd" stroke="${stroke}" stroke-dasharray="4 3" stroke-width="1.5"/>
            <text x="76" y="62" font-size="12" fill="${dim}" font-weight="700">A×B</text>
          </svg>`;
      }
    }
    if (group === "round") {
      switch (shape) {
        case "straight":
        case "nipple":
          return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
            <rect x="34" y="30" width="112" height="58" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <ellipse cx="34" cy="59" rx="14" ry="29" fill="#bae6fd" stroke="${stroke}" stroke-width="2"/>
            <ellipse cx="146" cy="59" rx="14" ry="29" fill="#f0f9ff" stroke="${stroke}" stroke-width="2"/>
            <text x="22" y="108" font-size="11" fill="${dim}" font-weight="700">ØD</text>
            <text x="86" y="108" font-size="11" fill="${dim}" font-weight="700">L</text>
          </svg>`;
        case "bend":
          return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
            <path d="M36,96 L36,64 Q36,24 76,24 L144,24 L144,64 L82,64 Q76,64 76,70 L76,96 Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <ellipse cx="56" cy="96" rx="20" ry="7" fill="#bae6fd" stroke="${stroke}" stroke-width="2"/>
            <text x="90" y="48" font-size="11" fill="${dim}" font-weight="700">R, α°</text>
          </svg>`;
        case "trans":
          return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
            <polygon points="36,24 144,40 144,80 36,96" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <ellipse cx="36" cy="60" rx="12" ry="36" fill="#bae6fd" stroke="${stroke}" stroke-width="2"/>
            <ellipse cx="144" cy="60" rx="9" ry="20" fill="#f0f9ff" stroke="${stroke}" stroke-width="2"/>
            <text x="24" y="114" font-size="11" fill="${dim}" font-weight="700">ØD₁</text>
            <text x="130" y="114" font-size="11" fill="${dim}" font-weight="700">ØD₂</text>
          </svg>`;
        case "tee":
          return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
            <rect x="24" y="54" width="132" height="38" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <rect x="70" y="20" width="40" height="34" fill="#bae6fd" stroke="${stroke}" stroke-width="2"/>
            <ellipse cx="90" cy="20" rx="20" ry="6" fill="#f0f9ff" stroke="${stroke}" stroke-width="2"/>
            <text x="72" y="112" font-size="11" fill="${dim}" font-weight="700">ØD, L</text>
          </svg>`;
        case "tap":
          return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
            <rect x="62" y="24" width="56" height="60" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <ellipse cx="90" cy="24" rx="28" ry="8" fill="#f0f9ff" stroke="${stroke}" stroke-width="2"/>
            <path d="M44,84 Q90,94 136,84" fill="none" stroke="${stroke}" stroke-width="3"/>
            <text x="76" y="60" font-size="11" fill="${dim}" font-weight="700">ØD</text>
          </svg>`;
        case "umbrella":
          return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
            <polygon points="90,14 26,60 154,60" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <rect x="68" y="68" width="44" height="36" fill="#bae6fd" stroke="${stroke}" stroke-width="2"/>
            <line x1="72" y1="60" x2="72" y2="68" stroke="${dim}" stroke-width="2"/>
            <line x1="108" y1="60" x2="108" y2="68" stroke="${dim}" stroke-width="2"/>
            <text x="76" y="116" font-size="11" fill="${dim}" font-weight="700">ØD / ØDк</text>
          </svg>`;
        default:
          return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
            <circle cx="90" cy="58" r="36" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <circle cx="90" cy="58" r="28" fill="#bae6fd" stroke="${stroke}" stroke-dasharray="4 3" stroke-width="1.5"/>
            <text x="78" y="62" font-size="12" fill="${dim}" font-weight="700">ØD</text>
          </svg>`;
      }
    }
    if (group === "insul") {
      if (shape === "round") {
        return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
          <circle cx="90" cy="58" r="42" fill="#d1fae5" stroke="#059669" stroke-width="2"/>
          <circle cx="90" cy="58" r="28" fill="#f8fafc" stroke="#0284c7" stroke-width="2"/>
          <text x="76" y="62" font-size="11" fill="${dim}" font-weight="700">ØD</text>
          <text x="84" y="29" font-size="11" fill="#065f46" font-weight="700">δ</text>
        </svg>`;
      }
      return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
        <rect x="34" y="20" width="112" height="76" rx="10" fill="#d1fae5" stroke="#059669" stroke-width="2"/>
        <rect x="48" y="34" width="84" height="48" fill="#f8fafc" stroke="#0284c7" stroke-width="2"/>
        <text x="74" y="62" font-size="11" fill="${dim}" font-weight="700">A×B</text>
        <text x="136" y="62" font-size="11" fill="#065f46" font-weight="700">δ</text>
      </svg>`;
    }
    if (group === "fire") {
      return `<svg width="68" height="58" viewBox="0 0 68 58" xmlns="http://www.w3.org/2000/svg">
        <rect x="6" y="8" width="56" height="42" rx="6" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
        <rect x="14" y="16" width="40" height="26" fill="#fff" stroke="#0284c7" stroke-width="1.8"/>
        <text x="20" y="33" font-size="10.5" fill="#92400e" font-weight="800">EI</text>
      </svg>`;
    }
    return `<svg width="176" height="120" viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg">
      <circle cx="90" cy="58" r="40" fill="#d1fae5" stroke="#059669" stroke-width="1.8" stroke-dasharray="4 3"/>
      <circle cx="90" cy="58" r="28" fill="#cbd5e1" stroke="#334155" stroke-width="2"/>
      <circle cx="90" cy="58" r="21" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.5"/>
      <text x="76" y="62" font-size="10.5" fill="#0f172a" font-weight="700">Dвн</text>
      <text x="131" y="62" font-size="10.5" fill="#065f46" font-weight="700">δ</text>
    </svg>`;
  }

  // Состояние приложения
  const state = {
    rectShape: "straight",
    roundShape: "straight",
    insulMode: "rect",
    fireEI: 60,
    pipeMat: "steel",
    spec: loadSpec(),
  };

  let lastRectCalc = null;
  let lastRoundCalc = null;
  let lastInsulCalc = null;
  let lastFireCalc = null;
  let lastPipeCalc = null;

  function loadSpec() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveSpec() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.spec));
    } catch {
      /* ignore quota errors */
    }
  }

  function $(id) {
    return document.getElementById(id);
  }

  function num(val, fallback = 0) {
    const n = Number(String(val ?? "").replace(",", "."));
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  }

  function fmt(n, d = 2) {
    return Number(n || 0).toFixed(d);
  }

  function fmtRub(n) {
    return n > 0 ? Math.round(n).toLocaleString("ru-RU") + " ₽" : "—";
  }

  let toastTimer = null;
  function showToast(text) {
    const el = $("toast");
    if (!el) return;
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
  }

  // Переключение верхних вкладок
  function activateTab(tabId) {
    document.querySelectorAll(".calc-tab").forEach((btn) => {
      const active = btn.dataset.tab === tabId;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.querySelectorAll(".calc-pane").forEach((pane) => {
      pane.classList.toggle("active", pane.id === `pane-${tabId}`);
    });
  }

  document.querySelectorAll(".calc-tab").forEach((btn) => {
    btn.addEventListener("click", () => activateTab(btn.dataset.tab));
  });

  // Универсальный рендер чипов и полей для прямоугольных и круглых воздуховодов
  function buildShapePills(containerId, shapes, activeKey, onPick) {
    const box = $(containerId);
    box.innerHTML = "";
    Object.entries(shapes).forEach(([key, def]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "shape-pill" + (key === activeKey ? " active" : "");
      b.textContent = def.label;
      b.addEventListener("click", () => onPick(key));
      box.appendChild(b);
    });
  }

  function buildParamFields(containerId, fields, prefix, onInput) {
    const box = $(containerId);
    box.innerHTML = "";
    fields.forEach((f) => {
      const wrap = document.createElement("div");
      wrap.className = "eng-field";
      wrap.innerHTML = `
        <label for="${prefix}-${f.id}">${f.label}</label>
        <input id="${prefix}-${f.id}" type="number" min="1" step="1" value="${f.val}">
      `;
      wrap.querySelector("input").addEventListener("input", onInput);
      box.appendChild(wrap);
    });
  }

  function readParams(fields, prefix) {
    const out = {};
    fields.forEach((f) => {
      out[f.id] = Math.max(1, num($(prefix + "-" + f.id)?.value, f.val));
    });
    return out;
  }

  // ---- TAB 1: Прямоугольный ----
  function renderRectUI() {
    buildShapePills("rect-shapes", RECT_SHAPES, state.rectShape, (k) => {
      state.rectShape = k;
      renderRectUI();
    });
    const def = RECT_SHAPES[state.rectShape];
    buildParamFields("rect-params", def.fields, "rp", recalcRect);
    $("rect-svg").innerHTML = renderShapeSvg("rect", state.rectShape);
    $("rect-svg-cap").textContent = def.label;
    recalcRect();
  }

  function recalcRect() {
    const def = RECT_SHAPES[state.rectShape];
    const v = readParams(def.fields, "rp");
    const r = def.calc(v);
    const qty = Math.max(1, Math.round(num($("rect-qty").value, 1)));
    const waste = Math.min(50, num($("rect-waste").value, 10));
    const thickMode = $("rect-thick").value;
    const thick = thickMode === "auto" ? steelThicknessSP60(r.maxDim, false) : Number(thickMode);
    const price = num($("rect-price").value, 0);

    const areaNet = r.area * qty;
    const areaGross = areaNet * (1 + waste / 100);
    const massKg = areaGross * thick * STEEL_DENSITY;
    const sheets = areaGross / SHEET_AREA_M2;
    const cost = price > 0 ? areaGross * price : 0;

    $("rect-res-title").textContent = `${def.label} (прям.)`;
    $("rect-res-thick-tag").textContent =
      thickMode === "auto" ? `${thick.toFixed(1)} мм по СП` : `${thick.toFixed(1)} мм вручную`;
    $("rect-area-net").textContent = `${fmt(areaNet)} м²`;
    $("rect-area-unit").textContent = `${fmt(r.area)} м² / шт`;
    $("rect-waste-lbl").textContent = fmt(waste, 0);
    $("rect-area-gross").textContent = `${fmt(areaGross)} м²`;
    $("rect-mass").textContent = `${fmt(massKg, 1)} кг`;
    $("rect-sheets").textContent = `${fmt(sheets)} листа 1250×2500`;
    $("rect-cost").textContent = fmtRub(cost);
    $("rect-flange").textContent = `Шинорейка ~${fmt(r.flangeM * qty, 1)} м`;
    $("rect-formula-note").textContent = `${r.formula}. Наиб. сторона/Ø: ${r.maxDim} мм → сталь ${thick.toFixed(1)} мм (СП 60.13330).`;

    lastRectCalc = {
      cat: "rect",
      catLabel: "Прямоуг.",
      name: `${def.label} ${r.desc}`,
      note: $("rect-note").value.trim(),
      qty: `${qty} шт`,
      areaNet,
      areaGross,
      massKg,
      sheets,
      insulArea: 0,
      fireArea: 0,
      fireGlueKg: 0,
      pipeLen: 0,
      pipeVol: 0,
      detail: `Сталь ${thick.toFixed(1)} мм, зап. ${waste}%`,
      cost,
    };
  }

  ["rect-qty", "rect-thick", "rect-waste", "rect-price", "rect-note"].forEach((id) => {
    $(id).addEventListener("input", recalcRect);
    $(id).addEventListener("change", recalcRect);
  });
  $("rect-add").addEventListener("click", () => {
    if (lastRectCalc) addSpecItem(lastRectCalc);
  });

  // ---- TAB 2: Круглый ----
  function renderRoundUI() {
    buildShapePills("round-shapes", ROUND_SHAPES, state.roundShape, (k) => {
      state.roundShape = k;
      renderRoundUI();
    });
    const def = ROUND_SHAPES[state.roundShape];
    buildParamFields("round-params", def.fields, "cp", recalcRound);
    $("round-svg").innerHTML = renderShapeSvg("round", state.roundShape);
    $("round-svg-cap").textContent = def.label;
    recalcRound();
  }

  function recalcRound() {
    const def = ROUND_SHAPES[state.roundShape];
    const v = readParams(def.fields, "cp");
    const r = def.calc(v);
    const qty = Math.max(1, Math.round(num($("round-qty").value, 1)));
    const waste = Math.min(50, num($("round-waste").value, 10));
    const thickMode = $("round-thick").value;
    const thick = thickMode === "auto" ? steelThicknessSP60(r.maxDim, true) : Number(thickMode);
    const price = num($("round-price").value, 0);

    const areaNet = r.area * qty;
    const areaGross = areaNet * (1 + waste / 100);
    const massKg = areaGross * thick * STEEL_DENSITY;
    const sheets = areaGross / SHEET_AREA_M2;
    const cost = price > 0 ? areaGross * price : 0;

    $("round-res-title").textContent = `${def.label} (кругл.)`;
    $("round-res-thick-tag").textContent =
      thickMode === "auto" ? `${thick.toFixed(1)} мм по СП` : `${thick.toFixed(1)} мм вручную`;
    $("round-area-net").textContent = `${fmt(areaNet)} м²`;
    $("round-area-unit").textContent = `${fmt(r.area)} м² / шт`;
    $("round-waste-lbl").textContent = fmt(waste, 0);
    $("round-area-gross").textContent = `${fmt(areaGross)} м²`;
    $("round-mass").textContent = `${fmt(massKg, 1)} кг`;
    $("round-sheets").textContent = `${fmt(sheets)} листа 1250×2500`;
    $("round-cost").textContent = fmtRub(cost);
    $("round-perim").textContent = `Периметр ${fmt(r.perim)} м`;
    $("round-formula-note").textContent = `${r.formula}. Наиб. Ø: ${r.maxDim} мм → сталь ${thick.toFixed(1)} мм (СП 60.13330).`;

    lastRoundCalc = {
      cat: "round",
      catLabel: "Круглый",
      name: `${def.label} ${r.desc}`,
      note: $("round-note").value.trim(),
      qty: `${qty} шт`,
      areaNet,
      areaGross,
      massKg,
      sheets,
      insulArea: 0,
      fireArea: 0,
      fireGlueKg: 0,
      pipeLen: 0,
      pipeVol: 0,
      detail: `Сталь ${thick.toFixed(1)} мм, зап. ${waste}%`,
      cost,
    };
  }

  ["round-qty", "round-thick", "round-waste", "round-price", "round-note"].forEach((id) => {
    $(id).addEventListener("input", recalcRound);
    $(id).addEventListener("change", recalcRound);
  });
  $("round-add").addEventListener("click", () => {
    if (lastRoundCalc) addSpecItem(lastRoundCalc);
  });

  // ---- TAB 3: Теплоизоляция ----
  function renderInsulUI() {
    document.querySelectorAll("#insul-modes .shape-pill").forEach((b) => {
      b.classList.toggle("active", b.dataset.mode === state.insulMode);
    });
    const box = $("insul-dim-fields");
    if (state.insulMode === "rect") {
      box.innerHTML = `
        <div class="eng-field"><label for="ins-a">Ширина A, мм</label><input id="ins-a" type="number" min="50" value="400"></div>
        <div class="eng-field"><label for="ins-b">Высота B, мм</label><input id="ins-b" type="number" min="50" value="250"></div>
        <div class="eng-field eng-field-full"><label for="ins-l">Длина L, м</label><input id="ins-l" type="number" min="0.1" step="0.5" value="10"></div>
      `;
      $("insul-svg").innerHTML = renderShapeSvg("insul", "rect");
      $("insul-svg-cap").textContent = "Периметр 2·(A + B + 4·δ)";
    } else if (state.insulMode === "round") {
      box.innerHTML = `
        <div class="eng-field"><label for="ins-d">Диаметр ØD, мм</label><input id="ins-d" type="number" min="50" value="250"></div>
        <div class="eng-field"><label for="ins-l">Длина L, м</label><input id="ins-l" type="number" min="0.1" step="0.5" value="10"></div>
      `;
      $("insul-svg").innerHTML = renderShapeSvg("insul", "round");
      $("insul-svg-cap").textContent = "Периметр π·(D + 2·δ)";
    } else {
      box.innerHTML = `
        <div class="eng-field eng-field-full"><label for="ins-area">Площадь воздуховодов, м²</label><input id="ins-area" type="number" min="0.1" step="0.5" value="25"></div>
      `;
      $("insul-svg").innerHTML = renderShapeSvg("insul", "rect");
      $("insul-svg-cap").textContent = "По готовой площади м²";
    }
    box.querySelectorAll("input").forEach((inp) => inp.addEventListener("input", recalcInsul));
    recalcInsul();
  }

  document.querySelectorAll("#insul-modes .shape-pill").forEach((b) => {
    b.addEventListener("click", () => {
      state.insulMode = b.dataset.mode;
      renderInsulUI();
    });
  });

  function totalDuctAreaFromSpec() {
    return state.spec
      .filter((x) => x.cat === "rect" || x.cat === "round")
      .reduce((acc, x) => acc + (x.areaNet || 0), 0);
  }

  $("insul-pull-spec").addEventListener("click", () => {
    const total = totalDuctAreaFromSpec();
    if (total <= 0) {
      showToast("В спецификации пока нет воздуховодов");
      return;
    }
    state.insulMode = "area";
    renderInsulUI();
    $("ins-area").value = fmt(total);
    recalcInsul();
    showToast(`Подтянуто ${fmt(total)} м² из спецификации`);
  });

  function recalcInsul() {
    const matKey = $("insul-mat").value;
    const mat = INSUL_MATERIALS[matKey];
    const deltaMm = num($("insul-thick").value, 13);
    const deltaM = deltaMm / 1000;
    const waste = Math.min(50, num($("insul-waste").value, 12));
    const price = num($("insul-price").value, 0);

    let areaBare = 0;
    let areaOuter = 0;
    let desc = "";

    if (state.insulMode === "rect") {
      const a = Math.max(50, num($("ins-a")?.value, 400));
      const b = Math.max(50, num($("ins-b")?.value, 250));
      const l = Math.max(0.1, num($("ins-l")?.value, 10));
      const A = a / 1000, B = b / 1000;
      areaBare = 2 * (A + B) * l;
      areaOuter = 2 * (A + B + 4 * deltaM) * l;
      desc = `${a}×${b} мм, L=${fmt(l, 1)} м`;
    } else if (state.insulMode === "round") {
      const d = Math.max(50, num($("ins-d")?.value, 250));
      const l = Math.max(0.1, num($("ins-l")?.value, 10));
      const D = d / 1000;
      areaBare = Math.PI * D * l;
      areaOuter = Math.PI * (D + 2 * deltaM) * l;
      desc = `Ø${d} мм, L=${fmt(l, 1)} м`;
    } else {
      areaBare = Math.max(0.1, num($("ins-area")?.value, 25));
      areaOuter = areaBare;
      desc = `по площади ${fmt(areaBare)} м²`;
    }

    const areaGross = areaOuter * (1 + waste / 100);
    const rolls = areaGross / mat.rollArea;
    const tapeRolls = Math.ceil((areaGross * mat.tapePerM2) / 50);
    const glueKg = areaGross * mat.gluePerM2;
    const cost = price > 0 ? areaGross * price : 0;

    $("insul-res-title").textContent = mat.name;
    $("insul-res-tag").textContent = `δ = ${deltaMm} мм`;
    $("insul-area-net").textContent = `${fmt(areaOuter)} м²`;
    $("insul-area-bare").textContent = `По металлу: ${fmt(areaBare)} м²`;
    $("insul-waste-lbl").textContent = fmt(waste, 0);
    $("insul-area-gross").textContent = `${fmt(areaGross)} м²`;
    $("insul-rolls").textContent = `~${fmt(rolls, 1)} рул. (${Math.ceil(rolls)} цел.)`;
    $("insul-tape").textContent = `${tapeRolls} шт`;
    $("insul-glue").textContent = glueKg > 0 ? `Клей: ${fmt(glueKg, 1)} кг` : "Клей не требуется";
    $("insul-cost").textContent = fmtRub(cost);
    $("insul-roll-meta").textContent = `Рулон ориентир.: ${mat.rollArea} м²`;

    lastInsulCalc = {
      cat: "insul",
      catLabel: "Изоляция",
      name: `${mat.name} ${deltaMm} мм (${desc})`,
      note: $("insul-note").value.trim(),
      qty: `${Math.ceil(rolls)} рул.`,
      areaNet: areaOuter,
      areaGross,
      massKg: glueKg,
      sheets: 0,
      insulArea: areaGross,
      fireArea: 0,
      fireGlueKg: 0,
      pipeLen: 0,
      pipeVol: 0,
      detail: `Скотч: ${tapeRolls} рул.` + (glueKg > 0 ? `, клей ${fmt(glueKg, 1)} кг` : ""),
      cost,
    };
  }

  ["insul-mat", "insul-thick", "insul-waste", "insul-price", "insul-note"].forEach((id) => {
    $(id).addEventListener("input", recalcInsul);
    $(id).addEventListener("change", recalcInsul);
  });
  $("insul-add").addEventListener("click", () => {
    if (lastInsulCalc) addSpecItem(lastInsulCalc);
  });

  // ---- TAB 4: Огнезащита ----
  $("fire-svg").innerHTML = renderShapeSvg("fire", "ei");
  document.querySelectorAll("#fire-ei-pills .shape-pill").forEach((b) => {
    b.addEventListener("click", () => {
      state.fireEI = Number(b.dataset.ei);
      document.querySelectorAll("#fire-ei-pills .shape-pill").forEach((x) => {
        x.classList.toggle("active", Number(x.dataset.ei) === state.fireEI);
      });
      recalcFire();
    });
  });

  $("fire-pull-spec").addEventListener("click", () => {
    const total = totalDuctAreaFromSpec();
    if (total <= 0) {
      showToast("В спецификации пока нет воздуховодов");
      return;
    }
    $("fire-area").value = fmt(total);
    recalcFire();
    showToast(`Подтянуто ${fmt(total)} м² из спецификации`);
  });

  function recalcFire() {
    const matKey = $("fire-mat").value;
    const sys = FIRE_SYSTEMS[matKey];
    const spec = sys.byEI[state.fireEI];
    const areaNet = Math.max(0.1, num($("fire-area").value, 25));
    const waste = Math.min(50, num($("fire-waste").value, 15));
    const price = num($("fire-price").value, 0);

    const areaGross = areaNet * (1 + waste / 100);
    const cost = price > 0 ? areaGross * price : 0;

    $("fire-res-title").textContent = `Огнезащита EI ${state.fireEI}`;
    $("fire-res-thick-tag").textContent = `Толщина ~${spec.thick}`;
    $("fire-area-gross").textContent = `${fmt(areaGross)} м²`;
    $("fire-area-sub").textContent = `Чистая: ${fmt(areaNet)} м² (+${fmt(waste, 0)}%)`;
    $("fire-spec-hint").textContent = sys.hint;

    let auxKg = 0;
    let detail = "";
    let qtyLabel = "";

    if (matKey === "conlit") {
      const pins = Math.ceil(areaGross * sys.pinsPerM2);
      const tape = Math.ceil((areaGross * sys.tapePerM2) / 50);
      const packs = areaGross / sys.rollArea;
      $("fire-aux1-lbl").textContent = "Приварные шпильки";
      $("fire-aux1-val").textContent = `${pins} шт`;
      $("fire-aux1-sub").textContent = `~${sys.pinsPerM2} шт / м²`;
      $("fire-aux2-lbl").textContent = "Алюм. скотч";
      $("fire-aux2-val").textContent = `${tape} рул.`;
      $("fire-aux2-sub").textContent = "по 50 м";
      $("fire-pack-sub").textContent = `~${fmt(packs, 1)} уп. (${Math.ceil(packs)} цел.)`;
      qtyLabel = `${Math.ceil(packs)} уп.`;
      detail = `EI ${state.fireEI}, ${spec.thick}, шпилек ${pins} шт, скотч ${tape} рул.`;
    } else if (matKey === "mastic") {
      auxKg = areaGross * spec.aux;
      const buckets = Math.ceil(auxKg / 20);
      $("fire-aux1-lbl").textContent = "Расход мастики";
      $("fire-aux1-val").textContent = `${fmt(auxKg, 1)} кг`;
      $("fire-aux1-sub").textContent = `${buckets} вёдер по 20 кг`;
      $("fire-aux2-lbl").textContent = "Грунтовка (ориентир)";
      $("fire-aux2-val").textContent = `${fmt(areaGross * 0.25, 1)} кг`;
      $("fire-aux2-sub").textContent = "~0.25 кг / м²";
      $("fire-pack-sub").textContent = `Вёдер 20 кг: ${buckets} шт`;
      qtyLabel = `${buckets} вёд.`;
      detail = `EI ${state.fireEI}, сл. ${spec.thick}, мастика ${fmt(auxKg, 1)} кг`;
    } else {
      auxKg = areaGross * spec.aux;
      const buckets = Math.ceil(auxKg / 20);
      const tape = Math.ceil((areaGross * sys.tapePerM2) / 50);
      const rolls = areaGross / sys.rollArea;
      $("fire-aux1-lbl").textContent = "Клей огнезащитный";
      $("fire-aux1-val").textContent = `${fmt(auxKg, 1)} кг`;
      $("fire-aux1-sub").textContent = `${buckets} вёдер по 20 кг`;
      $("fire-aux2-lbl").textContent = "Алюм. скотч";
      $("fire-aux2-val").textContent = `${tape} рул.`;
      $("fire-aux2-sub").textContent = "по 50 м";
      $("fire-pack-sub").textContent = `~${fmt(rolls, 1)} рул. (${Math.ceil(rolls)} цел.)`;
      qtyLabel = `${Math.ceil(rolls)} рул.`;
      detail = `EI ${state.fireEI}, ${spec.thick}, клей ${fmt(auxKg, 1)} кг, скотч ${tape} рул.`;
    }
    $("fire-cost").textContent = fmtRub(cost);

    lastFireCalc = {
      cat: "fire",
      catLabel: `EI ${state.fireEI}`,
      name: `${sys.name}`,
      note: $("fire-note").value.trim(),
      qty: qtyLabel,
      areaNet,
      areaGross,
      massKg: auxKg,
      sheets: 0,
      insulArea: 0,
      fireArea: areaGross,
      fireGlueKg: auxKg,
      pipeLen: 0,
      pipeVol: 0,
      detail,
      cost,
    };
  }

  ["fire-mat", "fire-area", "fire-waste", "fire-price", "fire-note"].forEach((id) => {
    $(id).addEventListener("input", recalcFire);
    $(id).addEventListener("change", recalcFire);
  });
  $("fire-add").addEventListener("click", () => {
    if (lastFireCalc) addSpecItem(lastFireCalc);
  });

  // ---- TAB 5: Трубы ----
  function renderPipeUI() {
    document.querySelectorAll("#pipe-mats .shape-pill").forEach((b) => {
      b.classList.toggle("active", b.dataset.mat === state.pipeMat);
    });
    const cat = PIPE_CATALOG[state.pipeMat];
    const sel = $("pipe-size");
    sel.innerHTML = "";
    cat.items.forEach((it, idx) => {
      const opt = document.createElement("option");
      opt.value = String(idx);
      opt.textContent = it.name;
      if (state.pipeMat === "steel" && idx === 2) opt.selected = true;
      sel.appendChild(opt);
    });
    $("pipe-svg").innerHTML = renderShapeSvg("pipe", state.pipeMat);
    $("pipe-svg-cap").textContent = cat.label;
    recalcPipe();
  }

  document.querySelectorAll("#pipe-mats .shape-pill").forEach((b) => {
    b.addEventListener("click", () => {
      state.pipeMat = b.dataset.mat;
      renderPipeUI();
    });
  });

  function recalcPipe() {
    const cat = PIPE_CATALOG[state.pipeMat];
    const item = cat.items[Number($("pipe-size").value) || 0] || cat.items[0];
    const len = Math.max(0.1, num($("pipe-len").value, 20));
    const insulMm = num($("pipe-insul").value, 0);
    const flowM3h = num($("pipe-flow").value, 0);

    const odM = item.od / 1000;
    const idM = item.id / 1000;
    const areaExt = Math.PI * odM * len;
    const volLiters = (Math.PI * idM * idM / 4) * len * 1000;
    const insulOuterArea = insulMm > 0 ? Math.PI * ((item.od + 2 * insulMm) / 1000) * len : 0;

    let velText = "—";
    let velHint = "укажите расход м³/ч";
    if (flowM3h > 0) {
      const flowM3s = flowM3h / 3600;
      const areaIn = (Math.PI * idM * idM) / 4;
      const vel = flowM3s / areaIn;
      velText = `${fmt(vel, 2)} м/с`;
      if (vel < 0.4) velHint = "низкая (возможно завоздушивание)";
      else if (vel <= 1.5) velHint = "норма для отопления / холода";
      else velHint = "повышенная (возможен шум)";
    }

    $("pipe-res-title").textContent = `${cat.label} — ${item.name}`;
    $("pipe-res-dims").textContent = `Dн ${item.od} / Dвн ${item.id} мм`;
    $("pipe-area-ext").textContent = `${fmt(areaExt)} м²`;
    $("pipe-volume").textContent = `${fmt(volLiters, 1)} л`;
    $("pipe-insul-area").textContent = insulMm > 0 ? `${fmt(insulOuterArea)} м²` : "—";
    $("pipe-insul-len").textContent = insulMm > 0 ? `${fmt(len, 1)} пог. м (δ=${insulMm} мм)` : "без изоляции";
    $("pipe-vel").textContent = velText;
    $("pipe-vel-hint").textContent = velHint;

    lastPipeCalc = {
      cat: "pipe",
      catLabel: "Трубы",
      name: `${cat.label} ${item.name}`,
      note: $("pipe-note").value.trim(),
      qty: `${fmt(len, 1)} м`,
      areaNet: areaExt,
      areaGross: areaExt,
      massKg: 0,
      sheets: 0,
      insulArea: insulOuterArea,
      fireArea: 0,
      fireGlueKg: 0,
      pipeLen: len,
      pipeVol: volLiters,
      detail: `Объём ${fmt(volLiters, 1)} л` + (insulMm > 0 ? `, изол. ${insulMm} мм (${fmt(insulOuterArea)} м²)` : ""),
      cost: 0,
    };
  }

  ["pipe-size", "pipe-len", "pipe-insul", "pipe-flow", "pipe-note"].forEach((id) => {
    $(id).addEventListener("input", recalcPipe);
    $(id).addEventListener("change", recalcPipe);
  });
  $("pipe-add").addEventListener("click", () => {
    if (lastPipeCalc) addSpecItem(lastPipeCalc);
  });

  // ---- TAB 6: Подбор сечения ----
  let recRoundD = 315;

  function recalcSizing() {
    const flow = Math.max(10, num($("sz-flow").value, 1200));
    const targetVel = Math.max(0.5, num($("sz-vel").value, 5));
    const reqArea = flow / (3600 * targetVel);
    const reqD = Math.sqrt((4 * reqArea) / Math.PI) * 1000;

    recRoundD = STD_ROUND_D.find((d) => d >= reqD) || STD_ROUND_D[STD_ROUND_D.length - 1];
    const roundArea = (Math.PI * (recRoundD / 1000) ** 2) / 4;
    const roundVel = flow / (3600 * roundArea);

    $("sz-req-area").textContent = `${fmt(reqArea, 3)} м²`;
    $("sz-round-rec").textContent = `Ø ${recRoundD} мм`;
    $("sz-round-vel").textContent = `${fmt(roundVel, 1)} м/с`;

    const candidates = STD_RECT_SIZES.map(([a, b]) => {
      const area = (a / 1000) * (b / 1000);
      const vel = flow / (3600 * area);
      const dEq = (2 * a * b) / (a + b);
      return { a, b, area, vel, dEq, diff: Math.abs(vel - targetVel) };
    })
      .filter((c) => c.vel >= targetVel * 0.65 && c.vel <= targetVel * 1.45)
      .sort((x, y) => x.diff - y.diff)
      .slice(0, 7);

    const tbody = $("sz-tbody");
    tbody.innerHTML = "";
    if (!candidates.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="color:var(--muted);">Для такого расхода/скорости подберите большее сечение вручную во вкладке «Прямоугольный».</td></tr>`;
      return;
    }
    candidates.forEach((c) => {
      const cls = c.vel <= 5.5 ? "vel-ok" : c.vel <= 8 ? "vel-warn" : "vel-high";
      const lbl = c.vel <= 4 ? "Тихо" : c.vel <= 5.5 ? "Норма" : c.vel <= 8 ? "Магистраль" : "Шумно";
      const th = steelThicknessSP60(Math.max(c.a, c.b), false);
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>${c.a} × ${c.b} мм</strong></td>
        <td>${fmt(c.area, 3)}</td>
        <td class="${cls}">${fmt(c.vel, 2)} м/с</td>
        <td>Ø ${Math.round(c.dEq)} мм</td>
        <td>${th.toFixed(1)} мм</td>
        <td class="${cls}">${lbl}</td>
        <td><button class="btn btn-ghost btn-xs" type="button">→ В расчёт</button></td>
      `;
      tr.querySelector("button").addEventListener("click", () => {
        state.rectShape = "straight";
        activateTab("rect");
        renderRectUI();
        $("rp-a").value = c.a;
        $("rp-b").value = c.b;
        recalcRect();
        showToast(`Подставлено ${c.a}×${c.b} мм`);
      });
      tbody.appendChild(tr);
    });
  }

  document.querySelectorAll("#pane-sizing [data-vel]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("sz-vel").value = btn.dataset.vel;
      document.querySelectorAll("#pane-sizing [data-vel]").forEach((x) => {
        x.classList.toggle("active", x === btn);
      });
      recalcSizing();
    });
  });

  $("sz-send-round").addEventListener("click", () => {
    state.roundShape = "straight";
    activateTab("round");
    renderRoundUI();
    $("cp-d").value = recRoundD;
    recalcRound();
    showToast(`Подставлено Ø${recRoundD} мм`);
  });

  $("sz-flow").addEventListener("input", recalcSizing);
  $("sz-vel").addEventListener("input", recalcSizing);

  // ---- Спецификация объекта ----
  function addSpecItem(item) {
    state.spec.push({ ...item, id: Date.now() + Math.floor(Math.random() * 1000) });
    saveSpec();
    renderSpec();
    reachGoal("calc_add_spec", { category: item.cat });
    showToast(`Добавлено: ${item.name}`);
  }

  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderSpec() {
    const tbody = $("spec-tbody");
    $("spec-count").textContent = `(${state.spec.length} поз.)`;

    let ductNet = 0, ductGross = 0, metalKg = 0, sheets = 0;
    let insulM2 = 0, fireM2 = 0, fireGlue = 0;
    let pipeLen = 0, pipeVol = 0, totalCost = 0;

    state.spec.forEach((it) => {
      if (it.cat === "rect" || it.cat === "round") {
        ductNet += it.areaNet || 0;
        ductGross += it.areaGross || 0;
        metalKg += it.massKg || 0;
        sheets += it.sheets || 0;
      }
      insulM2 += it.insulArea || 0;
      fireM2 += it.fireArea || 0;
      fireGlue += it.fireGlueKg || 0;
      pipeLen += it.pipeLen || 0;
      pipeVol += it.pipeVol || 0;
      totalCost += it.cost || 0;
    });

    $("sum-duct").textContent = `${fmt(ductNet)} / ${fmt(ductGross)} м²`;
    $("sum-metal").textContent = `${fmt(metalKg, 1)} кг · ${fmt(sheets)} л.`;
    $("sum-insul").textContent = `${fmt(insulM2)} м²`;
    $("sum-fire").textContent = `${fmt(fireM2)} м² · ${fmt(fireGlue, 1)} кг`;
    $("sum-pipe").textContent = `${fmt(pipeLen, 1)} м · ${fmt(pipeVol, 1)} л`;
    $("sum-cost").textContent = fmtRub(totalCost);

    if (!state.spec.length) {
      tbody.innerHTML = `<tr><td colspan="9" class="spec-empty">Пока пусто. Выберите изделие выше и нажмите «+ Добавить в спецификацию».</td></tr>`;
      return;
    }

    tbody.innerHTML = "";
    state.spec.forEach((it, idx) => {
      const badgeCls = it.cat === "round" ? "round" : it.cat === "insul" ? "insul" : it.cat === "fire" ? "fire" : it.cat === "pipe" ? "pipe" : "";
      const noteHtml = it.note ? `<div style="font-size:11.5px;color:var(--muted);">${escapeHtml(it.note)}</div>` : "";
      const massVol = it.cat === "pipe"
        ? `${fmt(it.pipeVol, 1)} л`
        : it.massKg > 0 ? `${fmt(it.massKg, 1)} кг` : "—";
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${idx + 1}</td>
        <td><span class="cat-badge ${badgeCls}">${escapeHtml(it.catLabel)}</span></td>
        <td><strong>${escapeHtml(it.name)}</strong>${noteHtml}</td>
        <td>${escapeHtml(it.qty)}</td>
        <td>${fmt(it.areaGross || it.areaNet)}</td>
        <td>${massVol}</td>
        <td style="font-size:12px;color:#475569;">${escapeHtml(it.detail)}</td>
        <td>${fmtRub(it.cost)}</td>
        <td class="col-del"><button class="spec-del" type="button" title="Удалить">×</button></td>
      `;
      tr.querySelector(".spec-del").addEventListener("click", () => {
        state.spec.splice(idx, 1);
        saveSpec();
        renderSpec();
      });
      tbody.appendChild(tr);
    });
  }

  $("spec-clear").addEventListener("click", () => {
    if (!state.spec.length) return;
    state.spec = [];
    saveSpec();
    renderSpec();
    showToast("Спецификация очищена");
  });

  function renderGateBadge() {
    const badge = $("gate-status-badge");
    if (!badge) return;
    const prof = window.TechnoPortAuth ? window.TechnoPortAuth.getProfile() : null;
    badge.textContent = prof ? `✓ Доступ открыт: ${prof.name}` : "";
  }

  function requireQuickAccess(actionName, callback) {
    if (!state.spec.length) {
      showToast("Сначала добавьте хотя бы 1 позицию в спецификацию");
      return;
    }
    if (window.TechnoPortAuth) {
      window.TechnoPortAuth.requireAccess(actionName, callback);
      return;
    }
    callback();
  }

  $("gate-status-badge").addEventListener("click", () => {
    if (window.TechnoPortAuth) {
      window.TechnoPortAuth.openModal("edit_profile", null);
    }
  });
  window.addEventListener("technoport:auth-changed", renderGateBadge);

  function doPrintSpec() {
    $("print-date").textContent = `Дата формирования: ${new Date().toLocaleDateString("ru-RU")}`;
    reachGoal("print_spec");
    window.print();
  }

  $("spec-print").addEventListener("click", () => {
    requireQuickAccess("print_spec", doPrintSpec);
  });

  $("spec-copy").addEventListener("click", async () => {
    if (!state.spec.length) {
      showToast("Сначала добавьте позиции в спецификацию");
      return;
    }
    const lines = ["Спецификация ОВиК (TechnoPort):"];
    state.spec.forEach((it, i) => {
      lines.push(
        `${i + 1}. [${it.catLabel}] ${it.name}${it.note ? " (" + it.note + ")" : ""} — ${it.qty}, ${fmt(it.areaGross || it.areaNet)} м², ${it.detail}`
      );
    });
    const text = lines.join("\n");
    try {
      await navigator.clipboard.writeText(text);
      showToast("Спецификация скопирована");
    } catch {
      showToast("Не удалось скопировать — скачайте CSV");
    }
  });

  function doDownloadCsv() {
    if (!state.spec.length) {
      showToast("Сначала добавьте позиции в спецификацию");
      return;
    }
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["№", "Раздел", "Позиция", "Примечание", "Кол-во", "Чистая м2", "С запасом м2", "Масса/клей кг", "Объём л", "Детали", "Сумма руб"],
    ];
    state.spec.forEach((it, i) => {
      rows.push([
        i + 1,
        it.catLabel,
        it.name,
        it.note || "",
        it.qty,
        fmt(it.areaNet).replace(".", ","),
        fmt(it.areaGross || it.areaNet).replace(".", ","),
        fmt(it.massKg, 1).replace(".", ","),
        fmt(it.pipeVol, 1).replace(".", ","),
        it.detail,
        it.cost > 0 ? Math.round(it.cost) : "",
      ]);
    });
    const csv = "\uFEFF" + rows.map((r) => r.map(esc).join(";")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `technoport_spec_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    reachGoal("download_csv", { items: state.spec.length });
    showToast("Excel-файл (CSV) скачан");
  }

  $("spec-csv").addEventListener("click", () => {
    requireQuickAccess("download_csv", doDownloadCsv);
  });

  // ---- Формирование КП (A4 PDF) прямо из спецификации ----
  const KP_STORAGE_KEY = "technoport_kp_form_v1";
  const KP_FIELD_IDS = [
    "kp-sender-name",
    "kp-sender-inn",
    "kp-sender-phone",
    "kp-sender-email",
    "kp-client-name",
    "kp-client-contact",
    "kp-markup",
    "kp-vat",
    "kp-rate-duct",
    "kp-rate-insul",
    "kp-rate-fire",
    "kp-rate-pipe",
    "kp-term-delivery",
    "kp-term-payment",
    "kp-term-valid",
  ];

  function loadKpForm() {
    try {
      const raw = localStorage.getItem(KP_STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== "object") return;
      KP_FIELD_IDS.forEach((id) => {
        if (saved[id] !== undefined && $(id)) {
          $(id).value = String(saved[id]);
        }
      });
    } catch {
      /* ignore */
    }
  }

  function saveKpForm() {
    try {
      const data = {};
      KP_FIELD_IDS.forEach((id) => {
        if ($(id)) data[id] = $(id).value;
      });
      localStorage.setItem(KP_STORAGE_KEY, JSON.stringify(data));
    } catch {
      /* ignore */
    }
  }

  function readKpForm() {
    const rawMarkup = Number(String($("kp-markup").value ?? "0").replace(",", "."));
    const markupPct = Number.isFinite(rawMarkup) ? Math.max(-50, Math.min(200, rawMarkup)) : 0;
    return {
      senderName: $("kp-sender-name").value.trim() || "TechnoPort — климатические системы",
      senderInn: $("kp-sender-inn").value.trim(),
      senderPhone: $("kp-sender-phone").value.trim(),
      senderEmail: $("kp-sender-email").value.trim(),
      clientName: $("kp-client-name").value.trim() || "Заказчик",
      clientContact: $("kp-client-contact").value.trim(),
      markupPct,
      vatMode: $("kp-vat").value || "none",
      rateDuct: num($("kp-rate-duct").value, 0),
      rateInsul: num($("kp-rate-insul").value, 0),
      rateFire: num($("kp-rate-fire").value, 0),
      ratePipe: num($("kp-rate-pipe").value, 0),
      termDelivery: $("kp-term-delivery").value.trim() || "5–10 рабочих дней",
      termPayment: $("kp-term-payment").value.trim() || "Аванс 50%, доплата 50% по готовности",
      termValid: $("kp-term-valid").value.trim() || "14 календарных дней",
    };
  }

  function computeKpData() {
    const form = readKpForm();
    const factor = 1 + form.markupPct / 100;
    let total = 0;
    let hasOnRequest = false;
    let ductGross = 0, metalKg = 0, sheets = 0, insulM2 = 0, fireM2 = 0, glueKg = 0, pipeLen = 0, pipeVol = 0;

    const lines = state.spec.map((it, idx) => {
      if (it.cat === "rect" || it.cat === "round") {
        ductGross += it.areaGross || 0;
        metalKg += it.massKg || 0;
        sheets += it.sheets || 0;
      }
      insulM2 += it.insulArea || 0;
      fireM2 += it.fireArea || 0;
      glueKg += it.fireGlueKg || 0;
      pipeLen += it.pipeLen || 0;
      pipeVol += it.pipeVol || 0;

      let baseCost = it.cost > 0 ? it.cost : 0;
      if (baseCost <= 0) {
        if (it.cat === "rect" || it.cat === "round") {
          baseCost = form.rateDuct > 0 ? (it.areaGross || it.areaNet || 0) * form.rateDuct : 0;
        } else if (it.cat === "insul") {
          baseCost = form.rateInsul > 0 ? (it.areaGross || it.areaNet || 0) * form.rateInsul : 0;
        } else if (it.cat === "fire") {
          baseCost = form.rateFire > 0 ? (it.areaGross || it.areaNet || 0) * form.rateFire : 0;
        } else if (it.cat === "pipe") {
          baseCost = form.ratePipe > 0 ? (it.pipeLen || 0) * form.ratePipe : 0;
        }
      }

      const finalCost = baseCost > 0 ? Math.round(baseCost * factor) : 0;
      if (finalCost > 0) total += finalCost;
      else hasOnRequest = true;

      return {
        num: idx + 1,
        catLabel: it.catLabel,
        name: it.name,
        note: it.note || "",
        qty: it.qty,
        area: it.areaGross || it.areaNet || 0,
        detail: it.detail || "",
        finalCost,
      };
    });

    let vatLabel = "Без НДС (УСН)";
    let vatSum = 0;
    if (form.vatMode === "20") {
      vatLabel = "В т.ч. НДС 20%";
      vatSum = (total * 20) / 120;
    } else if (form.vatMode === "5") {
      vatLabel = "В т.ч. НДС 5% (УСН)";
      vatSum = (total * 5) / 105;
    } else if (form.vatMode === "7") {
      vatLabel = "В т.ч. НДС 7% (УСН)";
      vatSum = (total * 7) / 107;
    }

    const now = new Date();
    const dateRu = now.toLocaleDateString("ru-RU");
    const ymd = now.toISOString().slice(0, 10).replace(/-/g, "");
    const seq = String((now.getHours() * 60 + now.getMinutes()) % 999 || 1).padStart(3, "0");

    return {
      form,
      kpNumber: `КП-${ymd}-${seq}`,
      dateRu,
      lines,
      total,
      hasOnRequest,
      vatLabel,
      vatSum,
      summary: { ductGross, metalKg, sheets, insulM2, fireM2, glueKg, pipeLen, pipeVol },
    };
  }

  function updateKpPreview() {
    saveKpForm();
    const kp = computeKpData();
    $("kp-preview-meta").textContent = `Позиций: ${kp.lines.length} · ${kp.vatLabel}${kp.form.markupPct ? ` · корр. ${kp.form.markupPct > 0 ? "+" : ""}${kp.form.markupPct}%` : ""}`;
    $("kp-preview-total").textContent =
      kp.total > 0
        ? `${Math.round(kp.total).toLocaleString("ru-RU")} ₽${kp.hasOnRequest ? " + по запросу" : ""}`
        : "По запросу";
  }

  function buildKpA4Html(kp) {
    const f = kp.form;
    const s = kp.summary;
    const senderContacts = [
      f.senderInn ? `ИНН: ${escapeHtml(f.senderInn)}` : "",
      f.senderPhone ? `Тел.: ${escapeHtml(f.senderPhone)}` : "",
      f.senderEmail ? escapeHtml(f.senderEmail) : "",
    ].filter(Boolean).join(" · ");

    const rowsHtml = kp.lines.map((l) => `
      <tr>
        <td style="text-align:center;">${l.num}</td>
        <td>${escapeHtml(l.catLabel)}</td>
        <td><strong>${escapeHtml(l.name)}</strong>${l.note ? `<div class="muted">${escapeHtml(l.note)}</div>` : ""}</td>
        <td style="text-align:center; white-space:nowrap;">${escapeHtml(l.qty)}</td>
        <td style="text-align:right; white-space:nowrap;">${l.area > 0 ? fmt(l.area) + " м²" : "—"}</td>
        <td class="muted">${escapeHtml(l.detail)}</td>
        <td style="text-align:right; white-space:nowrap; font-weight:700;">${l.finalCost > 0 ? l.finalCost.toLocaleString("ru-RU") + " ₽" : "по запросу"}</td>
      </tr>
    `).join("");

    const summaryParts = [];
    if (s.ductGross > 0) summaryParts.push(`<span>Воздуховоды (с запасом): <strong>${fmt(s.ductGross)} м²</strong> (${fmt(s.metalKg, 1)} кг, ~${fmt(s.sheets)} листа 1250×2500)</span>`);
    if (s.insulM2 > 0) summaryParts.push(`<span>Теплоизоляция: <strong>${fmt(s.insulM2)} м²</strong></span>`);
    if (s.fireM2 > 0) summaryParts.push(`<span>Огнезащита: <strong>${fmt(s.fireM2)} м²</strong>${s.glueKg > 0 ? ` (клей/мастика: ${fmt(s.glueKg, 1)} кг)` : ""}</span>`);
    if (s.pipeLen > 0) summaryParts.push(`<span>Трубы: <strong>${fmt(s.pipeLen, 1)} м</strong> (объём: ${fmt(s.pipeVol, 1)} л)</span>`);

    const totalBlock = kp.total > 0
      ? `<div class="tot-row"><span>Итого по КП${kp.hasOnRequest ? " (без позиций по запросу)" : ""}:</span><strong>${Math.round(kp.total).toLocaleString("ru-RU")} ₽</strong></div>` +
        `<div class="tot-vat">${kp.vatSum > 0 ? `${escapeHtml(kp.vatLabel)}: ${Math.round(kp.vatSum).toLocaleString("ru-RU")} ₽` : escapeHtml(kp.vatLabel)}</div>`
      : `<div class="tot-row"><span>Итого по КП:</span><strong>по запросу</strong></div>`;

    return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(kp.kpNumber)} — ${escapeHtml(f.clientName)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; background: #f1f5f9; font-size: 12.5px; line-height: 1.45; }
    .toolbar { position: sticky; top: 0; background: #0b192c; color: #fff; padding: 10px 20px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .toolbar button { background: #10b981; color: #fff; border: none; border-radius: 8px; padding: 8px 16px; font-weight: 700; cursor: pointer; font-size: 13px; }
    .toolbar button.sec { background: rgba(255,255,255,0.14); }
    .sheet { max-width: 210mm; margin: 18px auto; background: #fff; padding: 18mm 15mm; box-shadow: 0 8px 30px rgba(15,23,42,0.12); border-radius: 6px; }
    .head { display: flex; justify-content: space-between; gap: 16px; border-bottom: 3px solid #0f4c81; padding-bottom: 12px; margin-bottom: 14px; }
    .brand { font-size: 19px; font-weight: 800; color: #0f4c81; }
    .contacts { font-size: 11.5px; color: #475569; margin-top: 3px; }
    .kp-meta { text-align: right; white-space: nowrap; }
    .kp-meta h1 { margin: 0; font-size: 15px; color: #0f172a; }
    .kp-meta div { font-size: 11.5px; color: #475569; margin-top: 2px; }
    .client-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 14px; margin-bottom: 14px; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 7px; font-size: 11.5px; vertical-align: top; }
    th { background: #0f4c81; color: #fff; font-weight: 700; text-align: left; }
    tr:nth-child(even) td { background: #f8fafc; }
    .muted { color: #64748b; font-size: 10.5px; margin-top: 2px; }
    .summary { display: flex; flex-wrap: wrap; gap: 8px 18px; font-size: 11.5px; background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 9px 12px; margin-bottom: 14px; color: #0c4a6e; }
    .totals { margin-left: auto; max-width: 340px; text-align: right; margin-bottom: 16px; }
    .tot-row { display: flex; justify-content: space-between; align-items: baseline; font-size: 14px; padding: 6px 0; border-top: 2px solid #0f4c81; }
    .tot-row strong { font-size: 18px; color: #0f4c81; }
    .tot-vat { font-size: 11.5px; color: #475569; }
    .terms { border-top: 1px solid #e2e8f0; padding-top: 10px; font-size: 11.5px; color: #334155; display: grid; gap: 4px; }
    .sign { margin-top: 24px; display: flex; justify-content: space-between; font-size: 12px; color: #334155; }
    .sign-line { width: 220px; border-bottom: 1px solid #64748b; margin-top: 22px; text-align: center; font-size: 10.5px; color: #64748b; }
    @media print {
      body { background: #fff; }
      .toolbar { display: none !important; }
      .sheet { margin: 0; padding: 0; box-shadow: none; max-width: none; border-radius: 0; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>${escapeHtml(kp.kpNumber)}</strong> — предпросмотр коммерческого предложения (A4)</span>
    <div style="display:flex; gap:8px;">
      <button type="button" onclick="window.print()">🖨 Сохранить в PDF / Печать</button>
      <button type="button" class="sec" onclick="window.close()">Закрыть</button>
    </div>
  </div>
  <div class="sheet">
    <div class="head">
      <div>
        <div class="brand">${escapeHtml(f.senderName)}</div>
        <div class="contacts">${senderContacts}</div>
      </div>
      <div class="kp-meta">
        <h1>КОММЕРЧЕСКОЕ ПРЕДЛОЖЕНИЕ</h1>
        <div>№ <strong>${escapeHtml(kp.kpNumber)}</strong> от ${escapeHtml(kp.dateRu)}</div>
      </div>
    </div>

    <div class="client-box">
      <strong>Заказчик / объект:</strong> ${escapeHtml(f.clientName)}
      ${f.clientContact ? `<br><strong>Контакт:</strong> ${escapeHtml(f.clientContact)}` : ""}
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:28px; text-align:center;">№</th>
          <th style="width:74px;">Раздел</th>
          <th>Наименование и размеры</th>
          <th style="width:62px; text-align:center;">Кол-во</th>
          <th style="width:70px; text-align:right;">Площадь</th>
          <th style="width:145px;">Характеристики</th>
          <th style="width:92px; text-align:right;">Сумма</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    ${summaryParts.length ? `<div class="summary">${summaryParts.join("")}</div>` : ""}

    <div class="totals">${totalBlock}</div>

    <div class="terms">
      <div><strong>Срок поставки / выполнения:</strong> ${escapeHtml(f.termDelivery)}</div>
      <div><strong>Условия оплаты:</strong> ${escapeHtml(f.termPayment)}</div>
      <div><strong>Срок действия предложения:</strong> ${escapeHtml(f.termValid)}</div>
      <div class="muted" style="margin-top:4px;">Расчёт выполнен предварительно на основании введённых размеров и запасов. Итоговая спецификация и сертификаты уточняются при заключении договора.</div>
    </div>

    <div class="sign">
      <div>
        <div><strong>Исполнитель / Поставщик:</strong> ${escapeHtml(f.senderName)}</div>
        <div class="sign-line">подпись / М.П.</div>
      </div>
      <div>
        <div><strong>Сформировано:</strong> ${escapeHtml(kp.dateRu)}</div>
        <div class="sign-line">принял / согласовано</div>
      </div>
    </div>
  </div>
</body>
</html>`;
  }

  function openKpModal() {
    if (!state.spec.length) {
      showToast("Сначала добавьте хотя бы 1 позицию в спецификацию");
      return;
    }
    updateKpPreview();
    $("kp-modal-backdrop").classList.add("open");
    $("kp-modal-backdrop").setAttribute("aria-hidden", "false");
  }

  function closeKpModal() {
    $("kp-modal-backdrop").classList.remove("open");
    $("kp-modal-backdrop").setAttribute("aria-hidden", "true");
  }

  $("spec-kp").addEventListener("click", () => {
    requireQuickAccess("open_kp", openKpModal);
  });
  $("kp-modal-close").addEventListener("click", closeKpModal);
  $("kp-modal-cancel").addEventListener("click", closeKpModal);
  $("kp-modal-backdrop").addEventListener("click", (e) => {
    if (e.target === $("kp-modal-backdrop")) closeKpModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && $("kp-modal-backdrop").classList.contains("open")) {
      closeKpModal();
    }
  });

  KP_FIELD_IDS.forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("input", updateKpPreview);
    el.addEventListener("change", updateKpPreview);
  });

  $("kp-open-print").addEventListener("click", () => {
    if (!state.spec.length) {
      showToast("Сначала добавьте позиции в спецификацию");
      return;
    }
    const kp = computeKpData();
    const kpHtml = buildKpA4Html(kp);
    const win = window.open("", "_blank");
    if (win) {
      win.document.open();
      win.document.write(kpHtml);
      win.document.close();
      reachGoal("open_kp_pdf", { items: kp.lines.length });
      showToast("КП открыто — нажмите «Сохранить в PDF / Печать»");
    } else {
      const blob = new Blob([kpHtml], { type: "text/html;charset=utf-8;" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${kp.kpNumber}.html`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      reachGoal("open_kp_pdf", { items: kp.lines.length, fallback: true });
      showToast("Файл КП скачан (окно печати было заблокировано браузером)");
    }
  });

  $("kp-copy-text").addEventListener("click", async () => {
    if (!state.spec.length) {
      showToast("Сначала добавьте позиции в спецификацию");
      return;
    }
    const kp = computeKpData();
    const lines = [
      `КОММЕРЧЕСКОЕ ПРЕДЛОЖЕНИЕ ${kp.kpNumber} от ${kp.dateRu}`,
      `От: ${kp.form.senderName}${kp.form.senderPhone ? " | " + kp.form.senderPhone : ""}`,
      `Для: ${kp.form.clientName}`,
      "",
    ];
    kp.lines.forEach((l) => {
      lines.push(
        `${l.num}. ${l.name} — ${l.qty}${l.area > 0 ? ", " + fmt(l.area) + " м²" : ""} — ${l.finalCost > 0 ? l.finalCost.toLocaleString("ru-RU") + " ₽" : "по запросу"}`
      );
    });
    lines.push("");
    lines.push(
      `Итого: ${kp.total > 0 ? Math.round(kp.total).toLocaleString("ru-RU") + " ₽" : "по запросу"} (${kp.vatLabel})`
    );
    lines.push(`Срок: ${kp.form.termDelivery} | Оплата: ${kp.form.termPayment}`);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast("Текст КП скопирован для Telegram / WhatsApp");
    } catch {
      showToast("Не удалось скопировать — откройте печать/PDF");
    }
  });

  document.querySelectorAll('a[href*="TechnoPort2575bot"]').forEach((a) => {
    a.addEventListener("click", () => reachGoal("click_bot", { source: "calculators" }));
  });

  // Инициализация
  loadKpForm();
  renderGateBadge();
  renderRectUI();
  renderRoundUI();
  renderInsulUI();
  recalcFire();
  renderPipeUI();
  recalcSizing();
  renderSpec();
})();

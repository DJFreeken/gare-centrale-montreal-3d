// ============================================================================
// CHRONO RÉSO — UI OVERLAYS (MISSION PICKER, LIVE RACE HUD & VICTORY CARD)
// Scoped styles + floating dark-glass DOM matching the Spring St aesthetic.
// ============================================================================

const STORAGE_KEY = 'chrono_reso_bests_v1';

export const CHRONO_MISSIONS = [
  {
    id: 'rem-bell',
    title: '🏒 Match au Centre Bell',
    shortTitle: 'Match au Centre Bell',
    category: 'Mixte',
    routeDesc: 'Quai REM Gare Centrale (N-2) → Centre Bell (N0)',
    tip: 'Prenez le RÉSO ou le Métro Orange (Bonaventure → Lucien-L\'Allier) pour éviter la neige !',
    gold: 45,
    silver: 65,
    bronze: 95,
  },
  {
    id: 'rem-mcgill',
    title: '🟢 REM → Métro McGill',
    shortTitle: 'REM → Métro McGill',
    category: 'Souterrain',
    routeDesc: 'Quai REM Gare Centrale (N-2) → STM McGill Verte (N-3)',
    tip: 'Sautez dans un train REM nord ou filez par PVM et Centre Eaton dans le RÉSO !',
    gold: 40,
    silver: 60,
    bronze: 85,
  },
  {
    id: 'beaver-bell',
    title: '❄️ Beaver Hall → Centre Bell',
    shortTitle: 'Beaver Hall → Centre Bell',
    category: 'Surface / RÉSO',
    routeDesc: '1050 Beaver Hall (N0) → Centre Bell (N0)',
    tip: 'Descendez par l\'accès Beaver Hall dans le RÉSO si le blizzard ralentit la rue !',
    gold: 50,
    silver: 75,
    bronze: 105,
  },
  {
    id: 'peel-sqvic',
    title: '🚇 Peel → Square-Victoria',
    shortTitle: 'Peel → Square-Victoria',
    category: 'Souterrain',
    routeDesc: 'STM Peel Verte (N-3) → STM Sq-Victoria Orange (N-3)',
    tip: 'Enchaînez Ligne 1 Verte, correspondance McGill/RÉSO et Ligne 2 Orange !',
    gold: 62,
    silver: 88,
    bronze: 120,
  },
  {
    id: 'pvm-lucien',
    title: '🏢 PVM → Gare Lucien-L\'Allier',
    shortTitle: 'PVM → Lucien-L\'Allier',
    category: 'Mixte',
    routeDesc: 'Place Ville Marie (N0) → Quai EXO Lucien-L\'Allier (N-2)',
    tip: 'Plongez par l\'édicule PVM dans le RÉSO jusqu\'à la Cour Windsor !',
    gold: 52,
    silver: 74,
    bronze: 105,
  },
  {
    id: 'exo-eaton',
    title: '🛍️ EXO3 → Centre Eaton',
    shortTitle: 'EXO3 → Centre Eaton',
    category: 'Souterrain',
    routeDesc: 'Quai EXO3 Gare Centrale (N-2) → Place Centre Eaton (N-1)',
    tip: 'Sprint express à travers le Grand Hall Art Déco et la galerie RÉSO Nord !',
    gold: 36,
    silver: 54,
    bronze: 78,
  },
  {
    id: 'windsor-bourse',
    title: '🏛️ Gare Windsor → Tour de la Bourse',
    shortTitle: 'Gare Windsor → Tour de la Bourse',
    category: 'Surface / RÉSO',
    routeDesc: 'Gare Windsor (N0) → Tour de la Bourse (N0)',
    tip: 'Traversez par la rue ou coupez au chaud via 1000 DLG et Gare Centrale !',
    gold: 54,
    silver: 78,
    bronze: 110,
  },
  {
    id: 'bonav-mcgill-rem',
    title: '⚡ Bonaventure → REM McGill',
    shortTitle: 'Bonaventure → REM McGill',
    category: 'Souterrain',
    routeDesc: 'STM Bonaventure Orange (N-3) → Station REM McGill (N-2)',
    tip: 'Remontez vers les quais REM de Gare Centrale pour attraper un train nord !',
    gold: 44,
    silver: 66,
    bronze: 92,
  },
  {
    id: 'sqvic-cath',
    title: '⛪ Sq-Victoria → Cathédrale',
    shortTitle: 'Sq-Victoria → Cathédrale',
    category: 'Surface',
    routeDesc: 'Square Victoria (N0) → Cathédrale Marie-Reine (N0)',
    tip: 'Sprint urbain sur les boulevards montréalais en contournant les gratte-ciel !',
    gold: 42,
    silver: 62,
    bronze: 90,
  },
  {
    id: 'grand-tour',
    title: '🏆 Grand Défi : Centre Bell → Peel',
    shortTitle: 'Grand Défi : Bell → Peel',
    category: '4 Niveaux',
    routeDesc: 'Centre Bell (N0) → STM Peel Verte (N-3)',
    tip: 'Le parcours ultime combinant Rue, RÉSO, REM/EXO et Métro STM !',
    gold: 68,
    silver: 96,
    bronze: 130,
  },
];

const CATEGORY_CLASS = {
  'Souterrain':     'cr-cat-underground',
  'Surface':        'cr-cat-surface',
  'Surface / RÉSO': 'cr-cat-surface-reso',
  'Mixte':          'cr-cat-mixed',
  '4 Niveaux':      'cr-cat-ultimate',
};

const LEVEL_META = {
  surface: { label: 'N0 Rue',    color: '#38bdf8', bg: 'rgba(14, 165, 233, 0.22)' },
  reso:    { label: 'N-1 RÉSO',  color: '#fbbf24', bg: 'rgba(245, 158, 11, 0.22)' },
  rail:    { label: 'N-2 Quais', color: '#84cc16', bg: 'rgba(132, 204, 22, 0.22)' },
  metro:   { label: 'N-3 Métro', color: '#f97316', bg: 'rgba(249, 115, 22, 0.22)' },
};

export function formatChronoTime(sec) {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
}

function loadBests() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveBest(missionId, timeSec) {
  try {
    const bests = loadBests();
    if (!Number.isFinite(bests[missionId]) || timeSec < bests[missionId]) {
      bests[missionId] = timeSec;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bests));
      return { isBest: true, bestTime: timeSec };
    }
    return { isBest: false, bestTime: bests[missionId] };
  } catch {
    return { isBest: false, bestTime: timeSec };
  }
}

function formatMedal(medal, timeSec, missionObj) {
  if (typeof medal === 'string') {
    const low = medal.toLowerCase();
    if (low === 'gold' || low === 'or' || low.includes('🥇')) return { text: '🥇 OR', cls: 'cr-medal-gold' };
    if (low === 'silver' || low === 'argent' || low.includes('🥈')) return { text: '🥈 ARGENT', cls: 'cr-medal-silver' };
    if (low === 'bronze' || low.includes('🥉')) return { text: '🥉 BRONZE', cls: 'cr-medal-bronze' };
  }
  if (missionObj) {
    if (timeSec <= missionObj.gold) return { text: '🥇 OR', cls: 'cr-medal-gold' };
    if (timeSec <= missionObj.silver) return { text: '🥈 ARGENT', cls: 'cr-medal-silver' };
    if (timeSec <= missionObj.bronze) return { text: '🥉 BRONZE', cls: 'cr-medal-bronze' };
  }
  return { text: '🏁 TERMINÉ', cls: 'cr-medal-finish' };
}

function injectStyles() {
  if (document.getElementById('chrono-reso-styles')) return;
  const style = document.createElement('style');
  style.id = 'chrono-reso-styles';
  style.textContent = `
    .cr-root {
      position: fixed;
      inset: 0;
      z-index: 45;
      pointer-events: none;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #f8fafc;
    }
    .cr-hidden {
      display: none !important;
    }

    /* Backdrop & Modals (Mission Picker + Victory Card) */
    .cr-backdrop {
      position: fixed;
      inset: 0;
      z-index: 50;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: rgba(5, 8, 16, 0.62);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      pointer-events: auto;
    }
    .cr-modal {
      width: min(880px, 94vw);
      max-height: 86vh;
      display: flex;
      flex-direction: column;
      border-radius: 22px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(11, 17, 30, 0.9);
      box-shadow: 0 28px 80px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      padding: 22px 24px;
    }
    .cr-modal-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 14px;
      margin-bottom: 16px;
      flex-shrink: 0;
    }
    .cr-head-right {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }
    .cr-progress-pill {
      padding: 6px 13px;
      border-radius: 999px;
      border: 1px solid rgba(250, 204, 21, 0.35);
      background: rgba(234, 179, 8, 0.14);
      color: #fef08a;
      font-family: 'JetBrains Mono', monospace;
      font-size: 12px;
      font-weight: 700;
      white-space: nowrap;
    }
    .cr-kicker {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #84cc16;
      margin-bottom: 4px;
    }
    .cr-title {
      font-size: 22px;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: #ffffff;
    }
    .cr-sub {
      font-size: 12.5px;
      color: #94a3b8;
      margin-top: 4px;
      line-height: 1.45;
    }
    .cr-close-btn {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.15);
      background: rgba(30, 41, 59, 0.65);
      color: #cbd5e1;
      font-size: 16px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: all 0.15s;
    }
    .cr-close-btn:hover {
      background: rgba(51, 65, 85, 0.9);
      color: #fff;
    }

    /* 2-Column Scrollable Mission Grid */
    .cr-mission-list {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 11px;
      max-height: 64vh;
      overflow-y: auto;
      padding-right: 4px;
    }
    @media (max-width: 700px) {
      .cr-mission-list {
        grid-template-columns: 1fr;
      }
    }
    .cr-mission-list::-webkit-scrollbar {
      width: 6px;
    }
    .cr-mission-list::-webkit-scrollbar-thumb {
      background: rgba(148, 163, 184, 0.35);
      border-radius: 999px;
    }
    .cr-mission-card {
      border-radius: 15px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(20, 29, 48, 0.74);
      padding: 13px 15px;
      cursor: pointer;
      transition: transform 0.14s, border-color 0.15s, background 0.15s;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .cr-mission-card.cr-completed {
      border-color: rgba(132, 204, 22, 0.35);
    }
    .cr-mission-card:hover {
      transform: translateY(-1px);
      border-color: rgba(132, 204, 22, 0.65);
      background: rgba(26, 39, 64, 0.9);
    }
    .cr-mission-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .cr-mission-title-wrap {
      display: flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
    }
    .cr-mission-name {
      font-size: 14px;
      font-weight: 700;
      color: #f8fafc;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cr-cat-badge {
      display: inline-flex;
      align-items: center;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.03em;
      white-space: nowrap;
      flex-shrink: 0;
      width: fit-content;
    }
    .cr-cat-underground { background: rgba(249, 115, 22, 0.2); border: 1px solid rgba(251, 146, 60, 0.45); color: #fdba74; }
    .cr-cat-surface { background: rgba(56, 189, 248, 0.2); border: 1px solid rgba(125, 211, 252, 0.45); color: #bae6fd; }
    .cr-cat-surface-reso { background: rgba(245, 158, 11, 0.2); border: 1px solid rgba(251, 191, 36, 0.45); color: #fde68a; }
    .cr-cat-mixed { background: rgba(132, 204, 22, 0.2); border: 1px solid rgba(163, 230, 53, 0.45); color: #d9f99d; }
    .cr-cat-ultimate { background: rgba(168, 85, 247, 0.24); border: 1px solid rgba(192, 132, 252, 0.55); color: #e9d5ff; }
    .cr-start-chip {
      padding: 4px 10px;
      border-radius: 999px;
      background: linear-gradient(135deg, #65a30d, #10b981);
      color: #ffffff;
      font-size: 11px;
      font-weight: 700;
      border: none;
      cursor: pointer;
      white-space: nowrap;
      box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
      flex-shrink: 0;
    }
    .cr-mission-route {
      font-size: 11.5px;
      color: #cbd5e1;
      line-height: 1.35;
    }
    .cr-mission-tip {
      font-size: 11px;
      color: #94a3b8;
      line-height: 1.35;
    }
    .cr-mission-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: auto;
      padding-top: 6px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      font-size: 10.5px;
      font-family: 'JetBrains Mono', monospace;
    }
    .cr-targets {
      display: flex;
      gap: 8px;
      color: #cbd5e1;
    }
    .cr-best-pill {
      color: #fde68a;
      font-weight: 600;
    }

    /* Live Race HUD */
    .cr-hud {
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 46;
    }
    .cr-hud-top {
      position: fixed;
      top: 66px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      pointer-events: auto;
    }
    .cr-timer-bar {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 16px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(10, 16, 29, 0.78);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      box-shadow: 0 12px 34px rgba(0, 0, 0, 0.48);
    }
    .cr-stopwatch {
      font-family: 'JetBrains Mono', monospace;
      font-size: 24px;
      font-weight: 800;
      letter-spacing: 0.02em;
      color: #ffffff;
      min-width: 108px;
      text-align: center;
    }
    .cr-divider {
      width: 1px;
      height: 22px;
      background: rgba(255, 255, 255, 0.14);
    }
    .cr-level-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      border: 1px solid rgba(255, 255, 255, 0.14);
    }
    .cr-level-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
    }
    .cr-dist {
      font-family: 'JetBrains Mono', monospace;
      font-size: 13px;
      font-weight: 700;
      color: #86efac;
      min-width: 62px;
      text-align: right;
    }
    .cr-stamina-wrap {
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 11px;
      color: #cbd5e1;
    }
    .cr-stamina-track {
      width: 68px;
      height: 7px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.14);
      overflow: hidden;
    }
    .cr-stamina-fill {
      height: 100%;
      width: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #38bdf8, #84cc16);
      transition: width 0.08s linear;
    }
    .cr-hud-btn {
      height: 28px;
      padding: 0 10px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(30, 41, 59, 0.72);
      color: #e2e8f0;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.14s;
    }
    .cr-hud-btn:hover {
      background: rgba(51, 65, 85, 0.92);
      color: #fff;
    }
    .cr-hud-btn-exit:hover {
      border-color: rgba(248, 113, 113, 0.6);
      color: #fecaca;
    }
    .cr-status-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      justify-content: center;
    }
    .cr-mission-tag {
      padding: 3px 11px;
      border-radius: 999px;
      background: rgba(12, 18, 32, 0.72);
      border: 1px solid rgba(255, 255, 255, 0.12);
      font-size: 11.5px;
      font-weight: 600;
      color: #e2e8f0;
    }
    .cr-alert-pill {
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 700;
    }
    .cr-alert-train {
      background: rgba(16, 185, 129, 0.24);
      border: 1px solid rgba(52, 211, 153, 0.5);
      color: #a7f3d0;
    }
    .cr-alert-snow {
      background: rgba(56, 189, 248, 0.22);
      border: 1px solid rgba(125, 211, 252, 0.45);
      color: #bae6fd;
    }

    /* Center-Bottom Prominent Interaction Prompt */
    .cr-prompt {
      position: fixed;
      bottom: 120px;
      left: 50%;
      transform: translateX(-50%);
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 11px 20px;
      border-radius: 999px;
      border: 1px solid rgba(250, 204, 21, 0.65);
      background: rgba(10, 16, 30, 0.88);
      backdrop-filter: blur(14px);
      box-shadow: 0 12px 36px rgba(0, 0, 0, 0.55), 0 0 24px rgba(250, 204, 21, 0.22);
      font-size: 14px;
      font-weight: 700;
      color: #fef9c3;
      animation: crPulse 1.5s ease-in-out infinite;
    }
    .cr-keycap {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 26px;
      height: 26px;
      padding: 0 7px;
      border-radius: 7px;
      background: linear-gradient(180deg, #facc15, #ca8a04);
      color: #090d16;
      font-family: 'JetBrains Mono', monospace;
      font-size: 13px;
      font-weight: 800;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
    }
    @keyframes crPulse {
      0%, 100% { transform: translateX(-50%) scale(1); }
      50% { transform: translateX(-50%) scale(1.03); }
    }

    /* Bottom Controls Strip */
    .cr-controls-strip {
      position: fixed;
      bottom: 72px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 7px 16px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.13);
      background: rgba(10, 16, 29, 0.72);
      backdrop-filter: blur(14px);
      font-size: 11.5px;
      color: #cbd5e1;
      white-space: nowrap;
    }
    .cr-kbd {
      display: inline-block;
      padding: 1px 6px;
      border-radius: 5px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: rgba(255, 255, 255, 0.08);
      font-family: 'JetBrains Mono', monospace;
      font-size: 10.5px;
      font-weight: 700;
      color: #f8fafc;
      margin-right: 4px;
    }

    /* Victory Card */
    .cr-victory {
      text-align: center;
      width: min(470px, 94vw);
    }
    .cr-medal-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 7px 18px;
      border-radius: 999px;
      font-size: 15px;
      font-weight: 800;
      letter-spacing: 0.04em;
      margin: 6px 0 12px;
    }
    .cr-medal-gold { background: rgba(234, 179, 8, 0.22); border: 1px solid rgba(250, 204, 21, 0.6); color: #fef08a; }
    .cr-medal-silver { background: rgba(148, 163, 184, 0.22); border: 1px solid rgba(203, 213, 225, 0.55); color: #e2e8f0; }
    .cr-medal-bronze { background: rgba(217, 119, 6, 0.22); border: 1px solid rgba(245, 158, 11, 0.55); color: #fed7aa; }
    .cr-medal-finish { background: rgba(16, 185, 129, 0.2); border: 1px solid rgba(52, 211, 153, 0.5); color: #a7f3d0; }

    .cr-victory-time {
      font-family: 'JetBrains Mono', monospace;
      font-size: 46px;
      font-weight: 800;
      color: #ffffff;
      letter-spacing: -0.02em;
      line-height: 1.05;
    }
    .cr-best-row {
      margin-top: 8px;
      font-size: 12.5px;
      color: #94a3b8;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    .cr-new-record {
      padding: 2px 9px;
      border-radius: 999px;
      background: rgba(250, 204, 21, 0.24);
      border: 1px solid rgba(250, 204, 21, 0.55);
      color: #fef08a;
      font-size: 11px;
      font-weight: 800;
    }
    .cr-route-badges {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 8px;
      margin: 18px 0 22px;
    }
    .cr-route-chip {
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(30, 41, 59, 0.72);
      color: #e2e8f0;
    }
    .cr-victory-actions {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 10px;
    }
    .cr-btn-primary {
      padding: 10px 18px;
      border-radius: 12px;
      border: none;
      background: linear-gradient(135deg, #65a30d, #10b981);
      color: #ffffff;
      font-size: 13.5px;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 6px 20px rgba(16, 185, 129, 0.35);
      transition: transform 0.12s;
    }
    .cr-btn-primary:hover { transform: translateY(-1px); }
    .cr-btn-secondary {
      padding: 10px 16px;
      border-radius: 12px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(30, 41, 59, 0.78);
      color: #e2e8f0;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.14s;
    }
    .cr-btn-secondary:hover { background: rgba(51, 65, 85, 0.92); color: #fff; }

    /* Mobile Touch Controls (Virtual Thumb Joystick + Action Buttons) */
    .cr-touch-controls {
      display: none;
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 47;
    }
    .cr-joy-base {
      position: fixed;
      left: calc(20px + env(safe-area-inset-left, 0px));
      bottom: calc(74px + env(safe-area-inset-bottom, 0px));
      width: 112px;
      height: 112px;
      border-radius: 50%;
      background: rgba(10, 16, 30, 0.56);
      border: 1.5px solid rgba(255, 255, 255, 0.22);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: auto;
      touch-action: none;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
    }
    .cr-joy-knob {
      width: 46px;
      height: 46px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 35%, #ffffff, #94a3b8);
      border: 2px solid rgba(56, 189, 248, 0.75);
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5);
      pointer-events: none;
      transform: translate(0px, 0px);
    }
    .cr-touch-actions {
      position: fixed;
      right: calc(18px + env(safe-area-inset-right, 0px));
      bottom: calc(74px + env(safe-area-inset-bottom, 0px));
      display: grid;
      grid-template-columns: 56px 56px;
      gap: 10px;
      align-items: center;
      pointer-events: auto;
      touch-action: none;
    }
    .cr-tbtn {
      width: 56px;
      height: 56px;
      border-radius: 50%;
      border: 1.5px solid rgba(255, 255, 255, 0.24);
      background: rgba(10, 16, 30, 0.72);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      color: #f8fafc;
      font-size: 18px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      touch-action: none;
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.48);
      transition: transform 0.1s, background 0.14s, border-color 0.14s;
    }
    .cr-tbtn:active { transform: scale(0.93); }
    .cr-tbtn-action {
      grid-column: 1 / -1;
      justify-self: end;
      width: 66px;
      height: 66px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 22px;
      border-color: rgba(250, 204, 21, 0.5);
      color: #fef08a;
    }
    .cr-tbtn-action.cr-ready {
      background: linear-gradient(135deg, #d97706, #facc15);
      color: #090d16;
      border-color: #fef08a;
      box-shadow: 0 0 22px rgba(250, 204, 21, 0.55);
    }
    .cr-tbtn-sprint.cr-active {
      background: linear-gradient(135deg, #0284c7, #38bdf8);
      color: #06101f;
      border-color: #bae6fd;
    }
    .cr-prompt {
      pointer-events: auto;
      cursor: pointer;
    }

    @media (pointer: coarse), (max-width: 820px) {
      .cr-controls-strip { display: none !important; }
      .cr-touch-controls { display: block; }
      .cr-hud-top {
        top: calc(86px + env(safe-area-inset-top, 0px));
        width: calc(100vw - 16px);
      }
      .cr-timer-bar {
        flex-wrap: wrap;
        justify-content: center;
        gap: 6px 8px;
        padding: 6px 10px;
        border-radius: 16px;
      }
      .cr-stopwatch { font-size: 18px; min-width: 84px; }
      .cr-divider { display: none; }
      .cr-dist { font-size: 12px; min-width: 48px; }
      .cr-stamina-track { width: 48px; }
      .cr-hud-btn { height: 26px; padding: 0 8px; font-size: 11px; }
      .cr-prompt {
        bottom: calc(202px + env(safe-area-inset-bottom, 0px));
        max-width: calc(100vw - 24px);
        padding: 8px 14px;
        font-size: 12.5px;
      }
      .cr-modal {
        padding: 14px 14px;
        border-radius: 18px;
        width: calc(100vw - 20px);
      }
      .cr-title { font-size: 18px; }
    }
    @media (max-width: 600px) {
      .cr-modal-head {
        flex-direction: column;
        align-items: stretch;
        gap: 10px;
        margin-bottom: 12px;
      }
      .cr-head-right {
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
      }
      .cr-mission-list {
        grid-template-columns: 1fr;
        overflow-x: hidden;
        padding-right: 2px;
      }
      .cr-mission-card {
        min-width: 0;
        padding: 12px;
      }
      .cr-mission-top {
        gap: 8px;
      }
      .cr-mission-name {
        font-size: 13.5px;
      }
      .cr-start-chip {
        padding: 4px 10px;
        font-size: 11px;
        flex-shrink: 0;
      }
      .cr-mission-meta {
        gap: 6px;
        flex-wrap: wrap;
      }
      .cr-targets {
        gap: 6px;
        font-size: 10.5px;
      }
      .cr-best-pill {
        font-size: 10.5px;
      }
    }
  `;
  document.head.appendChild(style);
}

export function createGameUI({
  onStartMission,
  onExit,
  onToggleCam,
  onTouchMove,
  onTouchSprint,
  onTouchInteract,
} = {}) {
  injectStyles();

  const root = document.createElement('div');
  root.className = 'cr-root';
  document.body.appendChild(root);

  // 1. Mission Picker Modal
  const menuBackdrop = document.createElement('div');
  menuBackdrop.className = 'cr-backdrop cr-hidden';
  menuBackdrop.innerHTML = `
    <div class="cr-modal" role="dialog" aria-label="Chrono RÉSO — 10 Défis Montréal">
      <div class="cr-modal-head">
        <div>
          <div class="cr-kicker">Mode Course • 10 Défis • 4 Niveaux en Direct</div>
          <div class="cr-title">🏃 Chrono RÉSO — Montréal</div>
          <div class="cr-sub">Choisissez parmi 10 parcours souterrains et en surface entre le RÉSO, REM, EXO, STM et les rues du centre-ville.</div>
        </div>
        <div class="cr-head-right">
          <div class="cr-progress-pill" data-el="progress-pill">🏆 0 / 10 défis complétés</div>
          <button class="cr-close-btn" type="button" data-action="close-menu" title="Fermer">✕</button>
        </div>
      </div>
      <div class="cr-mission-list" data-el="mission-list"></div>
    </div>
  `;
  root.appendChild(menuBackdrop);

  // 2. Live Race HUD
  const hud = document.createElement('div');
  hud.className = 'cr-hud cr-hidden';
  hud.innerHTML = `
    <div class="cr-hud-top">
      <div class="cr-timer-bar">
        <div class="cr-stopwatch" data-el="timer">00:00.0</div>
        <div class="cr-divider"></div>
        <div class="cr-level-pill" data-el="level-pill">
          <span class="cr-level-dot" data-el="level-dot"></span>
          <span data-el="level-label">N-2 Quais</span>
        </div>
        <div class="cr-dist" data-el="dist">-- m</div>
        <div class="cr-divider"></div>
        <div class="cr-stamina-wrap" title="Endurance Sprint (Shift)">
          <span>⚡</span>
          <div class="cr-stamina-track"><div class="cr-stamina-fill" data-el="stamina-fill"></div></div>
        </div>
        <button class="cr-hud-btn" type="button" data-action="toggle-cam">🎥 Caméra</button>
        <button class="cr-hud-btn cr-hud-btn-exit" type="button" data-action="exit-hud">✕ Quitter</button>
      </div>
      <div class="cr-status-row">
        <div class="cr-mission-tag" data-el="mission-title">🏒 REM → Centre Bell</div>
        <div class="cr-alert-pill cr-alert-train cr-hidden" data-el="train-pill"></div>
        <div class="cr-alert-pill cr-alert-snow cr-hidden" data-el="snow-pill">❄️ Neige en surface (-35%)</div>
      </div>
    </div>
    <div class="cr-prompt cr-hidden" data-el="prompt">
      <span class="cr-keycap">E</span>
      <span data-el="prompt-text"></span>
    </div>
    <div class="cr-controls-strip">
      <span><span class="cr-kbd">WASD</span>Bouger</span>
      <span>•</span>
      <span><span class="cr-kbd">Shift</span>Sprint</span>
      <span>•</span>
      <span><span class="cr-kbd">E</span>Escalier / Train</span>
      <span>•</span>
      <span><span class="cr-kbd">V</span>Caméra</span>
      <span>•</span>
      <span><span class="cr-kbd">Esc</span>Quitter</span>
    </div>
    <div class="cr-touch-controls" data-el="touch-controls">
      <div class="cr-joy-base" data-el="joy-base" aria-label="Joystick déplacement">
        <div class="cr-joy-knob" data-el="joy-knob"></div>
      </div>
      <div class="cr-touch-actions">
        <button class="cr-tbtn cr-tbtn-action" type="button" data-touch="interact" title="Escalier / Train">E</button>
        <button class="cr-tbtn cr-tbtn-sprint" type="button" data-touch="sprint" title="Sprint">⚡</button>
        <button class="cr-tbtn" type="button" data-touch="cam" title="Changer de caméra">📷</button>
      </div>
    </div>
  `;
  root.appendChild(hud);

  // 3. Victory Card Modal
  const victoryBackdrop = document.createElement('div');
  victoryBackdrop.className = 'cr-backdrop cr-hidden';
  victoryBackdrop.innerHTML = `
    <div class="cr-modal cr-victory" role="dialog" aria-label="Chrono RÉSO — Arrivée">
      <div class="cr-kicker">Arrivée Atteinte !</div>
      <div class="cr-title" data-el="v-mission">🏒 REM → Centre Bell</div>
      <div class="cr-medal-badge cr-medal-gold" data-el="v-medal">🥇 OR</div>
      <div class="cr-victory-time" data-el="v-time">00:38.4</div>
      <div class="cr-best-row">
        <span data-el="v-best">Record : 00:38.4</span>
        <span class="cr-new-record cr-hidden" data-el="v-record-tag">★ NOUVEAU RECORD</span>
      </div>
      <div class="cr-route-badges" data-el="v-routes"></div>
      <div class="cr-victory-actions">
        <button class="cr-btn-primary" type="button" data-action="replay">↻ Rejouer</button>
        <button class="cr-btn-secondary" type="button" data-action="next-mission">Mission suivante →</button>
        <button class="cr-btn-secondary" type="button" data-action="open-menu">Missions</button>
        <button class="cr-btn-secondary" type="button" data-action="exit-victory">Quitter</button>
      </div>
    </div>
  `;
  root.appendChild(victoryBackdrop);

  // Cached DOM references
  const elMissionList = menuBackdrop.querySelector('[data-el="mission-list"]');
  const elProgressPill = menuBackdrop.querySelector('[data-el="progress-pill"]');
  const elTimer = hud.querySelector('[data-el="timer"]');
  const elLevelPill = hud.querySelector('[data-el="level-pill"]');
  const elLevelDot = hud.querySelector('[data-el="level-dot"]');
  const elLevelLabel = hud.querySelector('[data-el="level-label"]');
  const elDist = hud.querySelector('[data-el="dist"]');
  const elStaminaFill = hud.querySelector('[data-el="stamina-fill"]');
  const elMissionTitle = hud.querySelector('[data-el="mission-title"]');
  const elTrainPill = hud.querySelector('[data-el="train-pill"]');
  const elSnowPill = hud.querySelector('[data-el="snow-pill"]');
  const elPrompt = hud.querySelector('[data-el="prompt"]');
  const elPromptText = hud.querySelector('[data-el="prompt-text"]');
  const elJoyBase = hud.querySelector('[data-el="joy-base"]');
  const elJoyKnob = hud.querySelector('[data-el="joy-knob"]');
  const elTouchAction = hud.querySelector('[data-touch="interact"]');
  const elTouchSprint = hud.querySelector('[data-touch="sprint"]');
  const elTouchCam = hud.querySelector('[data-touch="cam"]');

  const elVMission = victoryBackdrop.querySelector('[data-el="v-mission"]');
  const elVMedal = victoryBackdrop.querySelector('[data-el="v-medal"]');
  const elVTime = victoryBackdrop.querySelector('[data-el="v-time"]');
  const elVBest = victoryBackdrop.querySelector('[data-el="v-best"]');
  const elVRecordTag = victoryBackdrop.querySelector('[data-el="v-record-tag"]');
  const elVRoutes = victoryBackdrop.querySelector('[data-el="v-routes"]');

  let lastMissionId = CHRONO_MISSIONS[0].id;
  let lastRenderedLevel = '';
  let lastRenderedPrompt = '';

  function renderMissionList() {
    const bests = loadBests();
    const completedCount = CHRONO_MISSIONS.reduce((acc, m) => acc + (Number.isFinite(bests[m.id]) ? 1 : 0), 0);
    elProgressPill.textContent = `🏆 ${completedCount} / ${CHRONO_MISSIONS.length} défis complétés`;

    elMissionList.innerHTML = CHRONO_MISSIONS.map((m) => {
      const hasBest = Number.isFinite(bests[m.id]);
      const best = hasBest ? `✓ ${formatChronoTime(bests[m.id])}` : 'Non complété';
      const catCls = CATEGORY_CLASS[m.category] || 'cr-cat-mixed';
      return `
        <div class="cr-mission-card${hasBest ? ' cr-completed' : ''}" data-mission-id="${m.id}">
          <div class="cr-mission-top">
            <div class="cr-mission-title-wrap">
              <div class="cr-mission-name">${m.title}</div>
            </div>
            <button class="cr-start-chip" type="button" data-mission-id="${m.id}">▶ Jouer</button>
          </div>
          <span class="cr-cat-badge ${catCls}">${m.category}</span>
          <div class="cr-mission-route">${m.routeDesc}</div>
          <div class="cr-mission-tip">${m.tip}</div>
          <div class="cr-mission-meta">
            <div class="cr-targets">
              <span>🥇 ${m.gold}s</span>
              <span>🥈 ${m.silver}s</span>
              <span>🥉 ${m.bronze}s</span>
            </div>
            <div class="cr-best-pill">${best}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  // Event listeners
  menuBackdrop.addEventListener('click', (e) => {
    const closeBtn = e.target.closest('[data-action="close-menu"]');
    if (closeBtn || e.target === menuBackdrop) {
      hideAll();
      if (onExit) onExit();
      return;
    }
    const card = e.target.closest('[data-mission-id]');
    if (card) {
      const mId = card.dataset.missionId;
      lastMissionId = mId;
      menuBackdrop.classList.add('cr-hidden');
      victoryBackdrop.classList.add('cr-hidden');
      hud.classList.remove('cr-hidden');
      if (onStartMission) onStartMission(mId);
    }
  });

  hud.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    if (btn.dataset.action === 'toggle-cam' && onToggleCam) onToggleCam();
    if (btn.dataset.action === 'exit-hud') {
      hideAll();
      if (onExit) onExit();
    }
  });

  // Tapping the floating [E] prompt also triggers interaction on mobile
  elPrompt.addEventListener('click', () => {
    if (onTouchInteract) onTouchInteract();
  });

  // Virtual thumb joystick (multi-touch safe via pointerId)
  let joyPointerId = null;
  const JOY_MAX_R = 36;
  function updateJoyFromPointer(clientX, clientY) {
    const rect = elJoyBase.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > JOY_MAX_R) {
      dx = (dx / dist) * JOY_MAX_R;
      dy = (dy / dist) * JOY_MAX_R;
    }
    elJoyKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    if (onTouchMove) onTouchMove(dx / JOY_MAX_R, dy / JOY_MAX_R);
  }
  function resetJoy() {
    joyPointerId = null;
    elJoyKnob.style.transform = 'translate(0px, 0px)';
    if (onTouchMove) onTouchMove(0, 0);
  }
  elJoyBase.addEventListener('pointerdown', (e) => {
    if (joyPointerId !== null) return;
    e.stopPropagation();
    joyPointerId = e.pointerId;
    elJoyBase.setPointerCapture?.(e.pointerId);
    updateJoyFromPointer(e.clientX, e.clientY);
  });
  elJoyBase.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.stopPropagation();
    updateJoyFromPointer(e.clientX, e.clientY);
  });
  elJoyBase.addEventListener('pointerup', (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.stopPropagation();
    resetJoy();
  });
  elJoyBase.addEventListener('pointercancel', (e) => {
    if (e.pointerId !== joyPointerId) return;
    resetJoy();
  });

  // Mobile action buttons (E interact, ⚡ sprint hold, 📷 camera toggle)
  elTouchAction.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (onTouchInteract) onTouchInteract();
  });
  let sprintPointerId = null;
  elTouchSprint.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    sprintPointerId = e.pointerId;
    elTouchSprint.setPointerCapture?.(e.pointerId);
    elTouchSprint.classList.add('cr-active');
    if (onTouchSprint) onTouchSprint(true);
  });
  const endSprintTouch = (e) => {
    if (e.pointerId !== sprintPointerId) return;
    sprintPointerId = null;
    elTouchSprint.classList.remove('cr-active');
    if (onTouchSprint) onTouchSprint(false);
  };
  elTouchSprint.addEventListener('pointerup', endSprintTouch);
  elTouchSprint.addEventListener('pointercancel', endSprintTouch);
  elTouchCam.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (onToggleCam) onToggleCam();
  });

  victoryBackdrop.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const act = btn.dataset.action;
    if (act === 'replay') {
      victoryBackdrop.classList.add('cr-hidden');
      hud.classList.remove('cr-hidden');
      if (onStartMission) onStartMission(lastMissionId);
    } else if (act === 'next-mission') {
      const idx = CHRONO_MISSIONS.findIndex((m) => m.id === lastMissionId);
      const next = CHRONO_MISSIONS[(idx + 1 + CHRONO_MISSIONS.length) % CHRONO_MISSIONS.length];
      lastMissionId = next.id;
      victoryBackdrop.classList.add('cr-hidden');
      hud.classList.remove('cr-hidden');
      if (onStartMission) onStartMission(next.id);
    } else if (act === 'open-menu') {
      showMenu();
    } else if (act === 'exit-victory') {
      hideAll();
      if (onExit) onExit();
    }
  });

  function hideAll() {
    menuBackdrop.classList.add('cr-hidden');
    hud.classList.add('cr-hidden');
    victoryBackdrop.classList.add('cr-hidden');
  }

  function showMenu() {
    renderMissionList();
    hud.classList.add('cr-hidden');
    victoryBackdrop.classList.add('cr-hidden');
    menuBackdrop.classList.remove('cr-hidden');
  }

  function updateHud({
    timeSec = 0,
    level = 'rail',
    stamina = 100,
    promptText = '',
    missionTitle = '',
    distMeters = 0,
    boardedTrain = null,
    snowPenalty = false,
  } = {}) {
    if (hud.classList.contains('cr-hidden')) {
      menuBackdrop.classList.add('cr-hidden');
      victoryBackdrop.classList.add('cr-hidden');
      hud.classList.remove('cr-hidden');
    }

    elTimer.textContent = formatChronoTime(timeSec);
    elDist.textContent = `${Math.max(0, Math.round(distMeters))} m`;

    if (missionTitle && elMissionTitle.textContent !== missionTitle) {
      elMissionTitle.textContent = missionTitle;
    }

    if (level !== lastRenderedLevel) {
      lastRenderedLevel = level;
      const meta = LEVEL_META[level] || LEVEL_META.reso;
      elLevelLabel.textContent = meta.label;
      elLevelDot.style.background = meta.color;
      elLevelPill.style.background = meta.bg;
      elLevelPill.style.color = meta.color;
    }

    // Normalize stamina whether passed as 0..1 or 0..100
    const pct = stamina <= 1.001 && stamina >= 0 ? stamina * 100 : stamina;
    elStaminaFill.style.width = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;

    if (boardedTrain) {
      const label = typeof boardedTrain === 'string' ? boardedTrain : (boardedTrain.code || boardedTrain.network || 'Train');
      elTrainPill.textContent = `🚆 À bord : ${label}`;
      elTrainPill.classList.remove('cr-hidden');
    } else {
      elTrainPill.classList.add('cr-hidden');
    }

    elSnowPill.classList.toggle('cr-hidden', !snowPenalty);

    const cleanPrompt = (promptText || '').replace(/^\[E\]\s*/i, '').trim();
    if (cleanPrompt !== lastRenderedPrompt) {
      lastRenderedPrompt = cleanPrompt;
      if (cleanPrompt) {
        elPromptText.textContent = cleanPrompt;
        elPrompt.classList.remove('cr-hidden');
        elTouchAction.classList.add('cr-ready');
      } else {
        elPrompt.classList.add('cr-hidden');
        elTouchAction.classList.remove('cr-ready');
      }
    }
  }

  function showVictory({
    timeSec = 0,
    mission = null,
    medal = null,
    isBest = undefined,
    bestTime = undefined,
    usedMetro = false,
    usedReso = false,
    usedStreet = false,
  } = {}) {
    const missionId = typeof mission === 'string' ? mission : (mission && mission.id) || lastMissionId;
    const missionObj = CHRONO_MISSIONS.find((m) => m.id === missionId) || (typeof mission === 'object' ? mission : CHRONO_MISSIONS[0]);
    lastMissionId = missionObj.id;

    // Persist personal best if not already handled externally
    const saved = saveBest(missionObj.id, timeSec);
    const finalIsBest = typeof isBest === 'boolean' ? isBest : saved.isBest;
    const finalBestTime = Number.isFinite(bestTime) ? Math.min(bestTime, saved.bestTime) : saved.bestTime;

    const medalInfo = formatMedal(medal, timeSec, missionObj);
    elVMission.textContent = (mission && mission.title) || missionObj.title;
    elVMedal.textContent = medalInfo.text;
    elVMedal.className = `cr-medal-badge ${medalInfo.cls}`;
    elVTime.textContent = formatChronoTime(timeSec);
    elVBest.textContent = `Record personnel : ${formatChronoTime(finalBestTime)}`;
    elVRecordTag.classList.toggle('cr-hidden', !finalIsBest);

    const badges = [];
    if (usedReso) badges.push('<span class="cr-route-chip">🏛️ RÉSO</span>');
    if (usedMetro) badges.push('<span class="cr-route-chip">🚇 Métro STM</span>');
    if (usedStreet) badges.push('<span class="cr-route-chip">🏙️ Rue</span>');
    if (!badges.length) badges.push('<span class="cr-route-chip">🚆 Direct</span>');
    elVRoutes.innerHTML = badges.join('');

    menuBackdrop.classList.add('cr-hidden');
    hud.classList.add('cr-hidden');
    victoryBackdrop.classList.remove('cr-hidden');
  }

  return { showMenu, hideAll, updateHud, showVictory };
}

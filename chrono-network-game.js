import * as THREE from 'three';
import { latLonToWorld, METERS_PER_UNIT } from './geo.js';

const STORAGE_KEY = 'chrono_grand_mtl_bests_v1';

const PRESET_MISSIONS = [
  {
    id: 'brossard-montmorency',
    title: '🚇 Rive-Sud → Laval',
    desc: 'Brossard (REM) → Gare Centrale / Bonaventure → Montmorency (Orange)',
    startName: 'Brossard',
    goalName: 'Montmorency',
    gold: 55,
    silver: 80,
    bronze: 115,
  },
  {
    id: 'brossard-yul',
    title: '✈️ Express Aéroport YUL',
    desc: 'Brossard (REM) → Pont Champlain → Tunnel Mont-Royal → YUL Aéroport',
    startName: 'Brossard',
    goalName: 'YUL–Aéroport-Montréal-Trudeau',
    gold: 42,
    silver: 62,
    bronze: 90,
  },
  {
    id: 'longueuil-edouard',
    title: '🎓 Express Campus',
    desc: 'Longueuil (Jaune) → Berri-UQAM → McGill → Édouard-Montpetit (REM/Bleue)',
    startName: 'Longueuil–Université-de-Sherbrooke',
    goalName: 'Édouard-Montpetit',
    gold: 48,
    silver: 72,
    bronze: 105,
  },
  {
    id: 'anse-honore',
    title: '🌉 Ouest-de-l\'Île → Est',
    desc: 'Anse-à-l\'Orme (REM A2) → McGill → Honoré-Beaugrand (Verte)',
    startName: 'Anse-à-l\'Orme',
    goalName: 'Honoré-Beaugrand',
    gold: 62,
    silver: 90,
    bronze: 130,
  },
  {
    id: 'deux-montagnes-cote-vertu',
    title: '❄️ Nord-Sud Intégral',
    desc: 'Deux-Montagnes (REM A1) → Édouard-Montpetit → Snowdon → Côte-Vertu',
    startName: 'Deux-Montagnes',
    goalName: 'Côte-Vertu',
    gold: 60,
    silver: 88,
    bronze: 125,
  },
];

const LINE_COLORS = {
  'stm-1': '#009E49',
  'stm-2': '#F38221',
  'stm-4': '#FFD400',
  'stm-5': '#0083CA',
  'rem-a1': '#7AC143',
  'rem-a2': '#7AC143',
  'rem-a3': '#7AC143',
};

/**
 * Full 94-Station Chrono Transit Game (STM + REM):
 * Ride real 3D STM & REM lines, execute intermodal transfers (Gare Centrale <-> Bonaventure,
 * McGill, Édouard-Montpetit, Berri-UQAM, Lionel-Groulx, Jean-Talon, Snowdon), and beat the clock!
 */
export function createChronoNetworkGame({ scene, camera, controls, getNetworkData, onExit }) {
  const gameGroup = new THREE.Group();
  gameGroup.name = 'chronoNetworkGame';
  gameGroup.visible = false;
  scene.add(gameGroup);

  // 3D Avatar marker (glowing cyan commuter capsule + pulsing ring)
  const avatarGroup = new THREE.Group();
  const capsule = new THREE.Mesh(
    new THREE.CapsuleGeometry(2.2, 4.0, 6, 12),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  capsule.position.y = 4.2;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(5.5, 0.7, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.8;
  avatarGroup.add(capsule, ring);
  gameGroup.add(avatarGroup);

  // 3D Goal Beacon (tall golden beam at destination station)
  const goalGroup = new THREE.Group();
  const goalBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 4.2, 110, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  goalBeam.position.y = 55;
  const goalRing = new THREE.Mesh(
    new THREE.TorusGeometry(8.0, 1.1, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  goalRing.rotation.x = Math.PI / 2;
  goalRing.position.y = 2.0;
  goalGroup.add(goalBeam, goalRing);
  gameGroup.add(goalGroup);

  // Build floating HUD DOM lazily
  const overlay = document.createElement('div');
  overlay.id = 'chrono-net-overlay';
  overlay.className = 'chrono-net-overlay hidden';
  document.body.appendChild(overlay);

  let active = false;
  let state = 'MENU'; // MENU | AT_STATION | RIDING | WALKING | VICTORY
  let currentMission = null;
  let currentStation = null;
  let goalStation = null;
  let elapsedSec = 0;
  let stopsVisited = 0;
  let transfersDone = 0;

  // Riding / walking interpolation
  let rideState = null; // { line, stationIdx, dir, fromPos, toPos, segProgress, segDuration, stopAtNext }
  let walkState = null; // { targetStation, fromPos, toPos, progress, duration }

  function loadBests() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  function saveBest(id, sec) {
    const bests = loadBests();
    if (!bests[id] || sec < bests[id]) {
      bests[id] = Math.round(sec * 10) / 10;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bests));
    }
  }

  function stationPos(st) {
    const wx = st.world ? st.world[0] : latLonToWorld(st.lat, st.lon).x;
    const wz = st.world ? st.world[1] : latLonToWorld(st.lat, st.lon).z;
    const wy = (st.elevation_m || 0) / METERS_PER_UNIT;
    return new THREE.Vector3(wx, wy, wz);
  }

  function findStationByName(data, name) {
    const low = name.toLowerCase();
    return (
      data.stations.find((s) => s.name.toLowerCase() === low) ||
      data.stations.find((s) => s.name.toLowerCase().includes(low))
    );
  }

  function getStationById(data, id) {
    return data.stations.find((s) => s.id === id);
  }

  function getAvailableActions(data, st) {
    const actions = [];
    // 1. Train departures from this station on every line serving it
    data.lines.forEach((line) => {
      const idx = line.stations.findIndex((ref) => ref.station_id === st.id);
      if (idx === -1) return;
      const color = LINE_COLORS[line.id] || line.color || '#38bdf8';
      if (idx < line.stations.length - 1) {
        const terminus = line.stations[line.stations.length - 1].name;
        const nextName = line.stations[idx + 1].name;
        actions.push({
          type: 'ride',
          line,
          idx,
          dir: 1,
          color,
          label: `${line.network === 'REM' ? '🚆' : '🚇'} ${line.name.split('—')[0].trim()} → ${terminus}`,
          sub: `Prochain arrêt : ${nextName}`,
        });
      }
      if (idx > 0) {
        const terminus = line.stations[0].name;
        const nextName = line.stations[idx - 1].name;
        actions.push({
          type: 'ride',
          line,
          idx,
          dir: -1,
          color,
          label: `${line.network === 'REM' ? '🚆' : '🚇'} ${line.name.split('—')[0].trim()} → ${terminus}`,
          sub: `Prochain arrêt : ${nextName}`,
        });
      }
    });

    // 2. Intermodal walking transfers (STM <-> REM)
    (data.intermodal_transfers || []).forEach((tr) => {
      let targetName = null;
      if (st.name.toLowerCase() === tr.from.toLowerCase()) targetName = tr.to;
      else if (st.name.toLowerCase() === tr.to.toLowerCase()) targetName = tr.from;
      if (!targetName) return;
      const candidates = data.stations.filter(
        (s) => s.id !== st.id && s.name.toLowerCase() === targetName.toLowerCase()
      );
      candidates.forEach((target) => {
        actions.push({
          type: 'walk',
          target,
          via: tr.via,
          color: '#facc15',
          label: `🚶 Correspondance → ${target.name} (${target.network})`,
          sub: tr.via,
        });
      });
    });

    return actions;
  }

  function renderMenu() {
    const data = getNetworkData();
    if (!data) return;
    const bests = loadBests();
    overlay.className = 'chrono-net-overlay chrono-net-modal';
    overlay.innerHTML = `
      <div class="cn-card">
        <div class="cn-head">
          <div>
            <div class="cn-kicker">MODE GRAND MONTRÉAL • 94 STATIONS</div>
            <h2>🏆 Chrono STM + REM</h2>
          </div>
          <button class="cn-close" id="cn-close-menu">✕</button>
        </div>
        <p class="cn-intro">Montez à bord des vraies lignes STM & REM, réussissez vos correspondances (Gare Centrale, McGill, Berri-UQAM, Édouard-Montpetit, Snowdon…) et battez le chrono !</p>
        <div class="cn-mission-grid">
          ${PRESET_MISSIONS.map((m) => {
            const best = bests[m.id] ? `<span class="cn-best">Record : ${bests[m.id]}s</span>` : '';
            return `<button class="cn-mission-btn" data-mid="${m.id}">
              <div class="cn-m-top"><strong>${m.title}</strong>${best}</div>
              <div class="cn-m-desc">${m.desc}</div>
              <div class="cn-m-medals">🥇 ${m.gold}s • 🥈 ${m.silver}s • 🥉 ${m.bronze}s</div>
            </button>`;
          }).join('')}
          <button class="cn-mission-btn cn-random" data-mid="random">
            <div class="cn-m-top"><strong>🎲 Défi Aléatoire (94 stations)</strong></div>
            <div class="cn-m-desc">Deux stations tirées au hasard à travers tout le Grand Montréal !</div>
          </button>
        </div>
      </div>
    `;
    overlay.querySelector('#cn-close-menu')?.addEventListener('click', close);
    overlay.querySelectorAll('.cn-mission-btn').forEach((btn) => {
      btn.addEventListener('click', () => startMission(btn.dataset.mid));
    });
  }

  function renderHud() {
    const data = getNetworkData();
    if (!data || !currentMission || !currentStation || !goalStation) return;
    overlay.className = 'chrono-net-overlay chrono-net-hud';

    let bodyHtml = '';
    if (state === 'AT_STATION') {
      const actions = getAvailableActions(data, currentStation);
      bodyHtml = `
        <div class="cn-loc">📍 À quai : <strong>${currentStation.name}</strong> (${currentStation.network})</div>
        <div class="cn-actions">
          ${actions
            .map(
              (a, i) => `
            <button class="cn-act-btn" data-aidx="${i}" style="border-left: 4px solid ${a.color}">
              <div class="cn-act-lbl">${a.label}</div>
              <div class="cn-act-sub">${a.sub}</div>
            </button>`
            )
            .join('')}
        </div>`;
    } else if (state === 'RIDING' && rideState) {
      const nextRef = rideState.line.stations[rideState.stationIdx + rideState.dir];
      const nextName = nextRef ? nextRef.name : 'Terminus';
      bodyHtml = `
        <div class="cn-loc">🚆 À bord : <strong>${rideState.line.name}</strong></div>
        <div class="cn-riding-next">Prochain arrêt : <strong>${nextName}</strong></div>
        <button id="cn-alight-btn" class="cn-alight-btn ${rideState.stopAtNext ? 'armed' : ''}">
          ${rideState.stopAtNext ? '✅ Arrêt demandé — Descente à ' + nextName : '🛑 Demander l\'arrêt à ' + nextName}
        </button>`;
    } else if (state === 'WALKING' && walkState) {
      bodyHtml = `<div class="cn-loc">🚶 Correspondance en cours vers <strong>${walkState.targetStation.name}</strong>...</div>`;
    }

    overlay.innerHTML = `
      <div class="cn-hud-bar">
        <div class="cn-hud-top">
          <div>
            <div class="cn-hud-title">${currentMission.title}</div>
            <div class="cn-hud-goal">🎯 Objectif : <strong>${goalStation.name}</strong></div>
          </div>
          <div class="cn-hud-timer mono" id="cn-timer">${elapsedSec.toFixed(1)}s</div>
        </div>
        ${bodyHtml}
        <div class="cn-hud-foot">
          <span>Arrêts : <strong class="mono">${stopsVisited}</strong> • Corresp. : <strong class="mono">${transfersDone}</strong></span>
          <div style="display:flex;gap:6px">
            <button class="cn-mini-btn" id="cn-btn-menu">Missions</button>
            <button class="cn-mini-btn cn-quit" id="cn-btn-quit">Quitter</button>
          </div>
        </div>
      </div>
    `;

    overlay.querySelector('#cn-btn-menu')?.addEventListener('click', () => {
      state = 'MENU';
      renderMenu();
    });
    overlay.querySelector('#cn-btn-quit')?.addEventListener('click', close);

    if (state === 'AT_STATION') {
      const actions = getAvailableActions(data, currentStation);
      overlay.querySelectorAll('.cn-act-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const act = actions[Number(btn.dataset.aidx)];
          if (!act) return;
          if (act.type === 'ride') beginRide(act.line, act.idx, act.dir);
          else if (act.type === 'walk') beginWalk(act.target);
        });
      });
    } else if (state === 'RIDING') {
      overlay.querySelector('#cn-alight-btn')?.addEventListener('click', () => {
        if (rideState) {
          rideState.stopAtNext = !rideState.stopAtNext;
          renderHud();
        }
      });
    }
  }

  function renderVictory() {
    saveBest(currentMission.id, elapsedSec);
    const medal =
      elapsedSec <= currentMission.gold
        ? '🥇 MÉDAILLE D\'OR'
        : elapsedSec <= currentMission.silver
        ? '🥈 MÉDAILLE D\'ARGENT'
        : elapsedSec <= currentMission.bronze
        ? '🥉 MÉDAILLE DE BRONZE'
        : '🏁 TERMINÉ';
    overlay.className = 'chrono-net-overlay chrono-net-modal';
    overlay.innerHTML = `
      <div class="cn-card cn-victory">
        <div class="cn-kicker">${medal}</div>
        <h2>${currentMission.title}</h2>
        <div class="cn-big-time mono">${elapsedSec.toFixed(1)} s</div>
        <p class="cn-intro">Arrivée à <strong>${goalStation.name}</strong> en ${stopsVisited} arrêts et ${transfersDone} correspondance(s) !</p>
        <div style="display:flex;gap:10px;justify-content:center;margin-top:14px">
          <button class="cn-alight-btn armed" id="cn-replay">↻ Rejouer</button>
          <button class="cn-alight-btn" id="cn-more">🏆 Autres missions</button>
          <button class="cn-mini-btn cn-quit" id="cn-v-quit">Quitter</button>
        </div>
      </div>
    `;
    overlay.querySelector('#cn-replay')?.addEventListener('click', () => startMission(currentMission.id));
    overlay.querySelector('#cn-more')?.addEventListener('click', () => {
      state = 'MENU';
      renderMenu();
    });
    overlay.querySelector('#cn-v-quit')?.addEventListener('click', close);
  }

  function startMission(missionId) {
    const data = getNetworkData();
    if (!data || !data.stations.length) return;

    if (missionId === 'random') {
      const a = data.stations[Math.floor(Math.random() * data.stations.length)];
      let b = a;
      for (let tries = 0; tries < 20 && b.id === a.id; tries++) {
        b = data.stations[Math.floor(Math.random() * data.stations.length)];
      }
      currentMission = {
        id: 'random',
        title: `🎲 ${a.name} → ${b.name}`,
        desc: 'Défi aléatoire Grand Montréal',
        startName: a.name,
        goalName: b.name,
        gold: 55,
        silver: 85,
        bronze: 120,
      };
      currentStation = a;
      goalStation = b;
    } else {
      const preset = PRESET_MISSIONS.find((m) => m.id === missionId) || PRESET_MISSIONS[0];
      currentMission = preset;
      currentStation = findStationByName(data, preset.startName) || data.stations[0];
      goalStation = findStationByName(data, preset.goalName) || data.stations[data.stations.length - 1];
    }

    elapsedSec = 0;
    stopsVisited = 0;
    transfersDone = 0;
    rideState = null;
    walkState = null;
    state = 'AT_STATION';
    gameGroup.visible = true;

    const pStart = stationPos(currentStation);
    const pGoal = stationPos(goalStation);
    avatarGroup.position.copy(pStart);
    goalGroup.position.set(pGoal.x, Math.max(0, pGoal.y), pGoal.z);

    controls.target.copy(pStart);
    camera.position.set(pStart.x + 110, Math.max(20, pStart.y) + 120, pStart.z + 145);
    renderHud();
  }

  function beginRide(line, stationIdx, dir) {
    const data = getNetworkData();
    const nextIdx = stationIdx + dir;
    if (nextIdx < 0 || nextIdx >= line.stations.length) return;
    const fromSt = getStationById(data, line.stations[stationIdx].station_id);
    const toSt = getStationById(data, line.stations[nextIdx].station_id);
    if (!fromSt || !toSt) return;

    const fromPos = stationPos(fromSt);
    const toPos = stationPos(toSt);
    const dist = fromPos.distanceTo(toPos);
    // Crisp arcade speed (~2.2s to 5.5s per inter-station segment)
    const segDuration = Math.max(1.8, Math.min(5.5, dist / 140));

    rideState = {
      line,
      stationIdx,
      dir,
      fromPos,
      toPos,
      segProgress: 0,
      segDuration,
      stopAtNext: toSt.id === goalStation.id,
    };
    state = 'RIDING';
    renderHud();
  }

  function beginWalk(targetStation) {
    transfersDone += 1;
    walkState = {
      targetStation,
      fromPos: avatarGroup.position.clone(),
      toPos: stationPos(targetStation),
      progress: 0,
      duration: 2.6,
    };
    state = 'WALKING';
    renderHud();
  }

  function update(rawDt, elapsed) {
    if (!active) return;
    if (state === 'AT_STATION' || state === 'RIDING' || state === 'WALKING') {
      elapsedSec += rawDt;
      const timerEl = overlay.querySelector('#cn-timer');
      if (timerEl) timerEl.textContent = `${elapsedSec.toFixed(1)}s`;
    }

    // Pulse avatar & goal beacon
    const pulse = 1 + Math.sin(elapsed * 5) * 0.14;
    ring.scale.set(pulse, pulse, 1);
    goalRing.scale.set(pulse, pulse, 1);

    const data = getNetworkData();
    if (state === 'RIDING' && rideState && data) {
      rideState.segProgress += rawDt / rideState.segDuration;
      const t = Math.min(1, rideState.segProgress);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      avatarGroup.position.lerpVectors(rideState.fromPos, rideState.toPos, ease);

      // Smoothly chase avatar with camera
      controls.target.lerp(avatarGroup.position, 0.14);
      const desiredCam = new THREE.Vector3(
        avatarGroup.position.x + 115,
        Math.max(24, avatarGroup.position.y) + 125,
        avatarGroup.position.z + 145
      );
      camera.position.lerp(desiredCam, 0.08);

      if (t >= 1) {
        const arrivedIdx = rideState.stationIdx + rideState.dir;
        const arrivedSt = getStationById(data, rideState.line.stations[arrivedIdx].station_id);
        stopsVisited += 1;
        currentStation = arrivedSt;
        avatarGroup.position.copy(stationPos(arrivedSt));

        if (arrivedSt.id === goalStation.id) {
          state = 'VICTORY';
          rideState = null;
          renderVictory();
          return;
        }

        const nextIdx = arrivedIdx + rideState.dir;
        const hitTerminus = nextIdx < 0 || nextIdx >= rideState.line.stations.length;
        if (rideState.stopAtNext || hitTerminus) {
          state = 'AT_STATION';
          rideState = null;
          renderHud();
        } else {
          // Continue automatically to next stop on the same line
          beginRide(rideState.line, arrivedIdx, rideState.dir);
        }
      }
    } else if (state === 'WALKING' && walkState) {
      walkState.progress += rawDt / walkState.duration;
      const t = Math.min(1, walkState.progress);
      avatarGroup.position.lerpVectors(walkState.fromPos, walkState.toPos, t);
      controls.target.lerp(avatarGroup.position, 0.16);
      if (t >= 1) {
        currentStation = walkState.targetStation;
        walkState = null;
        if (currentStation.id === goalStation.id) {
          state = 'VICTORY';
          renderVictory();
        } else {
          state = 'AT_STATION';
          renderHud();
        }
      }
    }
  }

  function openMenu() {
    const data = getNetworkData();
    if (!data) return;
    active = true;
    state = 'MENU';
    overlay.classList.remove('hidden');
    renderMenu();
  }

  function close() {
    active = false;
    state = 'MENU';
    gameGroup.visible = false;
    overlay.classList.add('hidden');
    if (onExit) onExit();
  }

  return {
    openMenu,
    close,
    update,
    isActive: () => active,
  };
}

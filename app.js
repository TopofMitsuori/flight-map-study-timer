(() => {
  "use strict";

  const STORAGE_KEY_LOG = "airshow_study_timer_log_v1";
  const SCREENS = ["map-wide", "map-regional", "map-close", "info-telemetry", "info-eta"];
  const CYCLE_INTERVAL_MS = 12000;
  const TICKER_INTERVAL_MS = 5000;

  // ==================== State ====================
  const state = {
    routeId: "fuk-ngo",
    fromCode: "FUK",
    toCode: "NGO",
    totalDurationSec: 75 * 60,
    durationOverrideMins: null, // null = use route duration
    elapsedSec: 0,
    status: "idle", // "idle" | "running" | "paused" | "landed"
    lastTickMs: null,
    timerHandle: null,

    activeScreen: "map-wide",
    autoCycle: true,
    autoCycleHandle: null,

    autoDepartSec: 0,
    autoDepartHandle: null,

    tickerMode: 0, // 0 = departure time & ETE, 1 = dest time & ETA
    tickerHandle: null,

    soundEnabled: true,
    cruiseAltM: 10360,
    cruiseSpeedKmh: 840,

    // Geometry
    routePoints: [], // array of [lat, lng] unwrapped smoothly
    cumDistancesKm: [],
    totalDistanceKm: 0,
    hasUserPanned: false
  };

  // ==================== DOM ====================
  const el = {
    bezelFlight: document.getElementById("bezel-flight"),
    bezelPhase: document.getElementById("bezel-phase"),
    screenTabs: document.querySelectorAll(".screen-tab"),
    btnAutoCycle: document.getElementById("btn-autocycle"),
    btnSound: document.getElementById("btn-sound"),
    soundSvgOn: document.getElementById("sound-svg-on"),
    soundSvgOff: document.getElementById("sound-svg-off"),
    btnPlayPause: document.getElementById("btn-play-pause"),
    playIcon: document.getElementById("play-icon"),
    playLabel: document.getElementById("play-label"),
    btnReset: document.getElementById("btn-reset"),
    btnFullscreen: document.getElementById("btn-fullscreen"),

    layerMap: document.getElementById("layer-map"),
    layerTelemetry: document.getElementById("layer-telemetry"),
    layerEta: document.getElementById("layer-eta"),
    offlineBanner: document.getElementById("offline-banner"),

    hudFrom: document.getElementById("hud-from"),
    hudTo: document.getElementById("hud-to"),
    hudTimer: document.getElementById("hud-timer"),
    hudBarFill: document.getElementById("hud-bar-fill"),

    valAltitude: document.getElementById("val-altitude"),
    valSpeed: document.getElementById("val-speed"),
    valTemp: document.getElementById("val-temp"),
    valDistance: document.getElementById("val-distance"),
    valDestLocal: document.getElementById("val-dest-local"),
    valEtaClock: document.getElementById("val-eta-clock"),

    tickerLeft: document.getElementById("ticker-left"),
    tickerLeftLabel: document.getElementById("ticker-left-label"),
    tickerLeftValue: document.getElementById("ticker-left-value"),
    tickerRight: document.getElementById("ticker-right"),
    tickerRightLabel: document.getElementById("ticker-right-label"),
    tickerRightValue: document.getElementById("ticker-right-value"),

    arrivalOverlay: document.getElementById("arrival-overlay"),
    arrivalTitle: document.getElementById("arrival-title"),
    arrivalSubtitle: document.getElementById("arrival-subtitle"),
    arrivalDuration: document.getElementById("arrival-duration"),
    arrivalDistance: document.getElementById("arrival-distance"),
    arrivalTotalCount: document.getElementById("arrival-total-count"),
    arrivalMiles: document.getElementById("arrival-miles"),
    arrivalFop: document.getElementById("arrival-fop"),
    arrivalLsp: document.getElementById("arrival-lsp"),
    btnArrivalHome: document.getElementById("btn-arrival-home"),
    btnArrivalReturn: document.getElementById("btn-arrival-return"),

    btnHome: document.getElementById("btn-home"),
    boardLiveClock: document.getElementById("board-live-clock"),
    homeModal: document.getElementById("home-modal"),
    btnCloseModal: document.getElementById("btn-close-modal"),
    modalTabs: document.querySelectorAll(".modal-tab"),
    modalBodies: document.querySelectorAll(".modal-body"),
    durationChips: document.querySelectorAll("#duration-chips .chip"),
    inputCustomMins: document.getElementById("input-custom-mins"),
    routeGrid: document.getElementById("route-grid"),

    selectFrom: document.getElementById("select-from"),
    selectTo: document.getElementById("select-to"),
    btnSwapAirports: document.getElementById("btn-swap-airports"),
    inputRouteMins: document.getElementById("input-route-mins"),
    customPreview: document.getElementById("custom-preview"),
    btnApplyCustom: document.getElementById("btn-apply-custom"),

    logTotalFlights: document.getElementById("log-total-flights"),
    logTotalMins: document.getElementById("log-total-mins"),
    logTotalKm: document.getElementById("log-total-km"),
    logTotalMiles: document.getElementById("log-total-miles"),
    logTotalFop: document.getElementById("log-total-fop"),
    logTotalLsp: document.getElementById("log-total-lsp"),
    logStatusTier: document.getElementById("log-status-tier"),
    logStatusNote: document.getElementById("log-status-note"),
    logList: document.getElementById("log-list"),
    btnClearLog: document.getElementById("btn-clear-log")
  };

  // ==================== Math & Geo Helpers ====================
  const DEG2RAD = Math.PI / 180;
  const RAD2DEG = 180 / Math.PI;

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * DEG2RAD;
    const dLon = (lon2 - lon1) * DEG2RAD;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * DEG2RAD) * Math.cos(lat2 * DEG2RAD) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function bearingDeg(lat1, lon1, lat2, lon2) {
    const φ1 = lat1 * DEG2RAD;
    const φ2 = lat2 * DEG2RAD;
    const Δλ = (lon2 - lon1) * DEG2RAD;
    const y = Math.sin(Δλ) * Math.cos(φ2);
    const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
    return (Math.atan2(y, x) * RAD2DEG + 360) % 360;
  }

  // Spherical linear interpolation (great-circle)
  function sampleGreatCircle(from, to, steps = 96) {
    const φ1 = from.lat * DEG2RAD;
    const λ1 = from.lng * DEG2RAD;
    const φ2 = to.lat * DEG2RAD;
    const λ2 = to.lng * DEG2RAD;

    const x1 = Math.cos(φ1) * Math.cos(λ1);
    const y1 = Math.cos(φ1) * Math.sin(λ1);
    const z1 = Math.sin(φ1);
    const x2 = Math.cos(φ2) * Math.cos(λ2);
    const y2 = Math.cos(φ2) * Math.sin(λ2);
    const z2 = Math.sin(φ2);

    const dot = Math.max(-1, Math.min(1, x1 * x2 + y1 * y2 + z1 * z2));
    const ω = Math.acos(dot);
    if (ω < 1e-6) return [[from.lat, from.lng], [to.lat, to.lng]];

    const sinω = Math.sin(ω);
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = Math.sin((1 - t) * ω) / sinω;
      const b = Math.sin(t * ω) / sinω;
      const x = a * x1 + b * x2;
      const y = a * y1 + b * y2;
      const z = a * z1 + b * z2;
      const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) * RAD2DEG;
      let lng = Math.atan2(y, x) * RAD2DEG;
      pts.push([lat, lng]);
    }
    return unwrapLongitudes(pts);
  }

  function unwrapLongitudes(points) {
    if (points.length === 0) return points;
    const out = [[points[0][0], points[0][1]]];
    for (let i = 1; i < points.length; i++) {
      const prevLng = out[i - 1][1];
      let lng = points[i][1];
      while (lng - prevLng > 180) lng -= 360;
      while (lng - prevLng < -180) lng += 360;
      out.push([points[i][0], lng]);
    }
    return out;
  }

  // Smooth Catmull-Rom interpolation through curated waypoints
  function interpolateWaypoints(waypoints, samplesPerSeg = 12) {
    const raw = unwrapLongitudes(waypoints);
    if (raw.length <= 2) {
      return sampleGreatCircle(
        { lat: raw[0][0], lng: raw[0][1] },
        { lat: raw[1][0], lng: raw[1][1] },
        80
      );
    }
    const pts = [];
    for (let i = 0; i < raw.length - 1; i++) {
      const p0 = raw[Math.max(0, i - 1)];
      const p1 = raw[i];
      const p2 = raw[i + 1];
      const p3 = raw[Math.min(raw.length - 1, i + 2)];
      for (let s = 0; s < samplesPerSeg; s++) {
        const t = s / samplesPerSeg;
        const t2 = t * t;
        const t3 = t2 * t;
        const lat =
          0.5 *
          (2 * p1[0] +
            (-p0[0] + p2[0]) * t +
            (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
            (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
        const lng =
          0.5 *
          (2 * p1[1] +
            (-p0[1] + p2[1]) * t +
            (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
            (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
        pts.push([lat, lng]);
      }
    }
    pts.push(raw[raw.length - 1]);
    return pts;
  }

  function buildCumulativeDistances(pts) {
    const cum = [0];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += haversineKm(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
      cum.push(total);
    }
    return { cum, total };
  }

  function getPositionAtProgress(progress) {
    const p = Math.max(0, Math.min(1, progress));
    const targetDist = p * state.totalDistanceKm;
    const pts = state.routePoints;
    const cum = state.cumDistancesKm;

    if (pts.length < 2) {
      return { lat: pts[0][0], lng: pts[0][1], heading: 90, flown: pts, remaining: pts };
    }

    let idx = 0;
    while (idx < cum.length - 2 && cum[idx + 1] < targetDist) {
      idx++;
    }
    const d0 = cum[idx];
    const d1 = cum[idx + 1];
    const segFrac = d1 > d0 ? (targetDist - d0) / (d1 - d0) : 0;

    const lat = pts[idx][0] + (pts[idx + 1][0] - pts[idx][0]) * segFrac;
    const lng = pts[idx][1] + (pts[idx + 1][1] - pts[idx][1]) * segFrac;
    const heading = bearingDeg(pts[idx][0], pts[idx][1], pts[idx + 1][0], pts[idx + 1][1]);

    const flown = pts.slice(0, idx + 1);
    flown.push([lat, lng]);
    const remaining = [[lat, lng], ...pts.slice(idx + 1)];

    return { lat, lng, heading, flown, remaining };
  }

  // ==================== Time Formatting ====================
  function formatCountdown(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) {
      return `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
    }
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function formatETE(sec) {
    const totalMins = Math.max(0, Math.ceil(sec / 60));
    const h = Math.floor(totalMins / 60);
    const m = totalMins % 60;
    return `${h}:${String(m).padStart(2, "0")}`;
  }

  function formatLocalClock(date, timeZone) {
    try {
      const str = new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone
      }).format(date);
      return str.toLowerCase(); // matches "9:42 pm" style from screenshots
    } catch {
      const h = date.getHours();
      const m = String(date.getMinutes()).padStart(2, "0");
      const ampm = h >= 12 ? "pm" : "am";
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return `${h12}:${m} ${ampm}`;
    }
  }

  // ==================== Cabin Chime (CC0 audio file + Web Audio fallback) ====================
  const takeoffChimeAudio = new Audio("./assets/airplane_chime.ogg");
  takeoffChimeAudio.preload = "auto";
  takeoffChimeAudio.volume = 0.75;

  function playSynthChime(kind = "takeoff") {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = kind === "landing" ? [523.25, 659.25, 783.99] : [659.25, 523.25];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * 0.28;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.6);
      });
    } catch {
      // Ignore audio errors if blocked by browser autoplay policy
    }
  }

  function playCabinChime(kind = "takeoff") {
    if (!state.soundEnabled) return;
    if (kind === "takeoff") {
      try {
        takeoffChimeAudio.currentTime = 0;
        const p = takeoffChimeAudio.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => playSynthChime("takeoff"));
        }
        return;
      } catch {
        // Fall through to synth chime
      }
    }
    playSynthChime(kind);
  }

  // ==================== Telemetry Simulation ====================
  function computeTelemetry(progress) {
    if (state.status === "idle" && progress <= 0) {
      return {
        phase: "搭乗準備中",
        altitudeM: 0,
        speedKmh: 0,
        tempC: 18.0
      };
    }
    if (progress >= 1 || state.status === "landed") {
      return {
        phase: "到着",
        altitudeM: 0,
        speedKmh: 0,
        tempC: 16.5
      };
    }

    const maxAlt = state.cruiseAltM;
    const maxSpeed = state.cruiseSpeedKmh;
    let altFrac = 1;
    let speedFrac = 1;
    let phase = "巡航中";

    if (progress < 0.18) {
      const t = progress / 0.18;
      altFrac = Math.sin((t * Math.PI) / 2);
      speedFrac = 0.25 + 0.75 * Math.sin((t * Math.PI) / 2);
      phase = "上昇中";
    } else if (progress > 0.8) {
      const t = (1 - progress) / 0.2;
      altFrac = Math.pow(t, 0.82);
      speedFrac = 0.28 + 0.72 * Math.pow(t, 0.72);
      phase = progress > 0.92 ? "着陸態勢" : "降下中";
    } else {
      // subtle realistic cruise undulation
      altFrac = 0.992 + 0.008 * Math.sin(progress * 28);
      speedFrac = 0.985 + 0.015 * Math.cos(progress * 21);
      phase = "巡航中";
    }

    const altitudeM = Math.max(0, Math.round(maxAlt * altFrac));
    const speedKmh = Math.max(0, Math.round(maxSpeed * speedFrac));
    // Standard atmospheric lapse rate (~6.5°C per 1,000 m) from sea level ~15°C
    const tempC = 15.0 - (altitudeM / 1000) * 6.5;

    return { phase, altitudeM, speedKmh, tempC };
  }

  // ==================== Map Setup (Leaflet + ESRI World Imagery) ====================
  let map = null;
  let flownLine = null;
  let flownGlow = null;
  let remainingLine = null;
  let originMarker = null;
  let destMarker = null;
  let planeMarker = null;
  let labelLayer = null;
  let tileErrorCount = 0;

  function createCrosshairIcon() {
    return L.divIcon({
      className: "airport-crosshair",
      iconSize: [24, 24],
      iconAnchor: [12, 12],
      html: `
        <svg viewBox="0 0 24 24" width="22" height="22">
          <circle cx="12" cy="12" r="5.5" fill="none" stroke="#facc15" stroke-width="2.4"/>
          <line x1="12" y1="1.5" x2="12" y2="6.5" stroke="#facc15" stroke-width="2.4" stroke-linecap="round"/>
          <line x1="12" y1="17.5" x2="12" y2="22.5" stroke="#facc15" stroke-width="2.4" stroke-linecap="round"/>
          <line x1="1.5" y1="12" x2="6.5" y2="12" stroke="#facc15" stroke-width="2.4" stroke-linecap="round"/>
          <line x1="17.5" y1="12" x2="22.5" y2="12" stroke="#facc15" stroke-width="2.4" stroke-linecap="round"/>
        </svg>
      `
    });
  }

  function createPlaneIcon(headingDeg) {
    return L.divIcon({
      className: "plane-marker-wrap",
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      html: `
        <svg class="plane-marker-svg" viewBox="0 0 64 64" style="transform: rotate(${headingDeg.toFixed(1)}deg);">
          <path
            d="M32 4 C34.6 4 36 8.2 36 13.5 L36 24.5 L57 36.5 L57 41.5 L36 35.5 L36 49.5 L44 55 L44 59 L32 56.2 L20 59 L20 55 L28 49.5 L28 35.5 L7 41.5 L7 36.5 L28 24.5 L28 13.5 C28 8.2 29.4 4 32 4 Z"
            fill="#f1f5f9"
            stroke="#334155"
            stroke-width="1.6"
            stroke-linejoin="round"
          />
          <path
            d="M32 6 L34.2 14 L34.2 53 L32 52 L29.8 53 L29.8 14 Z"
            fill="#e2e8f0"
            opacity="0.7"
          />
        </svg>
      `
    });
  }

  function initMap() {
    map = L.map("map", {
      zoomControl: false,
      attributionControl: true,
      worldCopyJump: false,
      minZoom: 2,
      maxZoom: 11,
      zoomSnap: 0.25
    }).setView([34.5, 134.0], 6.5);

    const tileLayer = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      {
        maxZoom: 11,
        attribution: "Powered by Esri | Sources: Esri, Maxar, Earthstar Geographics, GIS User Community"
      }
    );

    tileLayer.on("tileerror", () => {
      tileErrorCount++;
      if (tileErrorCount > 4) {
        el.offlineBanner.hidden = false;
      }
    });
    tileLayer.on("tileload", () => {
      if (el.offlineBanner.hidden === false) {
        el.offlineBanner.hidden = true;
      }
    });

    tileLayer.addTo(map);
    labelLayer = L.layerGroup().addTo(map);

    map.on("zoomend", updateCityLabels);
    map.on("dragstart", () => {
      state.hasUserPanned = true;
    });

    remainingLine = L.polyline([], {
      color: "rgba(255, 255, 255, 0.45)",
      weight: 2.2,
      dashArray: "6, 8",
      interactive: false
    }).addTo(map);

    flownGlow = L.polyline([], {
      color: "rgba(57, 255, 20, 0.35)",
      weight: 8,
      lineCap: "round",
      lineJoin: "round",
      interactive: false
    }).addTo(map);

    flownLine = L.polyline([], {
      color: "#39ff14",
      weight: 3.6,
      lineCap: "round",
      lineJoin: "round",
      interactive: false
    }).addTo(map);

    const crosshair = createCrosshairIcon();
    originMarker = L.marker([33.5859, 130.4507], { icon: crosshair, interactive: false }).addTo(map);
    destMarker = L.marker([34.8584, 136.8054], { icon: crosshair, interactive: false, opacity: 0.7 }).addTo(map);
    planeMarker = L.marker([33.5859, 130.4507], {
      icon: createPlaneIcon(75),
      interactive: false,
      zIndexOffset: 500
    }).addTo(map);

    updateCityLabels();
  }

  function updateCityLabels() {
    if (!map || !labelLayer) return;
    const z = map.getZoom();
    labelLayer.clearLayers();

    for (const city of CITY_LABELS) {
      if (z < city.minZoom || z > city.maxZoom) continue;
      // Mirror unwrapped coords so labels appear near Pacific routes too
      const alignClass = city.align === "right" ? " align-right" : "";
      const icon = L.divIcon({
        className: "",
        html: `<div class="airshow-city-label ${city.level}${alignClass}"><span class="city-dot"></span><span>${city.name}</span></div>`,
        iconSize: null,
        iconAnchor: city.align === "right" ? [6, 8] : [0, 8]
      });
      L.marker([city.lat, city.lng], { icon, interactive: false }).addTo(labelLayer);
    }
  }

  function focusMapForScreen(screenName, pos) {
    if (!map) return;
    const fromPt = state.routePoints[0];
    const toPt = state.routePoints[state.routePoints.length - 1];
    const dist = state.totalDistanceKm;

    if (screenName === "map-wide") {
      if (dist > 3000) {
        const bounds = L.latLngBounds(state.routePoints).pad(0.22);
        map.flyToBounds(bounds, { duration: 0.9, maxZoom: 4 });
      } else {
        const midLat = (fromPt[0] + toPt[0]) / 2 + 2.5;
        const midLng = (fromPt[1] + toPt[1]) / 2 - 4.0;
        map.flyTo([midLat, midLng], 4.2, { duration: 0.9 });
      }
    } else if (screenName === "map-regional") {
      if (dist > 2200) {
        map.flyTo([pos.lat, pos.lng], 4.8, { duration: 0.9 });
      } else {
        const bounds = L.latLngBounds(state.routePoints).pad(0.35);
        map.flyToBounds(bounds, { duration: 0.9, maxZoom: 6.8 });
      }
    } else if (screenName === "map-close") {
      const targetZoom = dist > 2500 ? 6.5 : 8.5;
      map.flyTo([pos.lat, pos.lng], targetZoom, { duration: 0.9 });
    }
  }

  function cancelAutoDepart() {
    if (state.autoDepartHandle) {
      clearInterval(state.autoDepartHandle);
      state.autoDepartHandle = null;
    }
    state.autoDepartSec = 0;
  }

  function scheduleAutoDepart(seconds = 20) {
    cancelAutoDepart();
    state.autoDepartSec = seconds;
    renderAll();
    state.autoDepartHandle = setInterval(() => {
      state.autoDepartSec -= 1;
      if (state.autoDepartSec <= 0) {
        cancelAutoDepart();
        startFlight();
        return;
      }
      renderAll();
    }, 1000);
  }

  // ==================== Route Loading ====================
  function loadRoute({ id, fromCode, toCode, durationMins, waypoints, cruiseAltM, cruiseSpeedKmh, autoDepart = false }) {
    const from = AIRPORTS[fromCode];
    const to = AIRPORTS[toCode];
    if (!from || !to) return;

    cancelAutoDepart();
    state.routeId = id || `${fromCode.toLowerCase()}-${toCode.toLowerCase()}`;
    state.fromCode = fromCode;
    state.toCode = toCode;
    state.cruiseAltM = cruiseAltM || 10500;
    state.cruiseSpeedKmh = cruiseSpeedKmh || 850;

    if (waypoints && waypoints.length >= 2) {
      state.routePoints = interpolateWaypoints(waypoints, 12);
    } else {
      state.routePoints = sampleGreatCircle(from, to, 110);
    }

    const { cum, total } = buildCumulativeDistances(state.routePoints);
    state.cumDistancesKm = cum;
    state.totalDistanceKm = Math.max(1, total);

    const mins = durationMins != null ? durationMins : state.durationOverrideMins || 60;
    state.totalDurationSec = Math.max(60, Math.round(mins * 60));
    state.elapsedSec = 0;
    state.status = "idle";
    state.hasUserPanned = false;

    if (state.timerHandle) {
      clearInterval(state.timerHandle);
      state.timerHandle = null;
    }

    el.arrivalOverlay.hidden = true;
    el.bezelFlight.textContent = `${from.code} → ${to.code}`;
    el.hudFrom.textContent = from.name;
    el.hudTo.textContent = to.name;

    originMarker.setLatLng(state.routePoints[0]);
    destMarker.setLatLng(state.routePoints[state.routePoints.length - 1]);

    renderAll();
    if (autoDepart) {
      setScreen("map-wide", false);
      scheduleAutoDepart(20);
    } else {
      const pos = getPositionAtProgress(0);
      focusMapForScreen(state.activeScreen.startsWith("map-") ? state.activeScreen : "map-regional", pos);
    }
    renderPresetCards();
  }

  // ==================== Rendering ====================
  function renderAll() {
    const progress = state.totalDurationSec > 0 ? Math.min(1, state.elapsedSec / state.totalDurationSec) : 0;
    const remainingSec = Math.max(0, state.totalDurationSec - state.elapsedSec);
    const remainingKm = Math.max(0, state.totalDistanceKm * (1 - progress));

    const pos = getPositionAtProgress(progress);
    const tel = computeTelemetry(progress);
    const from = AIRPORTS[state.fromCode];
    const to = AIRPORTS[state.toCode];

    // Map geometry
    if (flownLine && remainingLine && planeMarker) {
      flownLine.setLatLngs(pos.flown);
      flownGlow.setLatLngs(pos.flown);
      remainingLine.setLatLngs(pos.remaining);
      planeMarker.setLatLng([pos.lat, pos.lng]);
      planeMarker.setIcon(createPlaneIcon(pos.heading));
    }

    // Top bezel
    if (state.autoDepartSec > 0 && state.status === "idle") {
      el.bezelPhase.textContent = `まもなく出発 ${state.autoDepartSec}秒`;
      el.bezelPhase.classList.add("boarding");
    } else {
      el.bezelPhase.textContent = state.status === "paused" ? "一時停止" : tel.phase;
      el.bezelPhase.classList.remove("boarding");
    }

    // Play/Pause button
    if (state.status === "running") {
      el.playIcon.textContent = "⏸";
      el.playLabel.textContent = "一時停止";
      el.btnPlayPause.classList.add("running");
    } else if (state.status === "paused") {
      el.playIcon.textContent = "▶";
      el.playLabel.textContent = "再開";
      el.btnPlayPause.classList.remove("running");
    } else {
      el.playIcon.textContent = "▶";
      el.playLabel.textContent = "出発";
      el.btnPlayPause.classList.remove("running");
    }

    // Corner HUD
    el.hudTimer.textContent = formatCountdown(remainingSec);
    el.hudBarFill.style.width = `${(progress * 100).toFixed(2)}%`;

    // Telemetry Screen (matches IMG_6385/6386/6392)
    el.valAltitude.textContent = `${tel.altitudeM.toLocaleString("ja-JP")} m`;
    el.valSpeed.textContent = `${tel.speedKmh.toLocaleString("ja-JP")} km/時`;
    el.valTemp.textContent = `${tel.tempC.toFixed(1)} °C`;

    // ETA & Distance Screen (matches IMG_6393)
    const now = new Date();
    const etaDate = new Date(now.getTime() + remainingSec * 1000);
    el.valDistance.textContent = `${Math.round(remainingKm).toLocaleString("ja-JP")} km`;
    el.valDestLocal.textContent = formatLocalClock(now, to.tz);
    el.valEtaClock.textContent = formatLocalClock(etaDate, to.tz);

    // Update live 24h board clock in departure board header
    if (el.boardLiveClock) {
      el.boardLiveClock.textContent = now.toLocaleTimeString("ja-JP", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      });
    }

    // Bottom status bar ticker
    if (state.tickerMode === 0) {
      el.tickerLeftLabel.textContent = "出発地の現地時刻:";
      el.tickerLeftValue.textContent = formatLocalClock(now, from.tz);
      el.tickerRightLabel.textContent = "目的地までの所要時間:";
      el.tickerRightValue.textContent = formatETE(remainingSec);
    } else {
      el.tickerLeftLabel.textContent = "目的地の現地時刻:";
      el.tickerLeftValue.textContent = formatLocalClock(now, to.tz);
      el.tickerRightLabel.textContent = "到着予定時刻:";
      el.tickerRightValue.textContent = formatLocalClock(etaDate, to.tz);
    }
  }

  // ==================== Timer Control ====================
  function startFlight() {
    cancelAutoDepart();
    if (state.status === "landed") {
      state.elapsedSec = 0;
      el.arrivalOverlay.hidden = true;
    }
    if (state.status === "running") return;

    const isFreshTakeoff = state.elapsedSec === 0;
    state.status = "running";
    state.lastTickMs = Date.now();
    if (isFreshTakeoff) playCabinChime("takeoff");

    state.timerHandle = setInterval(() => {
      const now = Date.now();
      const dtSec = (now - state.lastTickMs) / 1000;
      state.lastTickMs = now;
      state.elapsedSec = Math.min(state.totalDurationSec, state.elapsedSec + dtSec);

      renderAll();

      if (state.activeScreen === "map-close" && !state.hasUserPanned && map) {
        const p = state.elapsedSec / state.totalDurationSec;
        const pos = getPositionAtProgress(p);
        map.panTo([pos.lat, pos.lng], { animate: true, duration: 0.4 });
      }

      if (state.elapsedSec >= state.totalDurationSec) {
        completeFlight();
      }
    }, 500);

    renderAll();
  }

  function pauseFlight() {
    if (state.status !== "running") return;
    state.status = "paused";
    if (state.timerHandle) {
      clearInterval(state.timerHandle);
      state.timerHandle = null;
    }
    renderAll();
  }

  function togglePlayPause() {
    if (state.status === "running") pauseFlight();
    else startFlight();
  }

  function resetFlight() {
    cancelAutoDepart();
    if (state.timerHandle) {
      clearInterval(state.timerHandle);
      state.timerHandle = null;
    }
    state.elapsedSec = 0;
    state.status = "idle";
    state.hasUserPanned = false;
    el.arrivalOverlay.hidden = true;
    renderAll();
    const pos = getPositionAtProgress(0);
    focusMapForScreen(state.activeScreen.startsWith("map-") ? state.activeScreen : "map-regional", pos);
  }

  // ==================== Miles / FOP / LSP Calculation (JAL-style) ====================
  const ASIA_INTL_CODES = new Set(["ICN", "PUS", "TSA", "PVG", "BKK", "SIN"]);

  function computeRewards(fromCode, toCode, km) {
    const from = AIRPORTS[fromCode];
    const to = AIRPORTS[toCode];
    const isDomestic = from && to ? from.country === "JP" && to.country === "JP" : true;
    const miles = Math.max(1, Math.round(km * 0.621371));

    let fopMultiplier = 1.0;
    if (isDomestic) {
      fopMultiplier = 2.0;
    } else if (ASIA_INTL_CODES.has(fromCode) || ASIA_INTL_CODES.has(toCode)) {
      fopMultiplier = 1.5;
    }
    const fop = Math.round(miles * fopMultiplier);
    const lsp = isDomestic ? 5 : Math.max(5, Math.round((miles / 1000) * 5));

    return { miles, fop, lsp, isDomestic };
  }

  function getStatusTier(totalFop, totalLsp) {
    if (totalFop >= 100000) return "DIAMOND";
    if (totalFop >= 80000) return "JGC PREMIER";
    if (totalFop >= 50000) return "SAPPHIRE";
    if (totalFop >= 30000) return "CRYSTAL";
    if (totalLsp >= 1500) return "JGC THREE STAR";
    if (totalLsp >= 500) return "TWO STAR";
    if (totalLsp >= 250) return "ONE STAR";
    return "MEMBER";
  }

  function completeFlight() {
    if (state.timerHandle) {
      clearInterval(state.timerHandle);
      state.timerHandle = null;
    }
    state.status = "landed";
    state.elapsedSec = state.totalDurationSec;
    playCabinChime("landing");

    const from = AIRPORTS[state.fromCode];
    const to = AIRPORTS[state.toCode];
    const mins = Math.round(state.totalDurationSec / 60);
    const km = Math.round(state.totalDistanceKm);
    const rewards = computeRewards(from.code, to.code, km);

    const log = loadLog();
    log.unshift({
      date: new Date().toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }),
      from: from.code,
      to: to.code,
      fromName: from.name,
      toName: to.name,
      mins,
      km,
      miles: rewards.miles,
      fop: rewards.fop,
      lsp: rewards.lsp
    });
    saveLog(log);

    el.arrivalTitle.textContent = `${to.name}に到着しました`;
    el.arrivalSubtitle.textContent = `${from.name}（${from.code}）→ ${to.name}（${to.code}）のフライトを完了しました。`;
    el.arrivalDuration.textContent = `${mins}分`;
    el.arrivalDistance.textContent = `${km.toLocaleString("ja-JP")} km`;
    el.arrivalTotalCount.textContent = `${log.length}回`;
    if (el.arrivalMiles) el.arrivalMiles.textContent = `+${rewards.miles.toLocaleString("ja-JP")}`;
    if (el.arrivalFop) el.arrivalFop.textContent = `+${rewards.fop.toLocaleString("ja-JP")}`;
    if (el.arrivalLsp) el.arrivalLsp.textContent = `+${rewards.lsp}`;
    el.arrivalOverlay.hidden = false;

    renderAll();
    renderLog();
  }

  // ==================== Screen Switching & Auto-Cycle ====================
  function setScreen(screenName, fromAuto = false) {
    state.activeScreen = screenName;
    el.screenTabs.forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.screen === screenName);
    });

    const isMap = screenName.startsWith("map-");
    el.layerMap.classList.toggle("active", isMap);
    el.layerTelemetry.classList.toggle("active", screenName === "info-telemetry");
    el.layerEta.classList.toggle("active", screenName === "info-eta");

    if (isMap && map) {
      state.hasUserPanned = false;
      setTimeout(() => map.invalidateSize(), 60);
      const progress = state.totalDurationSec > 0 ? state.elapsedSec / state.totalDurationSec : 0;
      const pos = getPositionAtProgress(progress);
      focusMapForScreen(screenName, pos);
    }

    // Reset auto-cycle countdown when the user manually switches tabs
    if (!fromAuto && state.autoCycle) {
      restartAutoCycleTimer();
    }
  }

  function restartAutoCycleTimer() {
    if (state.autoCycleHandle) {
      clearInterval(state.autoCycleHandle);
      state.autoCycleHandle = null;
    }
    if (!state.autoCycle) return;
    state.autoCycleHandle = setInterval(() => {
      // Pause cycling only while the Home sheet is open
      if (!el.homeModal.hidden) return;
      const idx = SCREENS.indexOf(state.activeScreen);
      const next = SCREENS[(idx + 1) % SCREENS.length];
      setScreen(next, true);
    }, CYCLE_INTERVAL_MS);
  }

  function toggleAutoCycle() {
    state.autoCycle = !state.autoCycle;
    el.btnAutoCycle.classList.toggle("active", state.autoCycle);
    restartAutoCycleTimer();
  }

  function startTicker() {
    state.tickerHandle = setInterval(() => {
      el.tickerLeft.classList.add("fade");
      el.tickerRight.classList.add("fade");
      setTimeout(() => {
        state.tickerMode = state.tickerMode === 0 ? 1 : 0;
        renderAll();
        el.tickerLeft.classList.remove("fade");
        el.tickerRight.classList.remove("fade");
      }, 280);
    }, TICKER_INTERVAL_MS);
  }

  // ==================== Modal, Presets & Log ====================
  function makeFlapWord(text, { amber = false, dim = false, jp = false, animate = false, baseDelayMs = 0, right = false } = {}) {
    const wrap = document.createElement("span");
    wrap.className = "flap-word" + (right ? " right" : "");
    [...text].forEach((ch, idx) => {
      const tile = document.createElement("span");
      const cls = ["flap-char"];
      if (ch === " ") cls.push("space");
      else if (ch === "→") cls.push("arrow");
      else {
        if (jp || /[^\x00-\x7F]/.test(ch)) cls.push("jp");
        if (amber) cls.push("amber");
        if (dim) cls.push("dim");
      }
      if (animate && ch !== " ") {
        cls.push("flip-now");
        tile.style.setProperty("--d", `${baseDelayMs + idx * 24}ms`);
      }
      tile.className = cls.join(" ");
      tile.textContent = ch === " " ? "" : ch;
      wrap.appendChild(tile);
    });
    return wrap;
  }

  function formatFlapDuration(mins) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}:${String(m).padStart(2, "0")}`;
  }

  function openModal() {
    el.homeModal.hidden = false;
    renderPresetCards(true);
    renderLog();
    updateCustomPreview();
  }

  function closeModal() {
    el.homeModal.hidden = true;
  }

  function renderPresetCards(animateFlaps = false) {
    el.routeGrid.innerHTML = "";
    const domestic = PRESET_ROUTES.filter((r) => !r.intl);
    const intl = PRESET_ROUTES.filter((r) => r.intl);

    const sections = [
      { title: "国内線 · DOMESTIC", items: domestic },
      { title: "国際線 · INTERNATIONAL", items: intl }
    ];

    let rowIndex = 0;
    for (const section of sections) {
      if (section.items.length === 0) continue;
      const label = document.createElement("div");
      label.className = "route-section-label";
      label.textContent = section.title;
      el.routeGrid.appendChild(label);

      const group = document.createElement("div");
      group.className = "route-list-group";

      for (const r of section.items) {
        const from = AIRPORTS[r.from];
        const to = AIRPORTS[r.to];
        let approxKm = Math.round(haversineKm(from.lat, from.lng, to.lat, to.lng));
        if (r.waypoints && r.waypoints.length >= 2) {
          const wPts = interpolateWaypoints(r.waypoints, 12);
          approxKm = Math.round(buildCumulativeDistances(wPts).total);
        }
        const shownMins = state.durationOverrideMins != null ? state.durationOverrideMins : r.durationMins;
        const isSelected = state.routeId === r.id;
        const rowDelay = Math.min(rowIndex * 24, 240);
        rowIndex++;

        const row = document.createElement("button");
        row.type = "button";
        row.className = "route-row" + (isSelected ? " selected" : "");

        // Col 1: Split-flap airport codes (FUK → NGO)
        row.appendChild(
          makeFlapWord(`${from.code}→${to.code}`, {
            amber: isSelected,
            animate: animateFlaps,
            baseDelayMs: rowDelay
          })
        );

        // Col 2: Destination name as split-flap Japanese tiles!
        const destCell = document.createElement("span");
        destCell.className = "route-dest-cell";
        destCell.appendChild(
          makeFlapWord(`${from.name}→${to.name}`, {
            amber: isSelected,
            jp: true,
            animate: animateFlaps,
            baseDelayMs: rowDelay + 35
          })
        );
        const destNote = document.createElement("span");
        destNote.className = "route-dest-note";
        destNote.textContent = r.tag;
        destCell.appendChild(destNote);
        row.appendChild(destCell);

        // Col 3: Distance (compact flap tiles)
        const kmWrap = document.createElement("span");
        kmWrap.className = "route-km-wrap";
        kmWrap.appendChild(
          makeFlapWord(String(approxKm), {
            dim: true,
            right: true,
            animate: false
          })
        );
        row.appendChild(kmWrap);

        // Col 4: Duration (split-flap H:MM)
        row.appendChild(
          makeFlapWord(formatFlapDuration(shownMins), {
            amber: true,
            right: true,
            animate: animateFlaps,
            baseDelayMs: rowDelay + 80
          })
        );

        row.addEventListener("click", () => {
          loadRoute({
            id: r.id,
            fromCode: r.from,
            toCode: r.to,
            durationMins: state.durationOverrideMins != null ? state.durationOverrideMins : r.durationMins,
            waypoints: r.waypoints,
            cruiseAltM: r.cruiseAltM,
            cruiseSpeedKmh: r.cruiseSpeedKmh,
            autoDepart: true
          });
          closeModal();
        });
        group.appendChild(row);
      }

      el.routeGrid.appendChild(group);
    }
  }

  function populateAirportSelects() {
    const entries = Object.values(AIRPORTS);
    const html = entries
      .map((a) => `<option value="${a.code}">${a.code} — ${a.name}（${a.fullName}）</option>`)
      .join("");
    el.selectFrom.innerHTML = html;
    el.selectTo.innerHTML = html;
    el.selectFrom.value = "FUK";
    el.selectTo.value = "NGO";
    updateCustomPreview();
  }

  function updateCustomPreview() {
    const from = AIRPORTS[el.selectFrom.value];
    const to = AIRPORTS[el.selectTo.value];
    if (!from || !to || from.code === to.code) {
      el.customPreview.textContent = "異なる出発空港と到着空港を選択してください";
      return;
    }
    const km = Math.round(haversineKm(from.lat, from.lng, to.lat, to.lng));
    const estRealMins = Math.max(20, Math.round((km / 820) * 60 + 20));
    el.customPreview.textContent = `大圏距離: 約 ${km.toLocaleString("ja-JP")} km（実飛行の目安: 約 ${estRealMins}分）`;
  }

  function loadLog() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_LOG);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveLog(entries) {
    try {
      localStorage.setItem(STORAGE_KEY_LOG, JSON.stringify(entries.slice(0, 100)));
    } catch {
      // ignore quota errors
    }
  }

  function renderLog() {
    const log = loadLog();
    let totalMins = 0;
    let totalKm = 0;
    let totalMiles = 0;
    let totalFop = 0;
    let totalLsp = 0;

    const enriched = log.map((item) => {
      const hasStored = typeof item.miles === "number" && typeof item.fop === "number" && typeof item.lsp === "number";
      const r = hasStored
        ? { miles: item.miles, fop: item.fop, lsp: item.lsp }
        : computeRewards(item.from, item.to, item.km || 0);
      totalMins += item.mins || 0;
      totalKm += item.km || 0;
      totalMiles += r.miles;
      totalFop += r.fop;
      totalLsp += r.lsp;
      return { ...item, ...r };
    });

    el.logTotalFlights.textContent = `${log.length}`;
    el.logTotalMins.textContent = `${totalMins.toLocaleString("ja-JP")}`;
    el.logTotalKm.textContent = `${totalKm.toLocaleString("ja-JP")}`;
    if (el.logTotalMiles) el.logTotalMiles.textContent = totalMiles.toLocaleString("ja-JP");
    if (el.logTotalFop) el.logTotalFop.textContent = totalFop.toLocaleString("ja-JP");
    if (el.logTotalLsp) el.logTotalLsp.textContent = totalLsp.toLocaleString("ja-JP");
    if (el.logStatusTier) el.logStatusTier.textContent = getStatusTier(totalFop, totalLsp);

    if (el.logStatusNote) {
      if (totalFop < 30000) {
        const remain = 30000 - totalFop;
        el.logStatusNote.textContent = `CRYSTAL まであと ${remain.toLocaleString("ja-JP")} FOP`;
      } else if (totalFop < 50000) {
        const remain = 50000 - totalFop;
        el.logStatusNote.textContent = `SAPPHIRE まであと ${remain.toLocaleString("ja-JP")} FOP`;
      } else if (totalFop < 80000) {
        const remain = 80000 - totalFop;
        el.logStatusNote.textContent = `JGC PREMIER まであと ${remain.toLocaleString("ja-JP")} FOP`;
      } else if (totalFop < 100000) {
        const remain = 100000 - totalFop;
        el.logStatusNote.textContent = `DIAMOND まであと ${remain.toLocaleString("ja-JP")} FOP`;
      } else {
        el.logStatusNote.textContent = "最高ステータス DIAMOND 到達！";
      }
    }

    if (enriched.length === 0) {
      const empty = document.createElement("li");
      empty.className = "log-item";
      empty.style.justifyContent = "center";
      empty.style.color = "#828690";
      empty.textContent = "まだ完了したフライトはありません";
      el.logList.replaceChildren(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    for (const item of enriched) {
      const li = document.createElement("li");
      li.className = "log-item";

      const left = document.createElement("div");
      const codes = document.createElement("strong");
      codes.textContent = `${item.from} → ${item.to}`;
      const names = document.createElement("span");
      names.style.color = "#cbd5e1";
      names.style.marginLeft = "8px";
      names.textContent = `${item.fromName} → ${item.toName}`;
      const earned = document.createElement("div");
      earned.className = "log-item-mileage";
      earned.textContent = `+${item.miles.toLocaleString("ja-JP")} mi / +${item.fop.toLocaleString("ja-JP")} FOP / +${item.lsp} LSP`;
      left.append(codes, names, earned);

      const right = document.createElement("div");
      right.style.textAlign = "right";
      const stats = document.createElement("span");
      stats.textContent = `${item.mins}分 / ${Number(item.km || 0).toLocaleString("ja-JP")} km`;
      const date = document.createElement("div");
      date.className = "log-item-date";
      date.textContent = String(item.date || "");
      right.append(stats, date);

      li.append(left, right);
      frag.appendChild(li);
    }
    el.logList.replaceChildren(frag);
  }

  // ==================== Events ====================
  function bindEvents() {
    el.screenTabs.forEach((tab) => {
      tab.addEventListener("click", () => setScreen(tab.dataset.screen));
    });

    el.btnAutoCycle.addEventListener("click", toggleAutoCycle);
    el.btnSound.addEventListener("click", () => {
      state.soundEnabled = !state.soundEnabled;
      if (el.soundSvgOn && el.soundSvgOff) {
        el.soundSvgOn.style.display = state.soundEnabled ? "block" : "none";
        el.soundSvgOff.style.display = state.soundEnabled ? "none" : "block";
      }
    });
    el.btnPlayPause.addEventListener("click", togglePlayPause);
    el.btnReset.addEventListener("click", resetFlight);
    el.btnFullscreen.addEventListener("click", () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.();
      } else {
        document.exitFullscreen?.();
      }
    });

    el.btnHome.addEventListener("click", openModal);
    el.btnCloseModal.addEventListener("click", closeModal);
    el.homeModal.addEventListener("click", (e) => {
      if (e.target === el.homeModal) closeModal();
    });

    el.modalTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        el.modalTabs.forEach((t) => t.classList.toggle("active", t === tab));
        el.modalBodies.forEach((b) => b.classList.toggle("active", b.id === `mtab-${tab.dataset.mtab}`));
      });
    });

    el.durationChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        el.durationChips.forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        const val = chip.dataset.mins;
        state.durationOverrideMins = val === "route" ? null : parseInt(val, 10);
        el.inputCustomMins.value = "";
        renderPresetCards(true);
      });
    });

    el.inputCustomMins.addEventListener("input", () => {
      const n = parseInt(el.inputCustomMins.value, 10);
      if (n > 0) {
        el.durationChips.forEach((c) => c.classList.remove("active"));
        state.durationOverrideMins = Math.min(900, n);
        renderPresetCards(true);
      }
    });

    el.selectFrom.addEventListener("change", updateCustomPreview);
    el.selectTo.addEventListener("change", updateCustomPreview);
    el.btnSwapAirports.addEventListener("click", () => {
      const tmp = el.selectFrom.value;
      el.selectFrom.value = el.selectTo.value;
      el.selectTo.value = tmp;
      updateCustomPreview();
    });
    el.btnApplyCustom.addEventListener("click", () => {
      const from = el.selectFrom.value;
      const to = el.selectTo.value;
      if (from === to) return;
      const mins = Math.max(1, Math.min(900, parseInt(el.inputRouteMins.value, 10) || 45));
      loadRoute({
        id: `custom-${from}-${to}`,
        fromCode: from,
        toCode: to,
        durationMins: mins,
        autoDepart: true
      });
      closeModal();
    });

    el.btnClearLog.addEventListener("click", () => {
      saveLog([]);
      renderLog();
    });

    el.btnArrivalHome.addEventListener("click", () => {
      el.arrivalOverlay.hidden = true;
      openModal();
    });

    el.btnArrivalReturn.addEventListener("click", () => {
      const prevFrom = state.fromCode;
      const prevTo = state.toCode;
      const mins = Math.max(1, Math.round(state.totalDurationSec / 60));
      const reversedWaypoints = [...state.routePoints].reverse();
      loadRoute({
        id: `return-${prevTo}-${prevFrom}`,
        fromCode: prevTo,
        toCode: prevFrom,
        durationMins: mins,
        waypoints: reversedWaypoints,
        cruiseAltM: state.cruiseAltM,
        cruiseSpeedKmh: state.cruiseSpeedKmh
      });
      startFlight();
    });

    window.addEventListener("keydown", (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key >= "1" && e.key <= "5") {
        setScreen(SCREENS[parseInt(e.key, 10) - 1]);
      } else if (e.key === "a" || e.key === "A") {
        toggleAutoCycle();
      } else if (e.key === "h" || e.key === "H") {
        if (el.homeModal.hidden) openModal();
        else closeModal();
      } else if (e.key === "f" || e.key === "F") {
        el.btnFullscreen.click();
      } else if (e.key === "Escape" && !el.homeModal.hidden) {
        closeModal();
      }
    });
  }

  // ==================== Init ====================
  function init() {
    initMap();
    populateAirportSelects();
    bindEvents();

    // Load exact FUK -> NGO route seen in the user's reference photos!
    const defaultRoute = PRESET_ROUTES[0];
    loadRoute({
      id: defaultRoute.id,
      fromCode: defaultRoute.from,
      toCode: defaultRoute.to,
      durationMins: defaultRoute.durationMins,
      waypoints: defaultRoute.waypoints,
      cruiseAltM: defaultRoute.cruiseAltM,
      cruiseSpeedKmh: defaultRoute.cruiseSpeedKmh
    });

    startTicker();

    // Start on Wide map and auto-cycle through Wide → Regional → Close → Telemetry → ETA
    el.btnAutoCycle.classList.toggle("active", state.autoCycle);
    setScreen("map-wide", true);
    restartAutoCycleTimer();

    // Open the split-flap departure board immediately on arrival
    openModal();
  }

  init();
})();

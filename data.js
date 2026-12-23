// Real airport data, curated Airshow routes (including exact FUK -> NGO waypoints from reference photos),
// and Japanese city labels matched by zoom level.

const AIRPORTS = {
  FUK: { code: "FUK", name: "福岡", fullName: "福岡空港", lat: 33.5859, lng: 130.4507, tz: "Asia/Tokyo", country: "JP" },
  NGO: { code: "NGO", name: "名古屋", fullName: "中部国際空港", lat: 34.8584, lng: 136.8054, tz: "Asia/Tokyo", country: "JP" },
  HND: { code: "HND", name: "東京", fullName: "羽田空港", lat: 35.5494, lng: 139.7798, tz: "Asia/Tokyo", country: "JP" },
  NRT: { code: "NRT", name: "成田", fullName: "成田国際空港", lat: 35.7720, lng: 140.3929, tz: "Asia/Tokyo", country: "JP" },
  ITM: { code: "ITM", name: "大阪", fullName: "大阪国際空港（伊丹）", lat: 34.7855, lng: 135.4382, tz: "Asia/Tokyo", country: "JP" },
  CTS: { code: "CTS", name: "札幌", fullName: "新千歳空港", lat: 42.7752, lng: 141.6923, tz: "Asia/Tokyo", country: "JP" },
  OKA: { code: "OKA", name: "沖縄", fullName: "那覇空港", lat: 26.1958, lng: 127.6459, tz: "Asia/Tokyo", country: "JP" },
  HIJ: { code: "HIJ", name: "広島", fullName: "広島空港", lat: 34.4361, lng: 132.9194, tz: "Asia/Tokyo", country: "JP" },
  KOJ: { code: "KOJ", name: "鹿児島", fullName: "鹿児島空港", lat: 31.8034, lng: 130.7194, tz: "Asia/Tokyo", country: "JP" },
  KMI: { code: "KMI", name: "宮崎", fullName: "宮崎空港", lat: 31.8772, lng: 131.4486, tz: "Asia/Tokyo", country: "JP" },
  SDJ: { code: "SDJ", name: "仙台", fullName: "仙台空港", lat: 38.1397, lng: 140.9170, tz: "Asia/Tokyo", country: "JP" },
  ICN: { code: "ICN", name: "ソウル", fullName: "仁川国際空港", lat: 37.4602, lng: 126.4407, tz: "Asia/Seoul", country: "INTL" },
  PUS: { code: "PUS", name: "釜山", fullName: "金海国際空港", lat: 35.1796, lng: 128.9382, tz: "Asia/Seoul", country: "INTL" },
  TSA: { code: "TSA", name: "台北", fullName: "台北松山空港", lat: 25.0694, lng: 121.5525, tz: "Asia/Taipei", country: "INTL" },
  PVG: { code: "PVG", name: "上海", fullName: "上海浦東国際空港", lat: 31.1443, lng: 121.8083, tz: "Asia/Shanghai", country: "INTL" },
  BKK: { code: "BKK", name: "バンコク", fullName: "スワンナプーム空港", lat: 13.6900, lng: 100.7501, tz: "Asia/Bangkok", country: "INTL" },
  SIN: { code: "SIN", name: "シンガポール", fullName: "チャンギ国際空港", lat: 1.3644, lng: 103.9915, tz: "Asia/Singapore", country: "INTL" },
  HNL: { code: "HNL", name: "ホノルル", fullName: "ダニエル・K・イノウエ空港", lat: 21.3187, lng: -157.9225, tz: "Pacific/Honolulu", country: "INTL" },
  LHR: { code: "LHR", name: "ロンドン", fullName: "ヒースロー空港", lat: 51.4700, lng: -0.4543, tz: "Europe/London", country: "INTL" },
  JFK: { code: "JFK", name: "ニューヨーク", fullName: "JFK国際空港", lat: 40.6413, lng: -73.7781, tz: "America/New_York", country: "INTL" }
};

// Curated preset routes. FUK -> NGO follows the exact flight corridor seen in the reference photos
// (Fukuoka -> south of Oita/Bungo Channel -> Shikoku -> Kii Peninsula -> Ise Bay -> Chubu Centrair).
const PRESET_ROUTES = [
  {
    id: "fuk-ngo",
    from: "FUK",
    to: "NGO",
    durationMins: 75,
    cruiseAltM: 10360,
    cruiseSpeedKmh: 840,
    tag: "九州〜中部・定番国内線",
    intl: false,
    waypoints: [
      [33.5859, 130.4507],
      [33.42, 130.85],
      [33.24, 131.65],
      [33.32, 132.45],
      [33.45, 133.45],
      [33.52, 134.55],
      [33.65, 135.38],
      [34.12, 136.05],
      [34.52, 136.62],
      [34.8584, 136.8054]
    ]
  },
  {
    id: "itm-ngo",
    from: "ITM",
    to: "NGO",
    durationMins: 25,
    cruiseAltM: 5200,
    cruiseSpeedKmh: 620,
    tag: "ポモドーロ 25分",
    intl: false
  },
  {
    id: "fuk-hij",
    from: "FUK",
    to: "HIJ",
    durationMins: 35,
    cruiseAltM: 6400,
    cruiseSpeedKmh: 680,
    tag: "短時間集中",
    intl: false
  },
  {
    id: "hnd-itm",
    from: "HND",
    to: "ITM",
    durationMins: 65,
    cruiseAltM: 8500,
    cruiseSpeedKmh: 790,
    tag: "定番国内線",
    intl: false,
    waypoints: [
      [35.5494, 139.7798],
      [35.32, 139.05],
      [35.02, 138.12],
      [34.85, 137.02],
      [34.72, 136.22],
      [34.7855, 135.4382]
    ]
  },
  {
    id: "hnd-cts",
    from: "HND",
    to: "CTS",
    durationMins: 95,
    cruiseAltM: 11200,
    cruiseSpeedKmh: 855,
    tag: "北の大地へ",
    intl: false
  },
  {
    id: "hnd-fuk",
    from: "HND",
    to: "FUK",
    durationMins: 110,
    cruiseAltM: 11500,
    cruiseSpeedKmh: 865,
    tag: "2時間弱の集中",
    intl: false
  },
  {
    id: "hnd-oka",
    from: "HND",
    to: "OKA",
    durationMins: 150,
    cruiseAltM: 11800,
    cruiseSpeedKmh: 870,
    tag: "リゾート長距離",
    intl: false
  },
  {
    id: "nrt-icn",
    from: "NRT",
    to: "ICN",
    durationMins: 145,
    cruiseAltM: 11600,
    cruiseSpeedKmh: 860,
    tag: "国際線",
    intl: true
  },
  {
    id: "hnd-tsa",
    from: "HND",
    to: "TSA",
    durationMins: 210,
    cruiseAltM: 11900,
    cruiseSpeedKmh: 875,
    tag: "国際線",
    intl: true
  },
  {
    id: "nrt-bkk",
    from: "NRT",
    to: "BKK",
    durationMins: 380,
    cruiseAltM: 12100,
    cruiseSpeedKmh: 890,
    tag: "国際線・ロング",
    intl: true
  },
  {
    id: "hnd-hnl",
    from: "HND",
    to: "HNL",
    durationMins: 450,
    cruiseAltM: 12200,
    cruiseSpeedKmh: 905,
    tag: "太平洋横断",
    intl: true
  },
  {
    id: "hnd-lhr",
    from: "HND",
    to: "LHR",
    durationMins: 825,
    cruiseAltM: 12500,
    cruiseSpeedKmh: 915,
    tag: "欧州ロングフライト",
    intl: true
  }
];

// Japanese city & geographic labels mirroring the real Airshow screenshots.
// minZoom / maxZoom control visibility cleanly at wide, regional, and close-up scales.
const CITY_LABELS = [
  // Japan major & regional
  { name: "東京", lat: 35.68, lng: 139.77, level: "major", minZoom: 4, maxZoom: 12 },
  { name: "名古屋", lat: 35.18, lng: 136.91, level: "major", minZoom: 3, maxZoom: 12, align: "right" },
  { name: "福岡", lat: 33.59, lng: 130.40, level: "major", minZoom: 3, maxZoom: 12, align: "right" },
  { name: "大阪・奈良", lat: 34.69, lng: 135.60, level: "medium", minZoom: 7, maxZoom: 12 },
  { name: "大阪", lat: 34.69, lng: 135.50, level: "medium", minZoom: 5, maxZoom: 6 },
  { name: "京都", lat: 35.01, lng: 135.77, level: "medium", minZoom: 7, maxZoom: 12 },
  { name: "広島", lat: 34.39, lng: 132.46, level: "medium", minZoom: 5, maxZoom: 11 },
  { name: "岡山", lat: 34.66, lng: 133.92, level: "medium", minZoom: 5, maxZoom: 10 },
  { name: "大分", lat: 33.24, lng: 131.61, level: "medium", minZoom: 5, maxZoom: 10 },
  { name: "宮崎", lat: 31.91, lng: 131.42, level: "medium", minZoom: 5, maxZoom: 10 },
  { name: "鹿児島", lat: 31.59, lng: 130.56, level: "medium", minZoom: 4, maxZoom: 10 },
  { name: "静岡", lat: 34.98, lng: 138.38, level: "medium", minZoom: 5, maxZoom: 12 },
  { name: "浜松", lat: 34.71, lng: 137.73, level: "medium", minZoom: 7, maxZoom: 12 },
  { name: "富士山", lat: 35.36, lng: 138.73, level: "medium", minZoom: 7, maxZoom: 12 },
  { name: "小松", lat: 36.40, lng: 136.45, level: "medium", minZoom: 6, maxZoom: 10 },
  { name: "新潟", lat: 37.92, lng: 139.04, level: "medium", minZoom: 5, maxZoom: 10 },
  { name: "仙台", lat: 38.27, lng: 140.87, level: "medium", minZoom: 4, maxZoom: 10 },
  { name: "青森", lat: 40.82, lng: 140.74, level: "medium", minZoom: 4, maxZoom: 9 },
  { name: "札幌", lat: 43.06, lng: 141.35, level: "major", minZoom: 3, maxZoom: 9 },
  { name: "旭川", lat: 43.77, lng: 142.36, level: "medium", minZoom: 4, maxZoom: 8 },
  { name: "沖縄", lat: 26.21, lng: 127.68, level: "major", minZoom: 3, maxZoom: 10 },
  { name: "石垣", lat: 24.34, lng: 124.16, level: "medium", minZoom: 4, maxZoom: 9 },

  // East Asia & Neighboring regions (visible on regional/wide views)
  { name: "釜山", lat: 35.18, lng: 129.08, level: "medium", minZoom: 4, maxZoom: 9 },
  { name: "金浦", lat: 37.56, lng: 126.98, level: "medium", minZoom: 4, maxZoom: 9 },
  { name: "済州", lat: 33.50, lng: 126.53, level: "medium", minZoom: 5, maxZoom: 9 },
  { name: "清州", lat: 36.64, lng: 127.49, level: "medium", minZoom: 6, maxZoom: 8 },
  { name: "浦項", lat: 36.02, lng: 129.34, level: "medium", minZoom: 6, maxZoom: 8 },
  { name: "上海", lat: 31.23, lng: 121.47, level: "major", minZoom: 3, maxZoom: 8 },
  { name: "青島", lat: 36.07, lng: 120.38, level: "medium", minZoom: 5, maxZoom: 8 },
  { name: "大連", lat: 38.91, lng: 121.61, level: "medium", minZoom: 4, maxZoom: 7 },
  { name: "北京", lat: 39.90, lng: 116.41, level: "major", minZoom: 2, maxZoom: 7 },
  { name: "瀋陽", lat: 41.80, lng: 123.43, level: "medium", minZoom: 3, maxZoom: 6 },
  { name: "台北", lat: 25.03, lng: 121.57, level: "major", minZoom: 3, maxZoom: 8 },
  { name: "高雄", lat: 22.63, lng: 120.30, level: "medium", minZoom: 3, maxZoom: 7 },
  { name: "マニラ", lat: 14.60, lng: 120.98, level: "major", minZoom: 2, maxZoom: 6 },
  { name: "広州", lat: 23.13, lng: 113.26, level: "medium", minZoom: 3, maxZoom: 6 },
  { name: "武漢", lat: 30.59, lng: 114.31, level: "medium", minZoom: 3, maxZoom: 6 },
  { name: "西安", lat: 34.34, lng: 108.94, level: "medium", minZoom: 3, maxZoom: 5 },
  { name: "成都", lat: 30.57, lng: 104.07, level: "medium", minZoom: 2, maxZoom: 5 },
  { name: "ウランバートル", lat: 47.92, lng: 106.92, level: "medium", minZoom: 2, maxZoom: 5 },
  { name: "バンコク", lat: 13.76, lng: 100.50, level: "major", minZoom: 2, maxZoom: 6 },
  { name: "ホーチミン", lat: 10.82, lng: 106.63, level: "medium", minZoom: 2, maxZoom: 5 },
  { name: "シンガポール", lat: 1.35, lng: 103.82, level: "major", minZoom: 1, maxZoom: 6 },
  { name: "デリー", lat: 28.61, lng: 77.21, level: "medium", minZoom: 1, maxZoom: 4 },
  { name: "ホノルル", lat: 21.31, lng: -157.86, level: "major", minZoom: 1, maxZoom: 6 },
  { name: "アンカレジ", lat: 61.22, lng: -149.90, level: "medium", minZoom: 1, maxZoom: 5 },
  { name: "ロンドン", lat: 51.51, lng: -0.13, level: "major", minZoom: 1, maxZoom: 6 },
  { name: "パリ", lat: 48.86, lng: 2.35, level: "medium", minZoom: 1, maxZoom: 5 },
  { name: "ニューヨーク", lat: 40.71, lng: -74.01, level: "major", minZoom: 1, maxZoom: 6 },
  { name: "ロサンゼルス", lat: 34.05, lng: -118.24, level: "medium", minZoom: 1, maxZoom: 5 },

  // Ocean labels matching the authentic Airshow look
  { name: "太平洋", lat: 26.5, lng: 155.0, level: "ocean", minZoom: 2, maxZoom: 5 },
  { name: "天皇海山群", lat: 38.0, lng: 169.0, level: "ocean", minZoom: 2, maxZoom: 4 },
  { name: "日本海", lat: 39.5, lng: 134.5, level: "ocean", minZoom: 5, maxZoom: 7 }
];

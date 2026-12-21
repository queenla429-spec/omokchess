/*! © 2026 삼대710. 교실 내 비영리 사용 외 복제·수정·상업적 이용 금지 */
/* ===== 🏎️ 카트 레이스 (하늘에서 내려다보는 시점 · 3바퀴 · 아이템 · 맵 3개) =====
   - 맵(들어가면 무작위): 🏘️ 빌리지 손가락 · 🌴 야자수 해변 · ❄️ 눈꽃 산길 · 🏜️ 선인장 협곡 · 🍭 사탕 나라 · ⚔️ 소환사의 협곡
   - 길 양옆 초록 잔디를 밟으면 느려져요. 그 바깥은 울타리.
   - 조작: 자동으로 달려요. ← → 방향 · ↓ 브레이크 · 스페이스(또는 Shift·Z) 드리프트 · 엔터(또는 X) 아이템  (태블릿: 화면 아래 버튼)
   - 드리프트로 게이지를 채우면 🔥 부스터! 드리프트를 놓는 순간 짧은 「순간 부스터」
   - 아이템: 🔥 부스터 · 🔥×3 트리플 부스터 · 🧲 자석(바로 앞 카트에게 끌려가요) · 🍌 바나나 · 🚀 미사일(바로 앞 카트) · 🛡️ 실드 · ⚡ 번개(나 빼고 모두 느려져요)
   - 화면: 2D로 하늘에서 내려다봐요. 땅·집·나무는 맵마다 한 번만 그려 두고 잘라 붙여서 가벼워요. */
(function () {
  const HALF = 130, GRASS = 16, LAPS = 3;   // [변경 12-15] 🧱 길 바로 옆이 벽 (예전에는 잔디 64px 너머에 벽 → 잔디로 코너를 가로질렀어요)   // [변경 12-14] 모든 맵 길 폭 20% 넓힘 (예전 108)   // [변경] 길 폭 넓힘 (예전 88)
  const FONT = "system-ui, -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
  // =====================================================================
  //  맵 (빌리지 · 해변 · 눈꽃 · 사막 · 사탕 · 협곡 · 단풍 · 우주)
  // =====================================================================
  const TRACK_DEFS = [
    { id: "village", name: "빌리지 손가락", icon: "🏘️", world: [4000, 2900],
      ctrl: [[1000, 2600], [1800, 2625], [2600, 2600], [3200, 2520], [3560, 2250], [3660, 1900], [3560, 1550], [3410, 1300], [3395, 900], [3415, 560], [3335, 370], [3200, 320], [3070, 390], [3015, 620], [3005, 1000], [3020, 1260], [2950, 1430], [2820, 1475], [2690, 1410], [2640, 1150], [2630, 700], [2645, 430], [2570, 250], [2440, 205], [2310, 275], [2260, 500], [2250, 900], [2270, 1260], [2195, 1430], [2060, 1475], [1930, 1410], [1880, 1160], [1872, 860], [1878, 660], [1815, 485], [1685, 440], [1555, 505], [1505, 720], [1495, 1010], [1440, 1290], [1290, 1540], [1000, 1650], [700, 1705], [455, 1900], [380, 2200], [500, 2455], [750, 2585]],
      water: [[620, 600], [900, 470], [1200, 560], [1330, 820], [1260, 1150], [1020, 1330], [720, 1300], [520, 1080], [480, 820]],
      th: { ground: ["#6cbf58", "#79c964", "#5eb04c"], shoulder: "#7bc962", fence: "#8b6a3e", road: "#5a5f68", line: "rgba(255,255,255,.8)", water: ["#58b4ef", "#2f86d3"], rim: "#e2cf95",
        sky: ["#3f8fe0", "#cfe9ff"], fog: "#d6eaff", hill: ["#5aa65f", "#3f8a4a"], out: "#6cbf58" },
      scene: { houses: 70, trees: 240, kind: "village" } },
    { id: "beach", gone: true, name: "야자수 해변",   // [변경 12-16] 삭제 (예전 경기 기록이 깨지지 않게 자리만 남겨요)
      icon: "🌴", world: [4200, 3000],
      ctrl: [[900, 2560], [1700, 2600], [2500, 2560], [3200, 2420], [3700, 2120], [3820, 1700], [3600, 1330], [3200, 1250], [2900, 1450], [2600, 1700], [2200, 1660], [2000, 1380], [2150, 1080], [2550, 930], [3000, 820], [3350, 620], [3320, 330], [2900, 230], [2300, 260], [1750, 360], [1300, 560], [1050, 850], [1150, 1150], [1400, 1420], [1300, 1760], [950, 1900], [620, 2080], [560, 2350], [700, 2510]],
      water: [[0, 1900], [380, 1950], [430, 2250], [380, 2700], [700, 2850], [1500, 2860], [2600, 2840], [3600, 2800], [4200, 2700], [4200, 3000], [0, 3000]],
      th: { ground: ["#efd79c", "#f6e2ae", "#e2c584"], shoulder: "#86c96a", fence: "#c98f4a", road: "#5d6470", line: "rgba(255,240,200,.85)", water: ["#3fc6e8", "#1678c9"], rim: "#fff3cf",
        sky: ["#2d9be8", "#e6f7ff"], fog: "#e8f6ff", hill: ["#7cc9d9", "#4ea6c2"], out: "#3fa9dd" },
      scene: { houses: 26, trees: 170, kind: "beach" } },
    { id: "snow", name: "눈꽃 산길", icon: "❄️", world: [4000, 3000],   // [변경 12-16] 길 모양 새로: 오른쪽 지그재그 산길(헤어핀) + 위쪽 골짜기
      ctrl: [[600, 2650], [1400, 2680], [2100, 2640], [2400, 2560], [2520, 2300], [2500, 1950], [2620, 1720], [2830, 1680], [3000, 1800], [3050, 2100], [3150, 2400], [3400, 2520], [3650, 2400], [3720, 2050], [3700, 1600], [3650, 1150], [3600, 700], [3400, 420], [3000, 380], [2600, 450], [2400, 750], [2450, 1100], [2200, 1350], [1850, 1300], [1700, 1000], [1750, 650], [1600, 400], [1200, 330], [800, 400], [500, 650], [450, 1000], [700, 1300], [1000, 1500], [1100, 1800], [900, 2050], [550, 2150], [400, 2400], [480, 2600]],
      water: [[1000, 700], [1250, 650], [1400, 800], [1350, 1000], [1120, 1080], [960, 950]],
      th: { ground: ["#eef4fb", "#ffffff", "#dde8f4"], shoulder: "#78b56d", fence: "#7a5a3c", road: "#6b7280", line: "rgba(200,235,255,.9)", water: ["#c9ecff", "#8fd0f5"], rim: "#ffffff",
        sky: ["#8fb3d9", "#eef6ff"], fog: "#eef4fb", hill: ["#dfe9f5", "#a9bed6"], out: "#eef4fb" },
      scene: { houses: 24, trees: 260, kind: "snow" } },
    // [추가] 새 맵 2개
    { id: "desert", name: "선인장 협곡", icon: "🏜️", world: [4200, 3000],   // [변경 12-16] 길 모양 새로: 아래쪽 S자 연속 커브 + 가운데로 깊게 파고드는 협곡
      ctrl: [[800, 2650], [1600, 2680], [2150, 2620], [2550, 2480], [2950, 2630], [3350, 2480], [3700, 2520], [3920, 2250], [3920, 2000], [3800, 1750], [3400, 1650], [2700, 1700], [2100, 1750], [1700, 1650], [1650, 1400], [2000, 1280], [2700, 1250], [3300, 1150], [3750, 950], [3850, 600], [3600, 320], [3100, 280], [2700, 450], [2400, 700], [2000, 800], [1700, 600], [1500, 330], [1000, 280], [600, 450], [450, 800], [700, 1100], [1100, 1250], [1150, 1600], [900, 1900], [550, 2100], [450, 2400], [600, 2600]],
      water: [[950, 600], [1150, 570], [1270, 700], [1220, 860], [1030, 890], [920, 760]],
      th: { ground: ["#e9b872", "#f0c587", "#dca763"], shoulder: "#b9a15a", fence: "#8a4b2a", road: "#6b5d55", line: "rgba(255,236,200,.85)", water: ["#5fd0d8", "#2a9fb4"], rim: "#f6dfae",
        sky: ["#f0a35e", "#ffe9c7"], fog: "#ffe9c7", hill: ["#d9874a", "#b8643a"], out: "#e9b872" },
      scene: { houses: 22, trees: 200, kind: "desert" } },
    { id: "candy", gone: true, name: "사탕 나라", icon: "🍭",   // [변경 12-14] 삭제 (예전 경기 기록이 깨지지 않게 자리만 남겨요)
      world: [4000, 3000],
      ctrl: [[700, 2600], [1600, 2650], [2500, 2600], [3200, 2450], [3550, 2100], [3400, 1750], [2950, 1700], [2600, 1950], [2200, 2050], [1800, 1850], [1700, 1500], [2000, 1250], [2500, 1200], [3100, 1150], [3550, 950], [3600, 550], [3250, 300], [2700, 350], [2400, 650], [2000, 750], [1600, 550], [1300, 300], [850, 300], [500, 550], [450, 1000], [750, 1350], [800, 1750], [500, 2050], [450, 2400]],
      water: [[1150, 950], [1450, 950], [1550, 1150], [1450, 1350], [1200, 1380], [1080, 1180]],
      th: { ground: ["#f9c6dc", "#fbd5e5", "#f3b4cf"], shoulder: "#b7e4a8", fence: "#e35d9a", road: "#7b6f86", line: "rgba(255,255,255,.9)", water: ["#a5714a", "#7a4b2a"], rim: "#ffe4ef",
        sky: ["#f9a8d4", "#fff1f7"], fog: "#fff1f7", hill: ["#f0a3c7", "#d97bb0"], out: "#f9c6dc" },
      scene: { houses: 30, trees: 220, kind: "candy" } },
    // [변경] 숲 협곡 레이스 길: 퍼플 넥서스 출발 → 탑 → 바론 쪽 강 → 레드 → (미드 교차로) → 늑대 → 블루 → 두꺼비 → 바텀 → 블루 넥서스 한 바퀴 → 미드(동상) → 퍼플 넥서스
    //  (원작 지도 그림을 옮기지 않고, 길 순서만 따라 이 앱의 그림체로 새로 그렸어요. 미드에서 한 번 교차로를 지나요)
    { id: "rift", name: "소환사의 협곡", icon: "⚔️", half: 104, rocks: { n: 5, kind: "crystal" }, wiggle: { amp: 90, len: 550 }, world: [4400, 4400], cross: true,
      ctrl: [[3696, 748], [3256, 374], [2552, 330], [1848, 374], [1144, 330], [528, 484], [396, 880], [704, 1100], [1100, 1276], [1452, 1364], [1848, 1276], [2200, 1012], [2508, 1188], [2728, 1496], [2904, 1848], [3168, 2200], [3432, 2420], [3784, 2464], [4048, 2816], [4070, 3432], [3916, 3960], [3432, 4114], [2728, 4048], [2024, 4114], [1364, 4048], [880, 4114], [528, 4180], [286, 3916], [352, 3520], [704, 3366], [1144, 3256], [1540, 2860], [1892, 2508], [2200, 2200], [2508, 1892], [2794, 1606], [3080, 1320], [3388, 1034]],
      water: [[682, 638], [1474, 1166], [2354, 2046], [3234, 3014], [3938, 3542], [3630, 3850], [2926, 3322], [2046, 2354], [1166, 1474], [374, 946]],   // 왼쪽 위 → 오른쪽 아래로 흐르는 강 (바론 쪽 · 용 쪽)
      signs: [[3696, 1056, "🟣 출발 · 퍼플 넥서스"], [1848, 154, "⬆️ 탑"], [1056, 1540, "🌊 바론 쪽 강"], [2112, 748, "🔴 레드"], [3168, 1848, "🐺 늑대"], [3256, 2684, "🔵 블루"], [3828, 2200, "🐸 두꺼비"], [2728, 4290, "⬇️ 바텀"], [880, 3696, "🔵 블루 넥서스"], [1760, 2112, "⭐ 미드"], [2992, 3696, "🐉 용 둥지"]],
      decor: [[3256, 1628, "wolf"], [3960, 2068, "toad"], [2992, 3520, "dragon"], [1276, 1848, "turtle"]],   // [추가] 숲 친구들 일러스트 (이 앱만의 그림)
      statue: [2200, 2200, 34],   // [추가] 미드 한복판 동상 (부딪히면 막혀요)
      bases: [[3872, 528, "#a855f7"], [528, 3872, "#38bdf8"]],
      th: { ground: ["#2f5d58", "#356660", "#2a524e"], shoulder: "#3f7a5a", fence: "#5b4a6e", road: "#7a6650", line: "rgba(230,215,180,.7)", water: ["#3b6fb0", "#24508f"], rim: "#8fb7a8",
        sky: ["#24405a", "#6f9aa8"], fog: "#6f9aa8", hill: ["#2b5a52", "#1f453f"], out: "#2f5d58" },
      scene: { houses: 0, trees: 420, kind: "rift" } },
    // [추가 12-13] 새 맵 2개
    { id: "maple", name: "단풍 계곡", icon: "🍁", half: 104, rocks: { n: 5, kind: "stump" }, wiggle: { amp: 100, len: 550 }, world: [4200, 3200],
      ctrl: [[900, 2800], [1800, 2850], [2700, 2800], [3400, 2650], [3800, 2300], [3850, 1900], [3550, 1650], [3150, 1700], [2850, 1950], [2500, 2050], [2200, 1850], [2250, 1500], [2650, 1300], [3200, 1250], [3650, 1050], [3750, 650], [3450, 380], [2950, 350], [2600, 600], [2300, 850], [1950, 800], [1750, 500], [1400, 330], [950, 400], [650, 700], [700, 1100], [1050, 1350], [1300, 1650], [1150, 2000], [750, 2150], [500, 2450], [600, 2700]],
      water: [[1500, 1000], [1800, 1050], [1900, 1300], [1750, 1500], [1550, 1450], [1450, 1200]],
      th: { ground: ["#c9a25a", "#d4ae66", "#b8914c"], shoulder: "#a7b05a", fence: "#7a4a24", road: "#5f5a58", line: "rgba(255,240,210,.85)", water: ["#6cb7d6", "#2e7ea8"], rim: "#e8d3a2",
        sky: ["#f2a65a", "#fde8c8"], fog: "#fde8c8", hill: ["#c2672e", "#8f3f1c"], out: "#c9a25a" },
      scene: { houses: 34, trees: 300, kind: "maple" } },
    { id: "space", name: "별빛 우주 정거장", icon: "🚀", half: 104, rocks: { n: 5, kind: "asteroid" }, wiggle: { amp: 100, len: 500 }, world: [4400, 3200],
      ctrl: [[1000, 2850], [2000, 2900], [3000, 2850], [3700, 2650], [4050, 2250], [4000, 1800], [3650, 1550], [3200, 1600], [2900, 1850], [2550, 1950], [2300, 1700], [2450, 1350], [2900, 1150], [3500, 1050], [3950, 800], [3900, 400], [3400, 250], [2700, 300], [2200, 500], [1900, 850], [1550, 1050], [1150, 900], [900, 560], [520, 430], [370, 830], [450, 1300], [850, 1550], [1300, 1700], [1450, 2050], [1150, 2350], [700, 2450], [550, 2700]],
      water: [[1800, 2200], [2050, 2150], [2250, 2300], [2200, 2520], [1950, 2580], [1780, 2420]],   // 블랙홀 웅덩이
      th: { ground: ["#1b1a45", "#221f55", "#17163b"], shoulder: "#3b3f7a", fence: "#64748b", road: "#4b5563", line: "rgba(103,232,249,.9)", water: ["#a855f7", "#0f0a2e"], rim: "#c4b5fd",
        sky: ["#0b1030", "#3b2a7a"], fog: "#2a2160", hill: ["#312e81", "#1e1b4b"], out: "#1b1a45" },
      scene: { houses: 26, trees: 230, kind: "space" } }
  ];

  // [추가 12-14] ⛄ 「눈 오는 날」 (선생님 지급 맵 · 학생 그림으로 만든 맵): 파란 하늘빛 땅 + 하얀 눈송이 · 눈뭉치 · 눈 둑,
  //  길가에서 눈싸움하는 두 친구 (초록 옷 · 빨간 옷), 달리는 내내 화면에 눈이 펑펑 내려요. 무작위 맵에는 나오지 않아요.
  //  [변경 12-14] 길을 새로 그렸어요: 오른쪽 「지그재그 눈길」 머리핀 4개 + 위쪽 급커브 시케인 + 왼쪽 S자 · 맵 중에서 가장 어려워요
  {
    TRACK_DEFS.push({ id: "snowday", name: "엽엽 빌리지", icon: "⛄", world: [4400, 3400], special: true,
      ctrl: [[1700,3090],[2400,3060],[3300,3070],[3950,2960],[4170,2700],[3970,2500],[3400,2480],[2900,2500],[2620,2260],[2870,2010],[3400,1990],[3900,1960],[4170,1760],[3970,1540],[3350,1520],[2870,1540],[2600,1300],[2850,1070],[3400,1050],[3950,1000],[4170,760],[3900,450],[3200,370],[2500,410],[2080,620],[2280,900],[2000,1160],[1650,1050],[1250,900],[800,820],[480,1060],[620,1420],[1050,1500],[1550,1520],[1980,1720],[2080,2060],[1750,2380],[1250,2450],[800,2560],[600,2820],[850,3060]],
      water: [[1490,2000],[1440,2134],[1250,2190],[1099,2134],[996,2000],[1064,1866],[1250,1810],[1407,1866]],   // 꽁꽁 언 연못
      decor: [[3250, 760, "kidg"], [3600, 760, "kidr"], [2300, 2760, "kidr"], [2550, 2760, "kidg"], [1100, 640, "kidg"], [1350, 630, "kidr"]], kids: 34,   // [추가] 길가 곳곳에 학생 그림 친구들
      th: { ground: ["#2f7fee", "#3a8af3", "#2774e4"], shoulder: "#f4f8ff", fence: "#ffffff", road: "#5f6f92", line: "rgba(255,255,255,.9)", water: ["#e6f6ff", "#a9dcf8"], rim: "#ffffff",
        sky: ["#2f7fee", "#9cc8ff"], fog: "#9cc8ff", hill: ["#e8f1ff", "#b9d0f0"], out: "#2f7fee" },
      scene: { houses: 0, trees: 240, kind: "snowday" } });
  }

  // [추가 12-14] ☃️ 「스노우 희희」 (선생님 지급 · 아주 어려움): 좁은 길(일반보다 23% 좁아요) · 머리핀 커브 12개가 줄줄이 · 물결 직선
  //  학생이 그린 눈사람이 길가 곳곳에, 출발 광장 바닥에도 크게 그려져 있어요. 무작위 맵 · 토너먼트에는 나오지 않아요.
  TRACK_DEFS.push({ id: "snowhee", name: "스노우 희희", icon: "☃️", world: [4400, 3400], special: true, grantOnly: true, half: 100,
    ctrl: [[2600,3160],[1800,3120],[1100,3180],[480,3020],[450,2450],[340,1850],[560,1250],[450,650],[710,430],[970,650],[1080,1250],[860,1850],[970,2450],[1230,2680],[1490,2450],[1380,1850],[1600,1250],[1490,650],[1750,430],[2010,650],[2120,1250],[1900,1850],[2010,2450],[2270,2680],[2530,2450],[2420,1850],[2640,1250],[2530,650],[2790,430],[3050,650],[3160,1250],[2940,1850],[3050,2450],[3310,2680],[3570,2450],[3460,1850],[3680,1250],[3570,650],[3830,420],[4090,700],[4120,1450],[4060,2200],[4140,2800],[3900,3130],[3300,3110]],
    water: [[120,3230],[330,3200],[380,3330],[150,3370]], decor: [], kids: 46, kidKinds: ["snowhee"],
    th: { ground: ["#d7f2fb", "#e4f7fd", "#cbedf8"], shoulder: "#ffffff", fence: "#ef4444", road: "#7c8aa5", line: "rgba(255,255,255,.95)", water: ["#e6f6ff", "#a9dcf8"], rim: "#ffffff",
      sky: ["#cdeff9", "#ffffff"], fog: "#e0f5fb", hill: ["#ffffff", "#d7eef7"], out: "#cdeff9" },
    scene: { houses: 0, trees: 200, kind: "snowhee" } });
  // [추가 12-14] 🏛️ 「125S」: 바다 위 하얀 섬마을 — 하얀 돌 광장 · 파란 지붕 집 · 등대 · 야자수 · 파라솔, 둘레는 파란 바다 (무작위 맵)
  TRACK_DEFS.push({ id: "s125", name: "125S", icon: "🏛️", world: [4400, 3400], half: 96,   // [변경 12-14] 훨씬 어렵게: 좁은 길 · 절벽 지그재그 · 폐허 기둥 · 우물 한 바퀴 · 등대 언덕
    ctrl: [[2600,2950],[1900,2970],[1300,2930],[800,2950],[480,2780],[520,2480],[1000,2420],[1400,2300],[1550,2050],[1250,1900],[700,1950],[450,1750],[520,1450],[950,1400],[1300,1250],[1250,950],[900,850],[550,700],[620,470],[1100,450],[1700,500],[2100,450],[2350,700],[2000,1000],[1850,1400],[2000,1800],[2400,1900],[2750,1650],[2800,1200],[3150,900],[3500,500],[3850,620],[3870,1000],[3550,1150],[3350,1450],[3550,1750],[3860,1800],[3860,2150],[3600,2350],[3200,2500],[3000,2850]],
    pillars: [[1600,480,-38],[1930,1640,36],[3420,1300,36]],   // 🏛️ 폐허 기둥 (부딪히면 크게 느려져요)
    water: [[2250,1150],[2500,1200],[2600,1420],[2500,1640],[2280,1680],[2120,1450]],   // 가운데 옛 우물
    sea: [[[0,0],[4400,0],[4400,250],[0,250]], [[0,3150],[4400,3150],[4400,3400],[0,3400]], [[0,0],[330,0],[330,3400],[0,3400]], [[4070,0],[4400,0],[4400,3400],[4070,3400]], [[2250,1150],[2500,1200],[2600,1420],[2500,1640],[2280,1680],[2120,1450]]],
    decor: [[3760, 820, "lighthouse"], [300, 3280, "boat"], [4250, 1900, "boat"], [2200, 3300, "boat"], [3300, 3290, "boat"]],
    monument: { x: 2360, y: 1420, name: "이것도 너프해보시지" },   // [추가 12-14] 🤖 우물 한가운데 동상 (새로 만든 로봇)
    bombs: [[.24, .04, 2.6], [.50, .04, 2.4], [.76, .04, 2.5]],   // [변경 12-15] 장애물은 맵당 3개 정도   // [추가 12-14] 💣 굴러오는 폭탄: [시작 위치, 굴러가는 길이, 한 번 가는 데 걸리는 초] (길 위를 왔다 갔다)
    th: { ground: ["#efe8da", "#f4eee2", "#e8e0d0"], shoulder: "#ffffff", fence: "#2f6fd6", road: "#8a8f99", line: "rgba(255,255,255,.9)", water: ["#2a73c9", "#1c5ba6"], rim: "#e6f0fa",
      sky: ["#5aa9ef", "#dff1ff"], fog: "#cfe8fb", hill: ["#ffffff", "#cfe0ef"], out: "#1f66b8" },
    scene: { houses: 52, trees: 150, kind: "ilios" } });
  // [추가 12-16] 🍄 「주황 버섯 마을」: 하얀 돌 마을 · 주황 길 · 곳곳에 주황 버섯 집과 버섯 (무작위 맵)
  TRACK_DEFS.push({ id: "mushroom", name: "헤네스시", icon: "🍄", world: [4200, 3200], half: 104, wiggle: { amp: 100, len: 500 }, rocks: { n: 5, kind: "shroom" },   // [변경 12-16] 더 어렵게: 길 폭 122 → 104 · 꼬불꼬불 · 길 위 꼬마 버섯 5개
    ctrl: [[2400,2850],[1500,2880],[800,2750],[450,2350],[600,1900],[1100,1750],[1500,1500],[1300,1050],[800,900],[600,500],[1100,350],[1800,450],[2200,800],[2700,600],[3300,450],[3800,700],[3800,1200],[3300,1450],[2800,1500],[2400,1750],[2700,2100],[3300,2050],[3800,2300],[3700,2750],[3100,2900]],
    water: [[1700,2120],[1950,2040],[2150,2180],[2120,2400],[1880,2470],[1690,2350]], decor: [], kids: 34, kidKinds: ["mush", "mush", "mushs"],   // 가운데 작은 연못
    th: { ground: ["#faf6ef", "#fdfaf5", "#f3ece0"], shoulder: "#ffffff", fence: "#f97316", road: "#d9894e", line: "rgba(255,255,255,.9)", water: ["#7cc0ff", "#3b82f6"], rim: "#ffffff",
      sky: ["#ffe2c4", "#fff7ee"], fog: "#fff1e2", hill: ["#ffffff", "#ffe0c2"], out: "#fde7d1" },
    scene: { houses: 34, trees: 170, kind: "mushroom" } });
  // [추가 12-16] 🌈 쟌동원 — 학생 그림(무지개 동물원) 그대로: 길가에 코끼리(뿌우) · 집 · 거북이 · 고양이 · 토끼 · 사자(어흥) · 출발 광장 바닥에 그림 전체 · 쉬운 맵(넓은 길 · 완만한 커브 · 장애물 없음)
  TRACK_DEFS.push({ id: "jandong", name: "쟌동원 (이지)", icon: "🌈", world: [4720, 3540], half: 118,   // [변경 12-16] 눕힌 8자(∞) 모양 · 가운데에서 길이 X자로 교차 · 길 폭 130 → 118
   
    ctrl: [[3589,2927],[3958,2803],[4263,2386],[4380,1743],[4244,1111],[3929,717],[3560,614],[3218,729],[2926,971],[2679,1278],[2458,1613],[2245,1955],[2023,2288],[1772,2591],[1477,2826],[1131,2927],[762,2803],[457,2386],[340,1743],[476,1111],[791,717],[1160,614],[1502,729],[1794,971],[2041,1278],[2262,1613],[2475,1955],[2697,2288],[2948,2591],[3243,2826]],
    water: [[3330,1600],[3560,1560],[3700,1770],[3560,1980],[3330,1940],[3230,1770]], decor: [], kids: 42, kidKinds: ["jy-ele", "jy-house", "jy-turtle", "jy-cat", "jy-rabbit", "jy-lion"],
    th: { ground: ["#bfe9a8", "#cbefb6", "#b2e29c"], shoulder: "#ffffff", fence: "#f472b6", road: "#9aa1ad", line: "rgba(255,255,255,.9)", water: ["#bfe6ff", "#7cc4f5"], rim: "#fff7d6",
      sky: ["#bfe3ff", "#fff7fb"], fog: "#eaf6ff", hill: ["#c6efb0", "#9fd98a"], out: "#bfe9a8" },
    scene: { houses: 0, trees: 190, kind: "village" } });
  // [추가 12-17] 🌈 쟌동원 (하드) — 엽엽 빌리지보다 어렵게: 더 큰 ∞ · 길 폭 96 · 꼬불꼬불 · 길 위 그루터기 6개 · 학생 그림 캐릭터 · 출발 광장 그림은 그대로
  TRACK_DEFS.push({ id: "jandong_h", name: "쟌동원 (하드)", icon: "🌈", world: [6398, 4860], half: 96, rocks: { n: 8, kind: "stump" },   // [변경 12-17] 더 꾸불꾸불하게
    ctrl: [[2025,2378],[1890,2550],[1928,2722],[2175,2692],[2422,2498],[2572,2648],[2738,2812],[2948,2775],[2992,2610],[2888,2422],[2775,2175],[2850,1972],[3038,1988],[3172,2242],[3248,2528],[3330,2812],[3458,2828],[3600,2632],[3622,2310],[3548,1800],[3472,1298],[3322,1028],[3142,1042],[2970,1050],[2782,952],[2752,720],[3000,660],[3472,698],[3975,862],[4148,1192],[4080,1478],[3990,1702],[4110,1912],[4478,1972],[4642,1808],[4650,1462],[4552,1298],[4492,1252],[4500,1042],[4762,990],[4912,1275],[5010,1492],[5302,1672],[5010,1852],[4942,2025],[4912,2302],[4298,2310],[4058,2422],[4058,3098],[4222,3278],[4800,3262],[5528,3262],[5542,3750],[5452,4102],[5198,4178],[4898,3998],[4650,3840],[4350,3878],[4102,4200],[3878,4298],[3652,4178],[3450,3848],[3248,3690],[3172,3825],[3150,4162],[2872,4192],[2842,3802],[2678,3592],[2512,3840],[2348,4140],[2048,4125],[1852,3900],[1762,3502],[1575,3458],[1252,3622],[1042,3600],[998,3352],[1140,3075],[1178,2902],[998,2775],[638,2738],[510,2550],[600,2362],[952,2340],[1042,2108],[750,1972],[578,1822],[638,1628],[952,1350],[1350,1072],[1800,975],[2198,1058],[2625,1268],[3038,1410],[2940,1628],[2610,1590],[2288,1552],[2130,1612],[2152,1890],[2310,1972],[2175,2160]],
    water: [[1825,3000],[1817,3101],[1700,3154],[1575,3165],[1450,3154],[1333,3101],[1325,3000],[1384,2899],[1450,2846],[1575,2835],[1700,2846],[1766,2899]], decor: [], kids: 52, kidKinds: ["jy-ele", "jy-house", "jy-turtle", "jy-cat", "jy-rabbit", "jy-lion"],
    th: { ground: ["#a9df8f", "#b6e69e", "#9bd47f"], shoulder: "#ffffff", fence: "#db2777", road: "#8b93a1", line: "rgba(255,255,255,.9)", water: ["#bfe6ff", "#7cc4f5"], rim: "#fff7d6",
      sky: ["#bfe3ff", "#fff7fb"], fog: "#eaf6ff", hill: ["#b8e7a0", "#8ccf76"], out: "#a9df8f" },
    scene: { houses: 0, trees: 240, kind: "village" } });
  // [추가 12-17] ⛄ 엽엽 빌리지 (하드) — 선생님이 보내 준 손그림 길 그대로 (ㅈ · 큰 덩어리 · 톱니 · 동그라미 · ㄹ · 긴 머리핀 · ㄷ)
  //  그림의 두 끝(왼쪽 위 ㅈ 끝 · 오른쪽 아래 ㄷ 끝)은 바깥 가장자리를 도는 길로 이어서 한 바퀴가 되게 했어요 · 출발은 아래 가로줄(그림의 점)
  TRACK_DEFS.push({ id: "snowday_h", name: "엽엽 빌리지 (하드)", icon: "⛄", world: [6452, 5341], half: 92, rocks: { n: 6, kind: "stump" },
    ctrl: [[3380,4612],[3875,4645],[4304,4634],[4524,4381],[4689,4018],[4535,3842],[4150,3765],[3732,3677],[3578,3545],[3633,3380],[4150,3424],[4645,3490],[4876,3314],[5085,3490],[5580,3512],[6020,3160],[6075,2390],[6064,1290],[5888,630],[5250,432],[4150,421],[2940,421],[1730,432],[795,465],[399,740],[366,1290],[377,1840],[498,2159],[905,2192],[1268,2104],[1224,1928],[905,1862],[685,1719],[762,1521],[1125,1455],[1312,1345],[1312,1125],[1070,1081],[861,960],[905,762],[1400,729],[1950,751],[2236,828],[2302,1004],[2115,1092],[1906,1092],[1796,1213],[1851,1345],[2170,1411],[2434,1554],[2489,1785],[2390,1928],[2115,1741],[1928,1741],[1796,1862],[1785,2115],[2005,2181],[2346,2192],[2412,2368],[2170,2500],[1125,2489],[839,2676],[718,3028],[795,3402],[1158,3622],[1730,3732],[2258,3732],[2555,3589],[2709,3292],[2720,3072],[2632,2885],[2786,2720],[2654,2555],[2819,2390],[2720,2225],[2896,2071],[2929,1895],[3072,1752],[3138,1554],[3435,1422],[3820,1466],[4007,1675],[4018,1972],[3952,2258],[4150,2500],[4359,2357],[4348,2005],[4414,1840],[4810,1840],[4975,1950],[4964,2159],[4711,2148],[4645,2302],[4788,2478],[5140,2467],[5272,2126],[5228,1620],[5316,1378],[5525,1389],[5624,1730],[5591,2500],[5536,2929],[5030,2984],[4150,2984],[3545,2984],[3380,3160],[3182,3655],[3039,4150],[3050,4502]],
    water: [[2005,3050],[1987,3176],[1840,3247],[1675,3265],[1510,3247],[1363,3176],[1345,3050],[1415,2924],[1510,2853],[1675,2835],[1840,2853],[1935,2924]],   // 꽁꽁 언 연못 (큰 덩어리 안)
    decor: [], kids: 44,
    th: { ground: ["#2f7fee", "#3a8af3", "#2774e4"], shoulder: "#f4f8ff", fence: "#ffffff", road: "#5f6f92", line: "rgba(255,255,255,.9)", water: ["#e6f6ff", "#a9dcf8"], rim: "#ffffff",
      sky: ["#2f7fee", "#9cc8ff"], fog: "#9cc8ff", hill: ["#e8f1ff", "#b9d0f0"], out: "#2f7fee" },
    scene: { houses: 0, trees: 300, kind: "snowday" } });

  function catmull(P, step) {
    const out = [], n = P.length;
    for (let i = 0; i < n; i++) {
      const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
      const m = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
      for (let j = 0; j < m; j++) {
        const t = j / m, t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    return out;
  }
  function resample(pts, gap) {
    const out = [pts[0]]; let carry = 0; const all = pts.concat([pts[0]]);
    for (let i = 1; i < all.length; i++) {
      let [ax, ay] = all[i - 1]; const [bx, by] = all[i]; let seg = Math.hypot(bx - ax, by - ay);
      while (carry + seg >= gap) { const t = (gap - carry) / seg; ax += (bx - ax) * t; ay += (by - ay) * t; seg = Math.hypot(bx - ax, by - ay); out.push([ax, ay]); carry = 0; }
      carry += seg;
    }
    if (Math.hypot(out[out.length - 1][0] - out[0][0], out[out.length - 1][1] - out[0][1]) < gap * .5) out.pop();
    return out;
  }
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function inPoly(x, y, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c; } return c; }

  const TRACKS = [];
  // [추가 12-15] 〰️ 꼬불꼬불: 길을 따라가며 좌우로 물결치듯 휘게 해요 (원래 급한 코너에서는 약하게 · 출발선 앞뒤 450px은 곧게)
  function wigglePts(P, w) {
    const n = P.length, amp = w.amp || 90, wl = w.len || 600, s = [0];
    for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = s[n - 1] + Math.hypot(P[0][0] - P[n - 1][0], P[0][1] - P[n - 1][1]), cyc = Math.max(4, Math.round(L / wl));
    const ang = i => { const a = P[(i + 1) % n], b = P[(i - 1 + n) % n]; return Math.atan2(a[1] - b[1], a[0] - b[0]); };
    const out = P.map((p, i) => {
      const t = ang(i), turn = Math.abs(Math.atan2(Math.sin(ang((i + 20) % n) - ang((i - 20 + n) % n)), Math.cos(ang((i + 20) % n) - ang((i - 20 + n) % n))));
      const calm = Math.max(0, Math.min(1, 1 - turn / .9)), edge = Math.min(1, Math.min(s[i], L - s[i]) / 450, 1), e2 = edge * edge * (3 - 2 * edge);
      let off = amp * calm * e2 * Math.sin(2 * Math.PI * cyc * s[i] / L);
      for (const [qx, qy, qr] of w.quiet || []) { const d = Math.hypot(p[0] - qx, p[1] - qy), f = Math.max(0, Math.min(1, (d - qr * .5) / (qr * .5))); off *= f * f * (3 - 2 * f); }   // [추가 12-17] 교차로 같은 곳은 꼬불꼬불 없이 곧게
      const ox = -Math.sin(t), oy = Math.cos(t), m = w.m || 200;   // 맵 가장자리 밖으로는 안 나가게 줄여요
      for (let q = 0; q < 6; q++) { const x = p[0] + ox * off, y = p[1] + oy * off; if (!w.W || (x > m && x < w.W - m && y > m && y < w.H - m)) break; off *= .6; }
      return [p[0] + ox * off, p[1] + oy * off];
    });
    return resample(catmull(out.filter((_, i) => i % 3 === 0), 6), 10);
  }
  function track(idx) {
    const HH = (TRACK_DEFS[idx] || {}).half || HALF;
    const inW = (x, y) => inPoly(x, y, (TRACK_DEFS[idx] || {}).water || []) || ((TRACK_DEFS[idx] || {}).sea || []).some(P => inPoly(x, y, P));   // 물 · 바다   // [추가 12-14] 맵마다 길 폭이 다를 수 있어요 (스노우 희희는 좁아요)
    idx = Math.max(0, Math.min(TRACK_DEFS.length - 1, idx | 0));
    if (TRACKS[idx]) return TRACKS[idx];
    const d = TRACK_DEFS[idx], [WW, WH] = d.world;
    const PTS = d.wiggle ? wigglePts(resample(catmull(d.ctrl, 6), 10), Object.assign({ W: d.world[0], H: d.world[1], m: HH + GRASS + 50 }, d.wiggle)) : resample(catmull(d.ctrl, 6), 10), N = PTS.length;
    const TAN = PTS.map((p, i) => { const q = PTS[(i + 1) % N], o = PTS[(i - 1 + N) % N]; const dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; });
    const ANG = TAN.map(t => Math.atan2(t[1], t[0]));
    const wrap = i => ((i % N) + N) % N;
    const BEND = PTS.map((p, i) => Math.abs(angDiff(ANG[wrap(i + 22)], ANG[i])));
    const boxes = [];
    [.12, .33, .52, .71, .88].forEach((f, r) => { const i = Math.round(f * N), p = PTS[i], t = TAN[i]; for (const lat of [-54, -18, 18, 54]) boxes.push({ id: `${r}${lat}`, x: p[0] - t[1] * lat, y: p[1] + t[0] * lat }); });
    const trackDist = (x, y) => { let bd = Infinity; for (let i = 0; i < N; i += 3) { const p = PTS[i], q = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (q < bd) bd = q; } return Math.sqrt(bd); };
    // 꾸미기 (항상 같은 모양)
    const r = rng(11 + idx * 97), houses = [], trees = [], flowers = [];
    const ROOF = d.scene.kind === "mushroom" ? ["#f97316", "#fb8c2b", "#ea6a0c", "#ffa94d"] : d.scene.kind === "snow" ? ["#f4f7fb"] : d.scene.kind === "beach" ? ["#d9a94e", "#c98f3a", "#e0b85e"] : d.scene.kind === "desert" ? ["#c8773f", "#b5653a", "#d98b4e"] : d.scene.kind === "candy" ? ["#f472b6", "#a78bfa", "#60a5fa", "#facc15", "#34d399"] : d.scene.kind === "maple" ? ["#475569", "#3f4a5c", "#7c2d12"] : d.scene.kind === "space" ? ["#cbd5e1", "#94a3b8", "#67e8f9", "#e2e8f0"] : d.scene.kind === "ilios" ? ["#f8fafc", "#f1f5f9", "#eef6ff"] : ["#d9534f", "#e07b39", "#3f7fbf", "#8e5bb5", "#c94f7c", "#4f9d69"];
    for (let k = 0; k < 1500 && houses.length < d.scene.houses; k++) {
      const x = 100 + r() * (WW - 200), y = 100 + r() * (WH - 200), w = 80 + r() * 60, h = 70 + r() * 50;
      if (trackDist(x, y) < HH + GRASS + Math.max(w, h) * .8 || inW(x, y)) continue;
      if (houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 30 && Math.abs(o.y - y) < (o.h + h) / 2 + 30)) continue;
      houses.push({ x, y, w, h, hz: 55 + r() * 35, roof: ROOF[Math.floor(r() * ROOF.length)], rot: Math.round(r() * 4) * Math.PI / 2 + (r() - .5) * .2,
        wall: d.scene.kind === "snow" ? "#8a5a3c" : d.scene.kind === "beach" ? "#f6efe0" : ["#f3e7cf", "#f7f1e6", "#efe0c4"][k % 3] });
    }
    for (let k = 0; k < 5000 && trees.length < d.scene.trees; k++) {
      const x = r() * WW, y = r() * WH, s = 24 + r() * 22;
      if (trackDist(x, y) < HH + GRASS + s + 8 || inW(x, y)) continue;
      if (houses.some(o => Math.abs(o.x - x) < o.w / 2 + s && Math.abs(o.y - y) < o.h / 2 + s)) continue;
      if ((d.bases || []).some(b => Math.hypot(b[0] - x, b[1] - y) < 560 + s)) continue;   // 기지 광장엔 나무 없이
      if ((d.decor || []).some(b => Math.hypot(b[0] - x, b[1] - y) < 420)) continue;
      const kind = d.scene.kind === "mushroom" ? (r() < .55 ? "mushc" : r() < .6 ? "mushw" : r() < .5 ? "stone" : "bush") : d.scene.kind === "ilios" ? (r() < .45 ? "palm" : r() < .65 ? "umb" : "cypress") : d.scene.kind === "snowhee" ? (r() < .5 ? "flake" : r() < .8 ? "snowball" : "pine") : d.scene.kind === "maple" ? (r() < .8 ? "maple" : r() < .5 ? "pine" : "rock") : d.scene.kind === "space" ? (r() < .45 ? "planet" : r() < .6 ? "meteor" : "beacon") : d.scene.kind === "rift" ? (r() < .55 ? "jbush" : r() < .7 ? "crystal" : "rock") : d.scene.kind === "desert" ? (r() < .7 ? "cactus" : "rock") : d.scene.kind === "candy" ? (r() < .6 ? "lolly" : "gum") : d.scene.kind === "beach" ? (r() < .78 ? "palm" : "umb") : d.scene.kind === "snow" ? (r() < .88 ? "pine" : "snowman") : d.scene.kind === "snowday" ? (r() < .55 ? "flake" : r() < .82 ? "snowball" : "snowman") : (r() < .85 ? "tree" : "bush");
      trees.push({ x, y, s, kind, c: r() });
    }
    for (let k = 0; k < 600; k++) { const x = r() * WW, y = r() * WH; if (trackDist(x, y) > HH + 16 && !inW(x, y)) flowers.push({ x, y, c: k }); }
    const obstacles = [];
    for (const [px, py, lat] of d.pillars || []) { let bi = 0, bd = Infinity; PTS.forEach((p, i) => { const q = (p[0] - px) ** 2 + (p[1] - py) ** 2; if (q < bd) { bd = q; bi = i; } }); const t = TAN[bi]; obstacles.push({ x: PTS[bi][0] - t[1] * lat, y: PTS[bi][1] + t[0] * lat, r: 24, i: bi, lat, kind: "pillar" }); }   // [추가 12-14] 🏛️ 125S 폐허 기둥
    if (d.rocks) {   // [추가 12-15] 🪨 길 위 장애물: 고르게 흩어 놓고 왼쪽 · 오른쪽 번갈아 (아이템 상자 줄과 출발선 근처는 피해요)
      const n = d.rocks.n, rows = [.12, .33, .52, .71, .88];
      for (let j = 0; j < n; j++) { let f = .08 + .84 * (j + .5) / n; while (rows.some(r => Math.abs(r - f) < .035)) f += .02;
        const bi = Math.round(f * N) % N, t = TAN[bi], lat = (j % 2 ? 1 : -1) * HH * .42; obstacles.push({ x: PTS[bi][0] - t[1] * lat, y: PTS[bi][1] + t[0] * lat, r: 22, i: bi, lat, kind: "rock", rk: d.rocks.kind }); }
    }
    if (d.statue) { let bi = 0, bd = Infinity; PTS.forEach((p, i) => { const q = (p[0] - d.statue[0]) ** 2 + (p[1] - d.statue[1]) ** 2; if (q < bd) { bd = q; bi = i; } }); obstacles.push({ x: PTS[bi][0], y: PTS[bi][1], r: d.statue[2] || 34, i: bi, kind: "statue" }); }
    // [추가] 숲 친구들은 길에서 조금 떨어진 곳(길 가운데에서 300)으로 당겨서, 달리면서 잘 보이게
    const decor = (d.decor || []).map(([x, y, kind]) => { let bi = 0, bd = Infinity; PTS.forEach((p, i) => { const q = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (q < bd) { bd = q; bi = i; } }); const p = PTS[bi], l = Math.sqrt(bd) || 1; return [p[0] + (x - p[0]) / l * 300, p[1] + (y - p[1]) / l * 300, kind]; });
    if (d.kids) {   // [추가 12-14] 🎨 엽엽 빌리지: 학생이 그린 두 친구를 길가 곳곳에 (다른 길과 겹치지 않는 쪽으로)
      const rk = rng(77 + idx);
      for (let k = 0; k < d.kids; k++) {
        const i = Math.floor((k + .3 + rk() * .4) / d.kids * N), p = PTS[i], t = TAN[i], first = rk() < .5 ? 1 : -1;
        for (const sd of [first, -first]) {
          const off = HH + 70 + rk() * 60, x = p[0] - t[1] * off * sd, y = p[1] + t[0] * off * sd;
          if (x < 60 || y < 60 || x > WW - 60 || y > WH - 60 || trackDist(x, y) < HH + 60 || inW(x, y)) continue;
          const KK = d.kidKinds || ["kidg", "kidr"]; decor.push([x, y, KK[Math.floor(rk() * KK.length)], rk() < .5 ? 1 : -1]); break;
        }
      }
    }
    const T = { half: HH, monument: d.monument || null, bombs: d.bombs || null, decor, obstacles, idx, def: d, id: d.id, name: d.name, icon: d.icon, th: d.th, W: WW, H: WH, PTS, N, TAN, ANG, BEND, wrap, boxes, water: d.water, houses, trees, flowers };
    TRACKS[idx] = T; return T;
  }
  function nearest(T, x, y, hint, back = 30, fwd = 60) {
    let best = hint, bd = Infinity;
    for (let k = -back; k <= fwd; k++) { const i = T.wrap(hint + k), p = T.PTS[i], q = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (q < bd) { bd = q; best = i; } }
    const p = T.PTS[best], t = T.TAN[best];
    return { i: best, d: Math.sqrt(bd), lat: (x - p[0]) * -t[1] + (y - p[1]) * t[0] };
  }

  // =====================================================================
  //  아이템
  // =====================================================================
  const ITEMS = { boost: { icon: "🔥", name: "부스터" }, banana: { icon: "🍌", name: "바나나" }, missile: { icon: "🚀", name: "미사일" }, shield: { icon: "🛡️", name: "실드" }, zap: { icon: "⚡", name: "번개" },
    // [추가] 마리오카트처럼: 🧲 자석(바로 앞 카트에게 끌려가요) · 트리플 부스터(부스터 3번)
    magnet: { icon: "🧲", name: "자석" }, boost3: { icon: "🔥", name: "트리플 부스터", n: 3 }, boost2: { icon: "🔥", name: "더블 부스터", n: 2 },
    ystar: { icon: "⭐", name: "엽스타", img: "ystar" } };   // [추가 12-21] ⭐ 엽스타(학생 그림): 7초 동안 무적 방패 + 무지개빛 + 빨라짐 · 부딪힌 카트는 빙글
  const YSTAR_T = 7;
  function itemIcon(ctx, it, x, y, size) { const d = ITEMS[it]; if (d && d.img && KIDOK[d.img]) { const im = KIDIMG[d.img], r = im.width / im.height, h = size, w = h * r; ctx.drawImage(im, x - w / 2, y - h / 2, w, h); } else ctx.fillText(d ? d.icon : "", x, y); }
  function rollItem(r, rand = Math.random) {
    const w = [["banana", 32 - 22 * r], ["shield", 22 - 10 * r], ["boost", 18 + 8 * r], ["missile", 13 + 16 * r], ["zap", 2 + 10 * r], ["magnet", 3 + 14 * r], ["boost3", 1 + 12 * r], ["ystar", .3 + 5 * r]];
    if (r === 0) w[3][1] = 4;
    const t = w.reduce((a, x) => a + x[1], 0); let v = rand() * t;
    for (const [k, x] of w) { if ((v -= x) <= 0) return k; } return "banana";
  }

  // =====================================================================
  //  카트 물리
  // =====================================================================
  const MAXV = 478, ACC = 400, BRAKE = 860, GRASS_V = 215,   // [변경 12-14] 잔디에서 10% 더 느려져요 (예전 239)
      // [변경 12-11] 실제 최고 속도 10% 낮춤 (예전 531 · 266) — 화면 속도계는 예전과 똑같이 보여요
      // [변경] 기본 최고 속도 170km/h (예전 200) · 잔디는 그 50%   // [변경] 잔디: 평소 최고 속도의 50% (예전 37%)
    TURN = 1.36, TURN_DRIFT = 1.85,   // [변경 12-11] 드리프트 때 10% 더 꺾여요 (예전 1.68)
      // [변경] 핸들 감도 30% 낮춤 (예전 1.94 · 2.4)   // [변경] 좌우 감도 10% 줄임 · 드리프트는 덜 깊게 (예전 2.15 · 2.85)
      // [변경] 방향 전환을 부드럽게 (예전 2.7 · 3.5)
    GRIP = 9, GRIP_DRIFT = 3.1, R_KART = 16, DRIFT_DRAG = 1.9, STRAIGHT_DRIFT_SLOW = .2, STRAIGHT_DRIFT_GAUGE = .3, SHORT_DRIFT = .7, SHORT_DRIFT_MUL = .7;   // [추가 12-15] 드리프트 감속 (미끄러진 각도만큼)
  const COLORS = ["#e53935", "#1e88e5", "#43a047", "#fb8c00", "#8e24aa", "#00acc1", "#f06292", "#6d4c41", "#c0ca33"];   // [변경] 토너먼트 결승 9명까지
  // [변경] 모두 같은 출발선: 출발선 앞뒤를 넓은 「출발 광장」으로 만들고, 한 줄로 나란히 서요 (최대 9대)
  const APRON_B = 26, APRON_F = 10, APRON_H = 150;
  const inApron = (T, i) => i >= T.N - APRON_B || i <= APRON_F;
  function gridPos(T, seat, n = 4) { n = Math.max(1, n); const sp = n > 1 ? Math.min(46, 2 * (APRON_H - 24) / (n - 1)) : 0, lat = (seat - (n - 1) / 2) * sp, i = T.wrap(-4), p = T.PTS[i], t = T.TAN[i]; return { x: p[0] - t[1] * lat, y: p[1] + t[0] * lat, a: T.ANG[i], i }; }
  function newKart(T, seat, n) { const g = gridPos(T, seat, n); return { seat, x: g.x, y: g.y, a: g.a, m: g.a, v: 0, i: g.i, lap: 0, cp: 0, gauge: 0, item: null, boostT: 0, spinT: 0, shieldT: 0, zapT: 0, driftT: 0, drifting: false, fin: null, wrongT: 0, grass: false }; }
  function step(T, k, inp, dt) {
    const HH = T.half || HALF;
    // [변경 12-16] 📦 카트라넵: 가만히 두면 후면(뒤)으로 달려요 · ⬇를 누르면 앞으로(최고 80km/h) · 좌우는 직접 조종
    if ((k.st || {}).rev && inp) { const f = !!(inp.brake || inp.fwd); inp = Object.assign({}, inp, { brake: !f, fwd: f }); }   // [변경 12-16] ⬆(또는 ⬇)를 누르면 앞으로 — 잘못 갔을 때 방향을 돌릴 수 있어요
    const boosting = k.boostT > 0, zapped = k.zapT > 0;
    k.boostT = Math.max(0, k.boostT - dt); k.magT = Math.max(0, (k.magT || 0) - dt); k.shieldT = Math.max(0, k.shieldT - dt); k.zapT = Math.max(0, k.zapT - dt); k.starT = Math.max(0, (k.starT || 0) - dt); if (k.starT > 0) k.zapT = 0;
    k.sw = (k.sw || 0) + (((inp && inp.steer) || 0) - (k.sw || 0)) * Math.min(1, dt * 12);   // 앞바퀴 꺾임(그림용)
    const near = nearest(T, k.x, k.y, k.i, 6, 12), onGrass = near.d > (inApron(T, near.i) ? APRON_H : HH); k.grass = onGrass; const st = k.st || {};   // 출발 광장은 넓은 길
    const RV = !!st.rev, bmul = boosting ? (RV ? st.bslow : (onGrass ? 1.25 : 1 + .45 * (st.bo || 1))) : 1, cmn = (zapped ? .62 : 1) * (k.magT > 0 ? 1.2 : 1) * (k.starT > 0 ? 1.22 : 1) * (k.bonus || 1);
    //  [변경 12-16] 📦 카트라넵(RV): 앞으로는 최고 fwd(≈80km/h) · ⬇ 후진은 기존 최고 속도의 1.7배 · 부스터는 오히려 느려져요(×0.6)
    const vmax = (RV ? Math.min(st.fwd, onGrass ? GRASS_V * (st.gr || 1) : MAXV) : onGrass ? GRASS_V * (st.gr || 1) : MAXV * (st.sp || 1)) * bmul * cmn;
    let vrev = RV ? (onGrass ? GRASS_V * (st.gr || 1) : MAXV * st.rev) * bmul * cmn : 120;
    if (k.spinT > 0) { k.spinT = Math.max(0, k.spinT - dt); k.v *= Math.pow(.3, dt); k.drifting = false; }   // [변경] 방향은 그대로 · 카트 그림만 한 바퀴 돌아요
    else {
      if (inp.brake) { if (k.v > 0) k.v = Math.max(-vrev, k.v - BRAKE * dt); else if (k.v >= -vrev) k.v = Math.max(-vrev, k.v - ACC * (RV ? (st.ac || 1) : .5) * dt); else k.v = Math.min(-vrev, k.v + 400 * dt); }   // 후진 최고 속도보다 빠르면(부스터 등) 부드럽게 느려져요
      else if (k.v < vmax) k.v = Math.min(vmax, k.v + (k.v < 0 && RV ? BRAKE : ACC * (st.ac || 1) * (boosting && !RV ? 2.2 : 1) * (onGrass ? .8 : 1)) * dt);
      if (k.v > vmax) k.v = Math.max(vmax, k.v - (onGrass ? 420 : 400) * dt);   // [변경] 잔디: 부드럽게 느려져요
      const wasDrift = k.drifting;
      k.drifting = !!inp.drift && Math.abs(inp.steer) > .1 && k.v > 180;
      const sp = Math.min(1, Math.abs(k.v) / 110) * Math.sign(k.v || 1);   // 느릴 때도 잘 돌도록 (급커브용) · 뒤로 갈 때 → 를 누르면 화면에서 오른쪽으로 가요
      k.a += (inp.steer || 0) * (k.drifting ? TURN_DRIFT : TURN) * (st.tu || 1) * sp * dt;
      if (k.drifting) { k.driftT += dt;
        // [변경 12-15] 코너에서만 게이지가 잘 차요: 앞뒤 길이 얼마나 휘었는지(곡률)를 보고 일직선이면 ×0.15 ~ 휜 코너면 ×1
        const N0 = T.N, bend = Math.abs(angDiff(T.ANG[(k.i + 18) % N0], T.ANG[(k.i - 6 + N0) % N0])), cf = Math.max(.15, Math.min(1, (bend - .08) / .37));
        // [변경 12-16] 일직선 드리프트(sf = 1): 게이지는 원래의 30%만 차고 · 속도는 원래의 20%만큼 줄어요 (최고 속도의 80%에서 멈춰요) — 코너로 갈수록 원래대로
        const sf = 1 - (cf - .15) / .85, gNerf = (1 - (1 - STRAIGHT_DRIFT_GAUGE) * sf) * (k.driftT < SHORT_DRIFT ? SHORT_DRIFT_MUL : 1);   // [추가 12-16] 짧은 드리프트(처음 0.7초)는 어디서든 게이지 ×0.7
        k.gauge = Math.min(100, k.gauge + Math.abs(angDiff(k.a, k.m)) * Math.min(1.2, k.v / MAXV) * dt * 190 * (st.dr || 1) * cf * gNerf);
        k.v -= k.v * Math.abs(angDiff(k.a, k.m)) * DRIFT_DRAG * dt;   // [추가 12-15] 드리프트하면 미끄러지는 만큼 속도가 줄어요 (체감 감속 30% 증가)
        if (sf > 0 && k.v > 0) { const cap = vmax * (1 - STRAIGHT_DRIFT_SLOW * sf); if (k.v > cap) k.v = Math.max(cap, k.v - (ACC * (st.ac || 1) + 500) * dt); }
      }
      else if (wasDrift) { if (k.driftT > .45 && !k.boostT) k.boostT = .45 * (k.driftT < SHORT_DRIFT ? SHORT_DRIFT_MUL : 1); k.driftT = 0; }   // [변경 12-16] 짧은 드리프트 뒤 순간 부스터도 ×0.7
      if (k.gauge >= 100 && !k.item) { k.item = "boost"; k.gauge = 0; k.gotItem = performance.now(); }
    }
    k.m += angDiff(k.a, k.m) * Math.min(1, (k.drifting ? GRIP_DRIFT : GRIP) * dt);
    k.x += Math.cos(k.m) * k.v * dt; k.y += Math.sin(k.m) * k.v * dt;
    k.dist = (k.dist || 0) + k.v * dt;
    const n2 = nearest(T, k.x, k.y, near.i, 6, 12), lim = (inApron(T, n2.i) ? Math.max(HH, APRON_H) : HH) + GRASS;   // [변경 12-15] 🧱 지름길 막기: 내가 달리던 길 바로 앞뒤(−60~+120px)에서만 찾아요 → 옆 구간 길로 건너뛸 수 없고, 길 밖(잔디 끝)은 모두 벽
    if (n2.d > lim) { const p = T.PTS[n2.i], t = T.TAN[n2.i], s = Math.sign(n2.lat) || 1; k.x = p[0] - t[1] * s * (lim - 1); k.y = p[1] + t[0] * s * (lim - 1); k.v *= .55; k.m += angDiff(T.ANG[n2.i] + (k.v < 0 ? Math.PI : 0), k.m) * .6; k.bump = performance.now(); }   // [변경 12-16] 후진 중이면 뒤쪽 기준으로 벽을 따라가요
    const prev = k.i, N = T.N; k.i = n2.i;
    for (const [bit, f] of [[1, .25], [2, .5], [4, .75]]) if (Math.abs(k.i - Math.round(f * N)) < 25) k.cp |= bit;
    if (prev > N * .8 && k.i < N * .2) { if (k.lap === 0 || k.cp === 7) { k.lap++; k.cp = 0; k.lapAt = performance.now(); } }
    else if (prev < N * .2 && k.i > N * .8 && k.lap > 0) { k.lap--; k.cp = 7; }
    k.wrongT = Math.cos(k.m + (k.v < 0 ? Math.PI : 0) - T.ANG[k.i]) < -.3 && Math.abs(k.v) > 60 ? k.wrongT + dt : 0;   // [변경 12-16] 역주행 = 실제로 움직이는 방향 기준 (뒤를 보고 있어도 맵 방향으로 가면 역주행 아님)
    for (const o of T.obstacles || []) {   // [추가] 장애물(동상)에 부딪히면 밀려나고 느려져요
      const dx = k.x - o.x, dy = k.y - o.y, dd = Math.hypot(dx, dy), lim2 = o.r + R_KART;
      if (dd < lim2) { const nx = dd ? dx / dd : -Math.sin(k.m), ny = dd ? dy / dd : Math.cos(k.m); k.x = o.x + nx * (lim2 + 1); k.y = o.y + ny * (lim2 + 1); if (k.v > 120) k.bump = performance.now(); k.v *= .35; }
    }
  }
  const AI_CFG = { easy: { sp: .80, look: 14, drift: 0, err: .16, item: [2.5, 6], corner: .9 }, normal: { sp: .90, look: 16, drift: .35, err: .08, item: [1.5, 4], corner: 1 }, hard: { sp: 1.12, look: 23, drift: 1, err: .0075, item: [.25, .85], corner: 1.26 }   /* [변경 12-21] 어려움 AI 2배: 사람보다 빠른 정도 6% → 12% · 실수 절반 · 아이템 2배 자주 · 코너 더 과감 (12-14: sp 1.06 · err .015 · item .5~1.7 · corner 1.16) */ };
  const st0 = k => k.st || {};
  function aiInput(T, k, lvl, rub = 1) {
    const cfg = AI_CFG[lvl] || AI_CFG.normal, ahead = T.wrap(k.i + cfg.look + Math.round(Math.abs(k.v) / 45)), p = T.PTS[ahead], t = T.TAN[ahead];
    let lane = k.lane || 0;
    for (const o of T.obstacles || []) { const di = T.wrap(o.i - k.i); if (di < 45 || di > T.N - 6) lane = o.lat != null ? -Math.sign(o.lat) * 50 : (k.lane >= 0 ? 1 : -1) * 66; }   // [추가 12-14] 기둥은 반대쪽으로   // 동상 앞뒤에선 옆으로 비켜 가요
    const d = angDiff(Math.atan2(p[1] + t[0] * lane - k.y, p[0] - t[1] * lane - k.x), k.a);
    k.wob = ((k.wob || 0) + (Math.random() - .5) * cfg.err) * .95;
    const bend = T.BEND[k.i]; k.bonus = cfg.sp * rub;
    // [변경] 앞으로 나올 커브를 미리 보고, 그 커브를 돌 수 있는 속도까지 미리 줄여요 (핸들이 무거워진 만큼)
    let vAllow = Infinity;
    for (let j = 4; j <= 90; j += 4) {
      const a0 = T.ANG[T.wrap(k.i + j)], a1 = T.ANG[T.wrap(k.i + j + 15)], dth = Math.abs(angDiff(a1, a0)) + 1e-3;
      const vNeed = TURN * (st0(k).tu || 1) * 150 / dth * (cfg.corner || 1.0), dist = j * 10;
      vAllow = Math.min(vAllow, Math.sqrt(vNeed * vNeed + 2 * BRAKE * .55 * dist));
    }
    return { steer: Math.max(-1, Math.min(1, d * 2.4 + k.wob)), brake: k.v > vAllow * 1.02, drift: bend > .9 && Math.random() < cfg.drift };
  }

  // =====================================================================
  //  땅 그림 (위에서 본 지도) — 경기 화면 · 미니맵에 같이 써요
  // =====================================================================
  function shade(h, f) { const t = String(h), mm = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(t), n = mm ? 0 : parseInt(t.slice(1), 16), r = mm ? +mm[1] : n >> 16, g = mm ? +mm[2] : (n >> 8) & 255, b = mm ? +mm[3] : n & 255, m = v => Math.round(Math.max(0, Math.min(255, f > 1 ? v + (255 - v) * (f - 1) : v * f))); return `rgb(${m(r)},${m(g)},${m(b)})`; }
  const pathCache = {};
  function trackPath(T) { if (pathCache[T.idx]) return pathCache[T.idx]; const p = new Path2D(); T.PTS.forEach((q, i) => p[i ? "lineTo" : "moveTo"](q[0], q[1])); p.closePath(); return (pathCache[T.idx] = p); }
  function paintGround(ctx, T, opts = {}) {   // 월드 좌표로 그려요 (ctx 변환은 밖에서)
    const HH = T.half || HALF;
    const th = T.th, r = rng(5 + T.idx), tp = trackPath(T);
    ctx.fillStyle = th.ground[0]; ctx.fillRect(-200, -200, T.W + 400, T.H + 400);
    for (let i = 0; i < (opts.light ? 1500 : 9000); i++) { ctx.fillStyle = th.ground[1 + (i % 2)]; ctx.fillRect(r() * T.W, r() * T.H, 6 + r() * 10, 4); }
    if (!opts.light) {   // [추가] 땅 질감: 잔디 깎은 줄무늬 · 모래 물결 · 눈 그늘
      ctx.save();
      if (T.id === "village" || T.id === "rift") { ctx.translate(T.W / 2, T.H / 2); ctx.rotate(.5); ctx.fillStyle = "rgba(255,255,255,.055)"; for (let x = -T.W * 1.2; x < T.W * 1.2; x += 220) ctx.fillRect(x, -T.H * 1.3, 110, T.H * 2.6); }
      else if (T.id === "desert" || T.id === "beach") { ctx.strokeStyle = "rgba(120,80,30,.09)"; ctx.lineWidth = 4; for (let y = 0; y < T.H; y += 46) { ctx.beginPath(); for (let x = -40; x < T.W + 40; x += 40) ctx.lineTo(x, y + Math.sin(x / 140 + y * .03) * 14); ctx.stroke(); } }
      else if (T.id === "maple") { for (let n = 0; n < 900; n++) { ctx.fillStyle = ["rgba(220,38,38,.35)", "rgba(234,88,12,.35)", "rgba(234,179,8,.38)", "rgba(120,53,15,.25)"][n % 4]; ctx.save(); ctx.translate(r() * T.W, r() * T.H); ctx.rotate(r() * 6); ctx.beginPath(); ctx.ellipse(0, 0, 9, 5, 0, 0, 7); ctx.fill(); ctx.restore(); } }   // 떨어진 낙엽
      else if (T.id === "space") { for (let n = 0; n < 1400; n++) { const b = r(); ctx.fillStyle = b > .92 ? "#fde68a" : b > .84 ? "#a5f3fc" : "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(r() * T.W, r() * T.H, b > .95 ? 3.2 : 1.4 + b, 0, 7); ctx.fill(); }   // 별
        for (let n = 0; n < 14; n++) { const nx = r() * T.W, ny = r() * T.H, nr = 260 + r() * 360, ng = ctx.createRadialGradient(nx, ny, 0, nx, ny, nr); ng.addColorStop(0, ["rgba(168,85,247,.22)", "rgba(56,189,248,.18)", "rgba(244,114,182,.18)"][n % 3]); ng.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = ng; ctx.fillRect(nx - nr, ny - nr, nr * 2, nr * 2); } }   // 성운
      else if (T.id === "snowday" || T.id === "snowday_h") { for (let n = 0; n < 260; n++) { const sx2 = r() * T.W, sy2 = r() * T.H, sr = 6 + r() * 16, sg = ctx.createRadialGradient(sx2, sy2, 0, sx2, sy2, sr); sg.addColorStop(0, "rgba(255,255,255,.9)"); sg.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx2, sy2, sr, 0, 7); ctx.fill(); }   // 그림처럼 동글동글 번진 눈송이
        for (let n = 0; n < 90; n++) { ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.beginPath(); ctx.ellipse(r() * T.W, r() * T.H, 80 + r() * 160, 24 + r() * 40, r() * 3, 0, 7); ctx.fill(); } }
      else if (T.id === "snow") { for (let n = 0; n < 160; n++) { ctx.fillStyle = "rgba(120,150,190,.07)"; ctx.beginPath(); ctx.ellipse(r() * T.W, r() * T.H, 60 + r() * 120, 20 + r() * 40, r() * 3, 0, 7); ctx.fill(); } }
      ctx.restore();
      for (let i = 0; i < 5000; i++) { ctx.fillStyle = i % 3 ? "rgba(0,0,0,.05)" : "rgba(255,255,255,.07)"; ctx.fillRect(r() * T.W, r() * T.H, 2, 5 + r() * 4); }   // 풀잎 · 알갱이
    }
    // 물 (호수 · 바다 · 얼음)
    if (T.def.sea) for (const P of T.def.sea) {   // [추가 12-14] 125S: 섬 둘레 파란 바다 + 하얀 물결 + 바위
      ctx.save(); ctx.beginPath(); P.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p[0], p[1])); ctx.closePath();
      ctx.fillStyle = th.water[1]; ctx.fill(); ctx.clip();
      for (let i = 0; i < 80; i++) { const x = r() * T.W, y = r() * T.H; ctx.strokeStyle = `rgba(255,255,255,${.12 + r() * .25})`; ctx.lineWidth = 4 + r() * 4; ctx.beginPath(); ctx.arc(x, y, 30 + r() * 60, Math.PI * 1.15, Math.PI * 1.75); ctx.stroke(); }
      ctx.restore();
      ctx.save(); ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 14; ctx.setLineDash([30, 18]); ctx.beginPath(); P.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p[0], p[1])); ctx.closePath(); ctx.stroke(); ctx.restore();
    }
    ctx.beginPath(); T.water.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p[0], p[1])); ctx.closePath();
    ctx.lineJoin = "round"; ctx.lineWidth = 46; ctx.strokeStyle = th.rim; ctx.stroke();
    const xs = T.water.map(p => p[0]), ys = T.water.map(p => p[1]);
    const wg = ctx.createLinearGradient(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)); wg.addColorStop(0, th.water[0]); wg.addColorStop(1, th.water[1]);
    ctx.fillStyle = wg; ctx.fill();
    if (!opts.light) { ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 5; for (let i = 0; i < 60; i++) { const x = Math.min(...xs) + r() * (Math.max(...xs) - Math.min(...xs)), y = Math.min(...ys) + r() * (Math.max(...ys) - Math.min(...ys)); if (!inPoly(x, y, T.water)) continue; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 30, y - 10, x + 60, y); ctx.stroke(); } }
    // 꽃 · 조개 · 눈 결정
    if (!opts.light) for (const f of T.flowers) { ctx.fillStyle = T.id === "space" ? ["#ffffff", "#a5f3fc", "#fde68a", "#f0abfc"][f.c % 4] : T.id === "maple" ? ["#dc2626", "#f97316", "#eab308", "#92400e"][f.c % 4] : T.id === "snow" ? "#cfe0f2" : T.id === "snowday" ? "rgba(255,255,255,.85)" : T.id === "beach" ? ["#ffffff", "#f8b4c8", "#ffd6a0"][f.c % 3] : ["#ffd84d", "#ff7eb6", "#ffffff", "#ff9f43"][f.c % 4]; ctx.beginPath(); ctx.arc(f.x, f.y, 5, 0, 7); ctx.fill(); }
    // 집 그림자 자리 (바닥에 살짝)
    if (opts.houses) for (const h of T.houses) { ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.rot); ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.fillRect(-h.w / 2 - 8, -h.h / 2 - 8, h.w + 16, h.h + 16); ctx.restore(); }
    // [추가] 기지 광장 (돌 바닥 · 팀 색 고리)
    for (const [bx, by, col] of (T.def.bases || [])) {
      ctx.fillStyle = "#5c6670"; ctx.beginPath(); ctx.arc(bx, by, 520, 0, 7); ctx.fill();
      ctx.strokeStyle = "#47505a"; ctx.lineWidth = 6; for (let rr = 140; rr < 520; rr += 95) { ctx.beginPath(); ctx.arc(bx, by, rr, 0, 7); ctx.stroke(); }
      ctx.strokeStyle = col; ctx.globalAlpha = .7; ctx.lineWidth = 22; ctx.beginPath(); ctx.arc(bx, by, 505, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(bx, by, 0, bx, by, 170); g.addColorStop(0, "#fff"); g.addColorStop(.35, col); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, 170, 0, 7); ctx.fill();
    }
    // 도로 — [변경] 실제 서킷처럼: 아스팔트 결 · 하얀 가장자리 선 · 커브에만 빨강/하양 연석 · 타이어 자국
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    const offPath = (o, a = 0, b = T.N) => { const q = new Path2D(); for (let i = a; i <= b; i++) { const j = T.wrap(i), P = T.PTS[j], t = T.TAN[j]; const x = P[0] - t[1] * o, y = P[1] + t[0] * o; i === a ? q.moveTo(x, y) : q.lineTo(x, y); } return q; };
    if (!opts.light) { ctx.strokeStyle = "rgba(0,0,0,.16)"; ctx.lineWidth = (HH + GRASS) * 2 + 46; ctx.stroke(tp); }   // 바깥 그늘
    ctx.strokeStyle = th.fence; ctx.lineWidth = (HH + GRASS) * 2 + 14; ctx.stroke(tp);
    ctx.strokeStyle = shade(th.fence, 1.25); ctx.lineWidth = (HH + GRASS) * 2 + 4; ctx.stroke(tp);
    ctx.strokeStyle = th.shoulder; ctx.lineWidth = (HH + GRASS) * 2 - 6; ctx.stroke(tp);
    if (!opts.light) { ctx.setLineDash([10, 22]); ctx.strokeStyle = shade(th.shoulder, .86); ctx.lineWidth = (HH + GRASS) * 2 - 30; ctx.stroke(tp); ctx.setLineDash([]); }
    // 콘크리트 테두리 (직선 구간)
    ctx.strokeStyle = "#cfcac0"; ctx.lineWidth = HH * 2 + 16; ctx.stroke(tp);
    ctx.strokeStyle = "rgba(0,0,0,.18)"; ctx.lineWidth = HH * 2 + 4; ctx.stroke(tp);
    // 커브에만 연석
    { let i0 = 0; while (i0 < T.N && T.BEND[i0] > .55) i0++;
      const runs = []; let run = null;
      for (let k = 0; k < T.N; k++) { const i = (i0 + k) % T.N, on = T.BEND[i] > .55; if (on && !run) run = [i0 + k, i0 + k]; else if (on) run[1] = i0 + k; else if (run) { runs.push(run); run = null; } }
      if (run) runs.push(run);
      ctx.lineCap = "butt";
      for (const [a, b] of runs) { const q = offPath(0, a - 6, b + 6 + 22); ctx.strokeStyle = "#d92b2b"; ctx.lineWidth = HH * 2 + 26; ctx.stroke(q); ctx.setLineDash([22, 22]); ctx.strokeStyle = "#f4f4f2"; ctx.stroke(q); ctx.setLineDash([]); }
      ctx.lineCap = "round"; }
    // 아스팔트
    ctx.strokeStyle = shade(th.road, .9); ctx.lineWidth = HH * 2; ctx.stroke(tp);
    ctx.strokeStyle = th.road; ctx.lineWidth = HH * 2 - 10; ctx.stroke(tp);
    if (!opts.light) {
      for (let i = 0; i < T.N; i++) { const P = T.PTS[i], t = T.TAN[i]; for (let n = 0; n < 7; n++) { const o = (r() * 2 - 1) * (HH - 6), x = P[0] - t[1] * o + (r() - .5) * 10, y = P[1] + t[0] * o + (r() - .5) * 10; ctx.fillStyle = n % 2 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.1)"; ctx.fillRect(x, y, 2 + r() * 3, 2 + r() * 3); } }   // 자갈 결
      ctx.strokeStyle = "rgba(0,0,0,.08)"; ctx.lineWidth = 22; for (const o of [-HH * .38, HH * .38]) ctx.stroke(offPath(o));   // 타이어가 많이 지나간 자리
      ctx.strokeStyle = "rgba(255,255,255,.035)"; ctx.lineWidth = HH * .5; ctx.stroke(tp);
      for (let n = 0; n < 26; n++) { const i = Math.floor(r() * T.N), P = T.PTS[i], o = (r() * 2 - 1) * HH * .7; ctx.fillStyle = "rgba(0,0,0,.09)"; ctx.beginPath(); ctx.ellipse(P[0] - T.TAN[i][1] * o, P[1] + T.TAN[i][0] * o, 14 + r() * 26, 8 + r() * 14, r() * 3, 0, 7); ctx.fill(); }   // 기름 얼룩 · 보수 자국
    }
    ctx.strokeStyle = "rgba(255,255,255,.88)"; ctx.lineWidth = 5; for (const o of [-(HH - 9), HH - 9]) ctx.stroke(offPath(o));   // 하얀 가장자리 선
    { // [추가] 출발 광장 (모두 같은 줄에서 출발)
      const ap = new Path2D(); for (let k = -APRON_B; k <= APRON_F; k++) { const q = T.PTS[T.wrap(k)]; k === -APRON_B ? ap.moveTo(q[0], q[1]) : ap.lineTo(q[0], q[1]); }
      ctx.lineCap = "butt"; ctx.strokeStyle = "#e53935"; ctx.lineWidth = APRON_H * 2 + 18; ctx.stroke(ap); ctx.setLineDash([24, 24]); ctx.strokeStyle = "#f5f5f5"; ctx.stroke(ap); ctx.setLineDash([]);
      ctx.strokeStyle = th.road; ctx.lineWidth = APRON_H * 2; ctx.stroke(ap); ctx.lineCap = "round";
      const g0 = T.PTS[T.wrap(-4)], ga = T.ANG[T.wrap(-4)]; ctx.save(); ctx.translate(g0[0], g0[1]); ctx.rotate(ga); ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 4;
      for (let k = 0; k < 9; k++) { const lat = (k - 4) * 31.5; ctx.beginPath(); ctx.moveTo(-26, lat - 13); ctx.lineTo(-26, lat + 13); ctx.stroke(); }
      ctx.restore();
    }
    if ((T.id === "jandong" || T.id === "jandong_h") && KIDOK["jy-full"]) {   // [추가 12-16] 🌈 쟌동원: 출발 광장 바닥에 학생 그림 전체
      const im = KIDIMG["jy-full"], q = T.PTS[T.wrap(-16)], h = APRON_H * 1.85, w = h * im.width / im.height;
      ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(T.ANG[T.wrap(-16)] + Math.PI / 2); ctx.globalAlpha = .8; ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore();
    }
    if (T.id === "snowhee" && KIDOK.snowhee) {   // [추가 12-14] ☃️ 출발 광장 바닥에 학생 눈사람 그림 (크게 · 살짝 투명)
      const im = KIDIMG.snowhee, q = T.PTS[T.wrap(-14)], h = APRON_H * 1.9, w = h * im.width / im.height;
      ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(T.ANG[T.wrap(-14)] + Math.PI / 2); ctx.globalAlpha = .7; ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore();
    }
    // 출발선 · 대시 화살표
    const p = T.PTS[0]; ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(T.ANG[0]);
    for (let rr = 0; rr < 3; rr++) for (let c = -10; c < 10; c++) { ctx.fillStyle = (rr + c) % 2 ? "#111" : "#fff"; ctx.fillRect(-12 + rr * 8, c * APRON_H / 10, 8, APRON_H / 10); }   // 넓은 출발선
    ctx.restore();
    for (const f of [.2, .42, .62, .8]) {   // 길 위 화살표
      const i = Math.round(f * T.N), q = T.PTS[i]; ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(T.ANG[i]); ctx.fillStyle = "rgba(255,255,255,.55)";
      for (const s of [-40, 40]) { ctx.beginPath(); ctx.moveTo(26, s); ctx.lineTo(-10, s - 20); ctx.lineTo(-2, s); ctx.lineTo(-10, s + 20); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
  }
  const mmCache = {};
  function minimap(T) {
    const HH = T.half || HALF;
    if (mmCache[T.idx]) return mmCache[T.idx];
    const W = 220, H = Math.round(W * T.H / T.W), c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"), s = W / T.W;
    g.fillStyle = "rgba(15,30,25,.7)"; g.fillRect(0, 0, W, H);
    g.save(); g.scale(s, s);
    g.fillStyle = T.th.water[1]; g.globalAlpha = .7; g.beginPath(); T.water.forEach((p, i) => g[i ? "lineTo" : "moveTo"](p[0], p[1])); g.closePath(); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = "#f1f5f9"; g.lineWidth = HH * 1.7; g.lineJoin = "round"; g.stroke(trackPath(T)); g.restore();
    const p = T.PTS[0], t = T.TAN[0]; g.strokeStyle = "#111"; g.lineWidth = 3; g.beginPath(); g.moveTo((p[0] + t[1] * 80) * s, (p[1] - t[0] * 80) * s); g.lineTo((p[0] - t[1] * 80) * s, (p[1] + t[0] * 80) * s); g.stroke();
    return (mmCache[T.idx] = c);
  }

  // =====================================================================
  //  [추가] 레이서 10명 · 카트 6종 (모두 이 앱만의 캐릭터예요)
  // =====================================================================
  const SKINS = ["#ffd9b8", "#f6c7a0", "#e8b48a", "#c98b62", "#fde2c8", "#a86b45", "#7a4a2e", "#ffe4d0"];
  //  [변경] 티어마다 한 명씩 — 연습 ~ 마스터는 처음부터 고를 수 있고, 그랜드마스터 · 챌린저 · 챔피언 · 승리는 히든 레이서예요
  const CHARS = [
    { name: "하늘", tier: "practice", g: "m", hair: "#3b2416", style: "short", hat: "cap", hatC: "#2563eb", shirt: "#3b82f6", skin: 0, eye: "#2b1a10", brow: "flat", nose: "button", mouth: "grin" },
    { name: "동은", tier: "bronze", g: "m", hair: "#5a2e14", style: "bowl", hat: "band", hatC: "#b4713d", shirt: "#b4713d", skin: 2, eye: "#2b1a10", acc: "freckle", brow: "thick", nose: "button", face: "wide", mouth: "smile", req: { t: "tier", id: "bronze" } },
    { name: "은비", tier: "silver", g: "f", hair: "#3f4a5a", style: "long", hat: "band", hatC: "#e5e7eb", shirt: "#94a3b8", skin: 4, eye: "#334155", acc: "blush", eyes: "big", brow: "soft", face: "oval", nose: "dot", mouth: "smile", req: { t: "tier", id: "silver" } },
    { name: "금빛", tier: "gold", g: "f", hair: "#c98a12", style: "pigtails", hat: "goggles", hatC: "#d4a017", shirt: "#eab308", skin: 1, eye: "#4a2a0a", acc: "blush", eyes: "big", brow: "soft", face: "heart", nose: "dot", mouth: "grin", req: { t: "tier", id: "gold" } },
    { name: "수정", tier: "platinum", g: "f", hair: "#2b1a10", style: "pony", hat: "beanie", hatC: "#14b8a6", shirt: "#2dd4bf", skin: 0, eye: "#115e59", acc: "blush", eyes: "big", brow: "soft", face: "oval", nose: "dot", mouth: "smile", req: { t: "tier", id: "platinum" } },
    { name: "민수", tier: "emerald", g: "m", hair: "#173b26", style: "spiky", hat: "none", shirt: "#10b981", skin: 1, eye: "#064e3b", brow: "angry", nose: "button", face: "square", mouth: "grin", req: { t: "tier", id: "emerald" } },
    { name: "빛나", tier: "diamond", g: "f", hair: "#1e3a8a", style: "long", hat: "tiara", hatC: "#7dd3fc", shirt: "#38bdf8", skin: 4, eye: "#1e3a8a", acc: "star", eyes: "big", brow: "soft", face: "heart", nose: "dot", mouth: "smile", req: { t: "tier", id: "diamond" } },
    { name: "찬용", tier: "master", g: "m", hair: "#2e1065", style: "curly", hat: "wizard", hatC: "#6b21a8", shirt: "#7e22ce", skin: 3, eye: "#1a0f08", brow: "thick", nose: "button", face: "wide", mouth: "smile", req: { t: "tier", id: "master" } },
    // 🔒 히든 레이서 (그 티어에 닿으면 나타나요)
    { name: "금아", tier: "grandmaster", g: "f", hair: "#111827", style: "pony", hat: "band", hatC: "#b91c1c", shirt: "#b91c1c", skin: 1, eye: "#7f1d1d", acc: "blush", eyes: "big", brow: "angry", face: "oval", nose: "dot", mouth: "smile", hidden: true, req: { t: "tier", id: "grandmaster" }, hint: "카트 그랜드마스터에 닿으면…" },
    { name: "도전", tier: "challenger", g: "m", hair: "#2b1a10", style: "short", hat: "helmet", hatC: "#1e40af", hatS: "#f5c542", shirt: "#1e3a8a", skin: 2, eye: "#1e3a8a", brow: "angry", nose: "button", face: "square", mouth: "grin", hidden: true, req: { t: "tier", id: "challenger" }, hint: "카트 챌린저에 닿으면…" },
    { name: "상혁", tier: "champion", g: "m", hair: "#1a1a1a", style: "side", hat: "crown", hatC: "#f5c542", shirt: "#111827", skin: 4, eye: "#3b1d0c", brow: "flat", nose: "button", face: "oval", mouth: "smile", hidden: true, req: { t: "champ" }, hint: "카트 챔피언(전체 1등)이 되면…" },
    { name: "승리", tier: "victory", hair: "#6b3a1f", style: "pony", hat: "laurel", hatC: "#d4a017", shirt: "#fbf6e6", skin: 0, eye: "#1e3a8a", acc: "star", eyes: "big", brow: "soft", nose: "dot", mouth: "grin", hidden: true, req: { t: "vic" }, hint: "승리의 스킨을 받으면…" }
  ];
  // 능력치(1.0 = 기본): sp 최고 속도 · ac 가속 · tu 핸들링 · dr 드리프트 게이지 · gr 잔디에서 속도 · bo 부스터 세기
  //  획득 조건 req: { t: "wins" | "games" | "tier" | "vic", n / id }
  //  [변경] 티어 카트 12종 — 카트 최고 점수가 그 티어에 닿으면 열려요 (에메랄드 · 그랜드마스터는 카트만의 중간 단계예요)
  const KARTS = [
    { id: "practice", name: "연습 카트", body: "#2563eb", trim: "#ffffff", seat: "#374151", type: "basic", desc: "누구나 처음 타는 기본 카트", st: { sp: 1, ac: 1, tu: 1, dr: 1, gr: 1, bo: 1 } },
    { id: "bronze", name: "브론즈 카트", body: "#b4713d", trim: "#f0c08a", seat: "#3f2a1a", type: "basic", desc: "구릿빛 첫 티어 카트 · 출발이 조금 빨라요", req: { t: "tier", id: "bronze" }, st: { sp: 1.005, ac: 1.03, tu: 1, dr: 1, gr: 1, bo: 1 } },
    { id: "silver", name: "실버 카트", body: "#9ca3af", trim: "#f1f5f9", seat: "#334155", type: "basic", desc: "은빛 카트 · 핸들이 가벼워요", req: { t: "tier", id: "silver" }, st: { sp: 1.01, ac: 1.03, tu: 1.03, dr: 1.01, gr: 1, bo: 1 } },
    { id: "gold", name: "골드 카트", body: "#d4a017", trim: "#fff3b0", seat: "#422006", type: "spoiler", desc: "금빛 카트 · 부스터가 세져요", req: { t: "tier", id: "gold" }, st: { sp: 1.015, ac: 1.03, tu: 1.02, dr: 1.03, gr: 1, bo: 1.04 } },
    { id: "platinum", name: "플래티넘 카트", body: "#2bb5a5", trim: "#e0fbf6", seat: "#134e4a", type: "spoiler", desc: "청록빛 카트 · 잔디에서도 잘 달려요", req: { t: "tier", id: "platinum" }, st: { sp: 1.02, ac: 1.03, tu: 1.03, dr: 1.03, gr: 1.08, bo: 1.04 } },
    { id: "emerald", name: "에메랄드 카트", body: "#059669", trim: "#a7f3d0", seat: "#064e3b", type: "spoiler", desc: "초록 보석 카트 · 드리프트 게이지가 잘 차요", req: { t: "tier", id: "emerald" }, st: { sp: 1.022, ac: 1.04, tu: 1.03, dr: 1.07, gr: 1.05, bo: 1.05 } },
    { id: "diamond", name: "다이아 카트", body: "#7dd3fc", trim: "#e0f2fe", seat: "#1e3a8a", type: "wing", desc: "빠르고 잘 꺾이는 다이아의 카트", req: { t: "tier", id: "diamond" }, st: { sp: 1.03, ac: 1.04, tu: 1.04, dr: 1.06, gr: 1.05, bo: 1.05 } },
    { id: "master", name: "마스터 카트", body: "#6b21a8", trim: "#e9d5ff", seat: "#1c1917", type: "wing", desc: "보랏빛 마스터의 카트 · 모든 능력이 고르게 좋아요", req: { t: "tier", id: "master" }, st: { sp: 1.035, ac: 1.05, tu: 1.05, dr: 1.07, gr: 1.07, bo: 1.07 } },
    { id: "grandmaster", name: "그랜드마스터 카트", body: "#b91c1c", trim: "#fecaca", seat: "#1c1917", type: "rocket", desc: "붉은 그랜드마스터의 로켓 카트 · 부스터가 아주 세요", req: { t: "tier", id: "grandmaster" }, st: { sp: 1.038, ac: 1.05, tu: 1.05, dr: 1.08, gr: 1.07, bo: 1.1 } },
    { id: "challenger", name: "챌린저 카트", body: "#1e3a8a", trim: "#f5c542", seat: "#0b1f4d", type: "wing", desc: "파랑 · 금빛 챌린저의 카트", req: { t: "tier", id: "challenger" }, st: { sp: 1.04, ac: 1.06, tu: 1.06, dr: 1.08, gr: 1.08, bo: 1.08 } },
    { id: "champion", name: "챔피언 카트", body: "#111827", trim: "#f5c542", seat: "#7f1d1d", type: "wing", desc: "👑 카트 챔피언(전체 1등)만 타는 검정 · 황금 카트", req: { t: "champ" }, vic: true, st: { sp: 1.042, ac: 1.06, tu: 1.06, dr: 1.09, gr: 1.08, bo: 1.09 } },
    { id: "victory", name: "승리의 카트", body: "#fbf6e6", trim: "#d4a017", seat: "#1e3a8a", type: "spoiler", desc: "🏆 승리의 스킨을 받은 학생의 카트", req: { t: "vic" }, vic: true, st: { sp: 1.04, ac: 1.06, tu: 1.05, dr: 1.08, gr: 1.07, bo: 1.08 } },
    // [추가 12-21] 🌈 무지개 카트 — 🧤 무지개 장갑 이상(장갑 점수 1100점)에 한 번이라도 닿으면 계속 탈 수 있어요
    { id: "rainbow", name: "무지개 카트", body: "#ffffff", trim: "#ffffff", seat: "#312e81", type: "rainbow", desc: "🌈 무지개 장갑 이상만 타는 일곱 빛깔 카트 · 반짝이는 무지개 몸통과 날개", req: { t: "glove", min: 1100 }, st: { sp: 1.025, ac: 1.03, tu: 1.025, dr: 1.03, gr: 1, bo: 1.035 } },
    // 🏁 카트 토너먼트 우승 보상 — 선생님이 지급해요 (파란색 · 금색)
    { id: "tdriver", name: "승리의 카트 · 블루골드", body: "#1e40af", trim: "#f5c542", seat: "#0b1f4d", type: "wing", desc: "🏁 카트 토너먼트 우승자에게 선생님이 주는 파랑 · 금빛 카트", req: { t: "grant" }, vic: true, st: { sp: 1.04, ac: 1.06, tu: 1.05, dr: 1.08, gr: 1.07, bo: 1.08 } },
    // [추가 12-16] 🎁 랜덤박스 카트 (학생 그림 그대로) — 상점에서 팔지 않고 랜덤박스에서만 아주 드물게 나와요
    { id: "bx_kfrog", name: "개굴 카트", body: "#2563eb", trim: "#65d01e", seat: "#ffffff", type: "frog", desc: "🐸 학생 그림을 따라 그린 개굴 카트 (랜덤박스 · 선생님 지급) · 골드 카트와 같은 성능", req: { t: "box", id: "bx_kfrog" }, st: { sp: 1.015, ac: 1.03, tu: 1.02, dr: 1.03, gr: 1, bo: 1.04 } },
    { id: "bx_kspider", name: "스파이더 카트", body: "#e11d1d", trim: "#111111", seat: "#111111", type: "spider", desc: "🕷️ 학생 그림을 따라 그린 스파이더 카트 (랜덤박스 · 선생님 지급) · 골드 카트와 같은 성능", req: { t: "box", id: "bx_kspider" }, st: { sp: 1.015, ac: 1.03, tu: 1.02, dr: 1.03, gr: 1, bo: 1.04 } },
    // [추가 12-16] 📦 카트라넵 — 선생님 지급 · 뒤를 보고(후진으로) 달리는 종이 상자 카트, 속도 1.5배
    //   조작은 다른 카트와 똑같아요: ⬆ 누르면 맵이 진행되는 방향으로 가요(역주행 아님). 그림만 뒤를 보고 있어요.
    // [추가 12-17] ⏱ 타임 어택 카트 — 쟌동원 (하드) 타임 어택에서만 타요 (모두 같은 카트 · 고르기 창에는 잠긴 채로 보여요)
    { id: "ta", name: "타임 어택 카트", body: "#0f172a", trim: "#22d3ee", seat: "#f43f5e", type: "ta", taOnly: true, desc: "⏱ 타임 어택 전용 카트 · 모두 같은 카트로 기록만 겨뤄요 · 최고 속도 20% ↑ · 브레이크 없음", req: { t: "ta" }, st: { sp: 1.224, ac: 1.04, tu: 1.03, dr: 1.04, gr: 1, bo: 1.04 } },
    { id: "cartranep", name: "카트라넵", body: "#c98a4b", trim: "#8a5a2b", seat: "#5b3a1e", type: "box", desc: "📦 후진(⬇) 최고 속도가 기존 카트의 1.7배인 종이 상자 카트 · 앞으로는 최고 80km/h · 부스터를 쓰면 오히려 느려져요", req: { t: "grantbox" }, st: { sp: 1, ac: 1.4, tu: 1.6, dr: 1, gr: 1.2, bo: 1, fwd: 225, rev: 1.7, bslow: .6 } },   // [변경 12-16] 핸들 1.05 → 1.6 (방향 전환이 잘 돼요)   // [변경 12-16] 진짜 후진: fwd = 앞 최고 속도(225 ≈ 80km/h) · rev = 후진 최고 속도 배수 · bslow = 부스터 쓰면 느려지는 배수
    // [추가 12-21] 🛷 린린차 — 학생 그림 썰매(그대로 오려 붙임) · 앞에서 도트 루돌프가 끌어요 · [변경] 랜덤박스에서만 (예전 id linlin은 연습 카트로 돌아가요)
    { id: "bx_linlin", name: "린린차", body: "#e3342f", trim: "#b8692e", seat: "#7a3e12", type: "sleigh", req: { t: "box", id: "bx_linlin" }, desc: "🛷 산타의 썰매! 앞에서 빨간 코 루돌프가 끌어요 (학생 그림 · 랜덤박스) · 골드 카트와 같은 성능", st: { sp: 1.015, ac: 1.03, tu: 1.02, dr: 1.03, gr: 1, bo: 1.04 } },
  ];

  const kartDef = id => KARTS.find(k => k.id === id) || KARTS[0];
  // ---- 레이서 그리기 (앉은 모습: 머리 · 몸통 · 팔) ----
  //  cx, cy = 엉덩이 자리(화면), s = 1단위 픽셀, view: "front" | "back", sq = 옆으로 볼 때 가로 줄임(0.55~1), lean = 좌우 기울기
  // [추가] 얼굴형
  function facePath(ctx, S, f, hy, hr) {
    if (f === "oval") { ctx.ellipse(0, S(hy + 1), S(hr * .88), S(hr * 1.02), 0, 0, 7); return; }
    if (f === "wide") { ctx.ellipse(0, S(hy + 1), S(hr * 1.08), S(hr * .92), 0, 0, 7); return; }
    if (f === "square") { const r = S(4), x0 = S(-hr * .96), x1 = S(hr * .96), y0 = S(hy - hr * .9), y1 = S(hy + hr * .95); ctx.moveTo(x0 + r, y0); ctx.arcTo(x1, y0, x1, y1, r); ctx.arcTo(x1, y1, x0, y1, r); ctx.arcTo(x0, y1, x0, y0, r); ctx.arcTo(x0, y0, x1, y0, r); ctx.closePath(); return; }
    if (f === "heart") { ctx.moveTo(S(-hr), S(hy - 2)); ctx.bezierCurveTo(S(-hr), S(hy - hr * 1.15), S(hr), S(hy - hr * 1.15), S(hr), S(hy - 2)); ctx.bezierCurveTo(S(hr), S(hy + 5), S(3.5), S(hy + hr), 0, S(hy + hr * 1.02)); ctx.bezierCurveTo(S(-3.5), S(hy + hr), S(-hr), S(hy + 5), S(-hr), S(hy - 2)); ctx.closePath(); return; }
    ctx.ellipse(0, S(hy + .5), S(hr), S(hr * .95), 0, 0, 7);
  }
  // [추가] 눈 · 눈썹 · 코 · 입 · 볼
  function drawFace(ctx, S, C, hy) {
    const ey = C.eyes || "round", line = (w, col) => { ctx.strokeStyle = col; ctx.lineWidth = S(w); ctx.lineCap = "round"; };
    for (const sx of [-1, 1]) {
      const ex = S(sx * 3.8), eyY = S(hy + 1.8);
      if (ey === "round" || ey === "big" || (ey === "wink" && sx < 0)) {
        // [변경] 귀여운 눈: 흰자 없이 동글동글한 까만 눈 + 큰 반짝이 두 개
        const k = ey === "big" ? 1.12 : 1, cyE = S(hy + 2.1), eg = ctx.createLinearGradient(0, cyE - S(2.2 * k), 0, cyE + S(2.2 * k));
        eg.addColorStop(0, shade(C.eye, .55)); eg.addColorStop(1, shade(C.eye, 1.25));
        ctx.fillStyle = eg; ctx.beginPath(); ctx.ellipse(ex, cyE, S(1.75 * k), S(2.15 * k), 0, 0, 7); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(ex - S(.55 * k), cyE - S(.8 * k), S(.75 * k), 0, 7); ctx.fill();
        ctx.globalAlpha = .85; ctx.beginPath(); ctx.arc(ex + S(.6 * k), cyE + S(.85 * k), S(.35 * k), 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      } else if (ey === "smile" || ey === "wink") { line(.9, C.eye); ctx.beginPath(); ctx.arc(ex, S(hy + 2.6), S(2), 1.1 * Math.PI, 1.9 * Math.PI); ctx.stroke(); }
      else if (ey === "sleepy") { line(.9, C.eye); ctx.beginPath(); ctx.arc(ex, S(hy + 1), S(2), .1 * Math.PI, .9 * Math.PI); ctx.stroke(); }
      else if (ey === "dot") { ctx.fillStyle = C.eye; ctx.beginPath(); ctx.arc(ex, eyY, S(1.1), 0, 7); ctx.fill(); }
      else if (ey === "cool") { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(ex, eyY, S(2.4), S(1.6), 0, 0, 7); ctx.fill(); ctx.fillStyle = C.eye; ctx.beginPath(); ctx.ellipse(ex + S(sx * .5), eyY, S(1.3), S(1.4), 0, 0, 7); ctx.fill(); line(.8, "#1f2937"); ctx.beginPath(); ctx.moveTo(ex - S(2.6), S(hy + .4)); ctx.lineTo(ex + S(2.6), S(hy + .2)); ctx.stroke(); }
      else if (ey === "star") { ctx.fillStyle = C.eye; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = S(i % 2 ? 1.1 : 2.6); ctx[i ? "lineTo" : "moveTo"](ex + Math.cos(a) * r, eyY + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); }
      // 눈썹
      const bw = C.brow || "none";
      if (bw !== "none") { line(bw === "thick" ? 1.3 : .75, shade(C.hair, .8)); ctx.beginPath(); const by = S(hy - 2.4);
        if (bw === "soft") { ctx.moveTo(ex - S(2), by + S(.4)); ctx.quadraticCurveTo(ex, by - S(.8), ex + S(2), by + S(.4)); }
        else if (bw === "angry") { ctx.moveTo(ex - S(sx * 2.2), by - S(.8)); ctx.lineTo(ex + S(sx * 2), by + S(.8)); }
        else if (bw === "worry") { ctx.moveTo(ex - S(sx * 2.2), by + S(.8)); ctx.lineTo(ex + S(sx * 2), by - S(.6)); }
        else { ctx.moveTo(ex - S(2.2), by); ctx.lineTo(ex + S(2.2), by); }
        ctx.stroke(); }
      if (C.acc === "blush" || C.acc === "star") { ctx.fillStyle = "rgba(255,120,140,.45)"; ctx.beginPath(); ctx.ellipse(S(sx * 6.4), S(hy + 5.2), S(1.9), S(1.1), 0, 0, 7); ctx.fill(); }
    }
    if (C.acc === "freckle") { ctx.fillStyle = "rgba(150,80,40,.55)"; for (const [x, y] of [[-6, 4.6], [-5, 5.6], [5, 4.6], [6, 5.6]]) { ctx.beginPath(); ctx.arc(S(x), S(hy + y), S(.45), 0, 7); ctx.fill(); } }
    if (C.acc === "glasses") { ctx.strokeStyle = "#1f2937"; ctx.lineWidth = S(.7); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(S(sx * 3.8), S(hy + 1.8), S(3.1), 0, 7); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(S(-.8), S(hy + 1.6)); ctx.lineTo(S(.8), S(hy + 1.6)); ctx.stroke(); }
    if (C.acc === "bandaid") { ctx.save(); ctx.translate(S(5.6), S(hy + 5)); ctx.rotate(-.5); ctx.fillStyle = "#f5d0a9"; ctx.fillRect(S(-2.4), S(-.9), S(4.8), S(1.8)); ctx.fillStyle = "#e7b98a"; ctx.fillRect(S(-.8), S(-.9), S(1.6), S(1.8)); ctx.restore(); }
    // 코
    const ns = C.nose || "none";
    if (ns === "dot") { ctx.fillStyle = "rgba(120,60,40,.5)"; ctx.beginPath(); ctx.arc(0, S(hy + 3.8), S(.5), 0, 7); ctx.fill(); }
    if (ns === "button") { ctx.fillStyle = shade(SKINS[C.skin] || SKINS[0], .86); ctx.beginPath(); ctx.ellipse(0, S(hy + 3.7), S(1.1), S(.8), 0, 0, 7); ctx.fill(); }
    if (ns === "pink") { ctx.fillStyle = "#f9a8b8"; ctx.beginPath(); ctx.ellipse(0, S(hy + 3.7), S(1), S(.75), 0, 0, 7); ctx.fill(); }
    // 입
    const mo = C.mouth || "smile", my = S(hy + 5.3);
    line(.7, "#8a3b2b");
    if (mo === "smile") { ctx.beginPath(); ctx.arc(0, my, S(1.6), .15 * Math.PI, .85 * Math.PI); ctx.stroke(); }
    else if (mo === "grin" || mo === "teeth") { ctx.fillStyle = "#7f1d1d"; ctx.beginPath(); ctx.moveTo(S(-2.4), my); ctx.quadraticCurveTo(0, my + S(4), S(2.4), my); ctx.closePath(); ctx.fill(); if (mo === "teeth") { ctx.fillStyle = "#fff"; ctx.fillRect(S(-1.9), my, S(3.8), S(1)); } else { ctx.fillStyle = "#f87171"; ctx.beginPath(); ctx.ellipse(0, my + S(1.9), S(1.1), S(.6), 0, 0, 7); ctx.fill(); } }
    else if (mo === "o") { ctx.fillStyle = "#7f1d1d"; ctx.beginPath(); ctx.ellipse(0, my + S(.8), S(1.1), S(1.4), 0, 0, 7); ctx.fill(); }
    else if (mo === "tongue") { ctx.beginPath(); ctx.arc(0, my, S(1.7), .1 * Math.PI, .9 * Math.PI); ctx.stroke(); ctx.fillStyle = "#f87171"; ctx.beginPath(); ctx.ellipse(S(.5), my + S(1.9), S(1), S(1.2), 0, 0, 7); ctx.fill(); }
    else if (mo === "flat") { ctx.beginPath(); ctx.moveTo(S(-1.6), my + S(.8)); ctx.lineTo(S(1.6), my + S(.8)); ctx.stroke(); }
    else if (mo === "cat") { ctx.beginPath(); ctx.arc(S(-1), my, S(1), .1 * Math.PI, .95 * Math.PI); ctx.moveTo(S(2), my + S(.2)); ctx.arc(S(1), my, S(1), .05 * Math.PI, .9 * Math.PI); ctx.stroke(); }
    else if (mo === "pout") { ctx.beginPath(); ctx.arc(0, my + S(2.2), S(1.5), 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke(); }
  }
  // [추가] 더 실감나게: 얼굴 입체 그늘 · 눈꺼풀 · 속눈썹(여자) · 머리 윤기 · 귀 그늘
  function faceExtra(ctx, S, C, hy, hr, skin) {
    const fem = C.g === "f", ey = C.eyes || "round";
    ctx.save(); ctx.beginPath(); facePath(ctx, S, C.face, hy, hr); ctx.clip();
    const jg = ctx.createLinearGradient(0, S(hy + 2), 0, S(hy + hr + 1)); jg.addColorStop(0, "rgba(0,0,0,0)"); jg.addColorStop(1, "rgba(120,60,40,.16)"); ctx.fillStyle = jg; ctx.fillRect(S(-hr - 2), S(hy + 2), S(hr * 2 + 4), S(hr));
    for (const sx of [-1, 1]) { const sg = ctx.createRadialGradient(S(sx * hr), S(hy + 2), S(1), S(sx * hr), S(hy + 2), S(5)); sg.addColorStop(0, "rgba(120,60,40,.16)"); sg.addColorStop(1, "rgba(120,60,40,0)"); ctx.fillStyle = sg; ctx.fillRect(S(sx * hr - 5), S(hy - 4), S(10), S(12)); }
    ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.beginPath(); ctx.ellipse(S(-3.5), S(hy - 1.5), S(3), S(1.6), -.3, 0, 7); ctx.fill();   // 이마 빛
    ctx.restore();
    if (fem && (ey === "round" || ey === "big")) {   // 여자: 눈꼬리에 짧은 속눈썹 하나
      const k = ey === "big" ? 1.12 : 1; ctx.strokeStyle = "#2b1a10"; ctx.lineWidth = S(.6); ctx.lineCap = "round";
      for (const sx of [-1, 1]) { const x0 = S(sx * (3.8 + 1.5 * k)), y0 = S(hy + 2.1 - 1.4 * k); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + S(sx * .7), y0 - S(.2), x0 + S(sx * 1.1), y0 - S(.9)); ctx.stroke(); }
    }
    if (fem) { ctx.fillStyle = "rgba(225,80,110,.35)"; ctx.beginPath(); ctx.ellipse(0, S(hy + 5.9), S(1.4), S(.5), 0, 0, 7); ctx.fill(); }   // 입술 색
    // 앞머리 윤기
    if (C.hat !== "ninja") { ctx.strokeStyle = shade(C.hair, 1.6); ctx.globalAlpha = .45; ctx.lineWidth = S(.9); ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(S(-1), S(hy - 2), S(hr * .75), 1.2 * Math.PI, 1.45 * Math.PI); ctx.stroke(); ctx.beginPath(); ctx.arc(S(1), S(hy - 2), S(hr * .75), 1.55 * Math.PI, 1.7 * Math.PI); ctx.stroke(); ctx.globalAlpha = 1; }
  }
  function drawRacer(ctx, cx, cy, s, ci, view, sq = 1, lean = 0, crown = false) {
    const C = CHARS[((ci | 0) % CHARS.length + CHARS.length) % CHARS.length], skin = SKINS[C.skin] || SKINS[0], back = view === "back";
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sq, 1); ctx.rotate(lean);
    const S = v => v * s;
    // 몸통 (티셔츠)
    const tg = ctx.createLinearGradient(S(-9), 0, S(9), 0); tg.addColorStop(0, shade(C.shirt, .8)); tg.addColorStop(.5, shade(C.shirt, 1.08)); tg.addColorStop(1, shade(C.shirt, .78));
    ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(S(-8), 0); ctx.quadraticCurveTo(S(-10), S(-10), S(-7), S(-15)); ctx.lineTo(S(7), S(-15)); ctx.quadraticCurveTo(S(10), S(-10), S(8), 0); ctx.closePath(); ctx.fill();
    {   // [추가] 레이싱 슈트: 어깨 줄 · 지퍼 · 가슴 배지 · 옷 주름 그늘
      ctx.save(); ctx.clip();
      ctx.fillStyle = "rgba(255,255,255,.85)"; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(S(sx * 7.6), S(-14.6)); ctx.lineTo(S(sx * 9.6), S(-6)); ctx.lineTo(S(sx * 8.4), S(-6)); ctx.lineTo(S(sx * 6.2), S(-14.6)); ctx.fill(); }
      ctx.fillStyle = "rgba(0,0,0,.14)"; ctx.fillRect(S(-9), S(-4), S(18), S(4));
      if (!back) { ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = S(.5); ctx.beginPath(); ctx.moveTo(0, S(-12)); ctx.lineTo(0, 0); ctx.stroke(); ctx.fillStyle = "#e5e7eb"; ctx.fillRect(S(-.5), S(-11.5), S(1), S(1.6));
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(S(4), S(-9.5), S(1.8), 0, 7); ctx.fill(); ctx.fillStyle = shade(C.shirt, .7); ctx.beginPath(); ctx.arc(S(4), S(-9.5), S(1.1), 0, 7); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.fillRect(S(-6.5), S(-9), S(3.6), S(.8)); ctx.fillRect(S(-6.5), S(-7.6), S(2.6), S(.8)); }
      else { ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.font = `900 ${S(4.6)}px sans-serif`; ctx.textAlign = "center"; ctx.fillText(String((CHARS.indexOf(C) % 12) + 1), 0, S(-5.5)); }
      ctx.restore();
    }
    // 팔 (앞으로 뻗어 핸들을 잡아요)
    ctx.strokeStyle = shade(C.shirt, .92); ctx.lineCap = "round"; ctx.lineWidth = S(4.2);
    const arm = (sx) => { ctx.beginPath(); ctx.moveTo(S(sx * 7), S(-13)); ctx.quadraticCurveTo(S(sx * 10.5), S(-6), S(sx * 6), S(back ? -3 : -2)); ctx.stroke(); ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(S(sx * 5.5), S(back ? -2.5 : -1.5), S(2.3), 0, 7); ctx.fill(); };
    arm(-1); arm(1);
    if (!back) { ctx.fillStyle = shade(C.shirt, 1.25); ctx.beginPath(); ctx.moveTo(S(-3), S(-15)); ctx.lineTo(0, S(-11.5)); ctx.lineTo(S(3), S(-15)); ctx.closePath(); ctx.fill(); }   // 옷깃
    // 목 · 머리
    ctx.fillStyle = shade(skin, .9); ctx.fillRect(S(-2.2), S(-17.5), S(4.4), S(3)); ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fillRect(S(-2.2), S(-17.5), S(4.4), S(1.2));
    const hy = -27, hr = 10.5;
    const hairBack = () => {   // 머리 뒤쪽에 늘어지는 머리카락
      ctx.fillStyle = C.hair;
      if (C.style === "long") {   // [변경] 어깨까지 내려오는 양옆 머리 (턱 밑은 비워요)
        ctx.beginPath(); ctx.arc(0, S(hy - 1), S(hr + 1.6), 0, 7); ctx.fill();
        for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(S(sx * (hr + 1.6)), S(hy - 1)); ctx.quadraticCurveTo(S(sx * (hr + 3.2)), S(hy + 9), S(sx * (hr + 1.5)), S(hy + 15)); ctx.quadraticCurveTo(S(sx * (hr - 2)), S(hy + 14), S(sx * (hr - 3.5)), S(hy + 6)); ctx.lineTo(S(sx * (hr - 3)), S(hy - 1)); ctx.closePath(); ctx.fill(); }
        if (back) { ctx.beginPath(); ctx.ellipse(0, S(hy + 8), S(hr + 1), S(8), 0, 0, 7); ctx.fill(); }
      }
      if (C.style === "pigtails") for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(S(sx * (hr + 2.5)), S(hy + 4), S(3.4), S(6.5), sx * .35, 0, 7); ctx.fill(); }
      if (C.style === "buns") for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(S(sx * 7.5), S(hy - 9), S(4.2), 0, 7); ctx.fill(); }
      if (C.style === "pony") { ctx.beginPath(); if (back) ctx.ellipse(0, S(hy + 8), S(3.6), S(7.5), 0, 0, 7); else ctx.ellipse(S(hr + 2.2), S(hy + 4), S(3.2), S(7.5), -.35, 0, 7); ctx.fill(); if (!back) { ctx.fillStyle = C.hatC && C.hat === "band" ? C.hatC : "#f472b6"; ctx.beginPath(); ctx.arc(S(hr + .6), S(hy - 2.5), S(1.5), 0, 7); ctx.fill(); ctx.fillStyle = C.hair; } }   // 앞에서 보면 옆으로 흘러내린 포니테일
    };
    hairBack();
    // 귀
    ctx.fillStyle = shade(skin, .95); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(S(sx * (hr - .3)), S(hy + 1.5), S(2), S(2.8), 0, 0, 7); ctx.fill(); }
    // 얼굴(앞) 또는 뒷머리(뒤)
    if (back) {
      const hg = ctx.createRadialGradient(S(-3), S(hy - 4), S(1), 0, S(hy), S(hr + 1)); hg.addColorStop(0, shade(C.hair, 1.35)); hg.addColorStop(1, shade(C.hair, .8));
      ctx.fillStyle = shade(skin, .88); ctx.beginPath(); ctx.ellipse(0, S(hy + 9.5), S(4.2), S(2.6), 0, 0, 7); ctx.fill();   // 목덜미
      ctx.fillStyle = hg; ctx.beginPath(); ctx.moveTo(S(-hr), S(hy + 4));
      ctx.bezierCurveTo(S(-hr - 1), S(hy - hr * 1.3), S(hr + 1), S(hy - hr * 1.3), S(hr), S(hy + 4));
      for (let i = 0; i <= 6; i++) { const t = i / 6, xx = hr - t * hr * 2; const deep = C.style === "short" || C.style === "spiky" || C.style === "side" ? 8.5 : 10.5; ctx.quadraticCurveTo(S(xx + hr / 6), S(hy + deep + (i % 2 ? .8 : -.6)), S(xx), S(hy + deep - 1 + (i % 2 ? 0 : 1.4))); }   // 뒷머리 끝 (삐죽삐죽)
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = shade(C.hair, 1.45); ctx.globalAlpha = .55; ctx.lineWidth = S(1.1); ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(S(1), S(hy - 4), S(3.2), Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); ctx.globalAlpha = 1;   // 가마 · 윤기
      if (C.style === "spiky") { ctx.fillStyle = C.hair; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(S(i * 4 - 3), S(hy - 6)); ctx.lineTo(S(i * 4.6), S(hy - 14)); ctx.lineTo(S(i * 4 + 3), S(hy - 6)); ctx.fill(); } }
      if (C.style === "curly") { ctx.fillStyle = C.hair; for (let i = 0; i < 9; i++) { const an = Math.PI * (1 + i / 8); ctx.beginPath(); ctx.arc(S(Math.cos(an) * hr), S(hy + Math.sin(an) * hr), S(3.4), 0, 7); ctx.fill(); } }
    } else {
      const fg = ctx.createRadialGradient(S(-3), S(hy - 3), S(1), 0, S(hy), S(hr + 1)); fg.addColorStop(0, shade(skin, 1.08)); fg.addColorStop(1, shade(skin, .92));
      ctx.fillStyle = fg; ctx.beginPath(); facePath(ctx, S, C.face, hy, hr); ctx.fill();
      // 앞머리
      ctx.fillStyle = C.hair; ctx.beginPath();
      if (C.style === "bowl") { ctx.ellipse(0, S(hy - 3), S(hr + .8), S(hr * .75), 0, Math.PI, 0); ctx.lineTo(S(hr + .8), S(hy - 1)); ctx.lineTo(S(-hr - .8), S(hy - 1)); }
      else if (C.style === "spiky") { ctx.moveTo(S(-hr - 1), S(hy - 1)); for (let i = 0; i <= 6; i++) ctx.lineTo(S(-hr + i * hr / 3), S(hy - (i % 2 ? 6 : 15))); ctx.lineTo(S(hr + 1), S(hy - 1)); ctx.quadraticCurveTo(0, S(hy - 5), S(-hr - 1), S(hy - 1)); }
      else if (C.style === "side") { ctx.ellipse(0, S(hy - 4), S(hr + .6), S(hr * .7), 0, Math.PI, 0); ctx.quadraticCurveTo(S(2), S(hy - 6), S(-hr), S(hy + 1)); }
      else if (C.style === "curly") { for (let i = 0; i < 9; i++) { const an = Math.PI * (1 + i / 8); ctx.moveTo(S(Math.cos(an) * hr + 3.2), S(hy - 2 + Math.sin(an) * hr)); ctx.arc(S(Math.cos(an) * hr), S(hy - 2 + Math.sin(an) * hr), S(3.4), 0, 7); } }
      else { ctx.ellipse(0, S(hy - 3.5), S(hr + .6), S(hr * .72), 0, Math.PI, 0); ctx.quadraticCurveTo(S(4), S(hy - 3), S(1), S(hy - 6)); ctx.quadraticCurveTo(S(-3), S(hy - 2), S(-hr - .6), S(hy - 3.5)); }
      ctx.fill();
      // 눈 · 코 · 입 · 볼  ([추가] 나만의 레이서는 표정을 골라요)
      drawFace(ctx, S, C, hy);
      faceExtra(ctx, S, C, hy, hr, skin);
    }
    // 모자 · 장식
    if (C.hat === "cap") { ctx.fillStyle = C.hatC; ctx.beginPath(); ctx.ellipse(0, S(hy - 4), S(hr + .8), S(hr * .62), 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = shade(C.hatC, .75); if (back) ctx.fillRect(S(-3), S(hy - 4.5), S(6), S(1.6)); else { ctx.beginPath(); ctx.ellipse(0, S(hy - 3.6), S(hr + 3), S(2.2), 0, 0, Math.PI); ctx.fill(); } ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, S(hy - 9), S(1.4), 0, 7); ctx.fill(); }
    if (C.hat === "beanie") { ctx.fillStyle = C.hatC; ctx.beginPath(); ctx.ellipse(0, S(hy - 4), S(hr + .9), S(hr * .75), 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = shade(C.hatC, .8); ctx.fillRect(S(-hr - .9), S(hy - 5), S(hr * 2 + 1.8), S(3)); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, S(hy - 12.5), S(2.4), 0, 7); ctx.fill(); }
    if (C.hat === "band") { ctx.fillStyle = C.hatC; ctx.fillRect(S(-hr - .4), S(hy - 5.5), S(hr * 2 + .8), S(2.6)); if (back) { ctx.beginPath(); ctx.moveTo(S(-1), S(hy - 4)); ctx.lineTo(S(-5), S(hy + 4)); ctx.lineTo(S(-2), S(hy + 4)); ctx.lineTo(S(1), S(hy - 3)); ctx.lineTo(S(5), S(hy + 5)); ctx.lineTo(S(2), S(hy - 4)); ctx.fill(); } }
    if (C.hat === "helmet") { const hc0 = C.hatC || "#f1f5f9", g2 = ctx.createLinearGradient(S(-hr), S(hy - hr), S(hr), S(hy)); g2.addColorStop(0, shade(hc0, 1.35)); g2.addColorStop(1, shade(hc0, .8)); ctx.fillStyle = g2; ctx.beginPath(); ctx.ellipse(0, S(hy - 2.5), S(hr + 1.4), S(hr * .82), 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = C.hatS || "#6366f1"; ctx.fillRect(S(-1.2), S(hy - 11), S(2.4), S(8.5)); }
    if (C.hat === "ninja") {   // 머리를 감싼 두건 + 눈 부분만 열려요
      ctx.fillStyle = C.hatC; ctx.beginPath(); ctx.ellipse(0, S(hy - .5), S(hr + 1), S(hr + .6), 0, 0, 7); ctx.fill();
      if (!back) { ctx.fillStyle = shade(skin, 1.02); ctx.fillRect(S(-hr + 1.5), S(hy - .4), S(hr * 2 - 3), S(4.4)); for (const sx of [-1, 1]) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(S(sx * 3.8), S(hy + 1.6), S(2.1), S(1.6), 0, 0, 7); ctx.fill(); ctx.fillStyle = C.eye; ctx.beginPath(); ctx.arc(S(sx * 3.8 + .3), S(hy + 1.7), S(1.1), 0, 7); ctx.fill(); } }
      ctx.fillStyle = "#dc2626"; ctx.fillRect(S(-hr - 1), S(hy - 4.5), S(hr * 2 + 2), S(2.2));
      if (back) { ctx.beginPath(); ctx.moveTo(0, S(hy - 3.5)); ctx.quadraticCurveTo(S(-6), S(hy + 2), S(-9), S(hy + 9)); ctx.lineTo(S(-6.5), S(hy + 9)); ctx.quadraticCurveTo(S(-3), S(hy + 2), S(1.5), S(hy - 3)); ctx.fill(); }
    }
    if (C.hat === "wizard") {   // 별이 박힌 고깔 모자
      ctx.fillStyle = shade(C.hatC, .85); ctx.beginPath(); ctx.ellipse(0, S(hy - 5), S(hr + 4.5), S(2.6), 0, 0, 7); ctx.fill();
      ctx.fillStyle = C.hatC; ctx.beginPath(); ctx.moveTo(S(-hr + .5), S(hy - 5)); ctx.quadraticCurveTo(S(-2), S(hy - 18), S(5), S(hy - 25)); ctx.quadraticCurveTo(S(2), S(hy - 14), S(hr - .5), S(hy - 5)); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fde047"; for (const [x2, y2] of [[-3, -9], [2, -14], [-1, -6.5]]) { ctx.beginPath(); ctx.arc(S(x2), S(hy + y2), S(1), 0, 7); ctx.fill(); }
    }
    if (C.hat === "goggles") {   // 이마에 올린 레이싱 고글
      ctx.fillStyle = "#1f2937"; ctx.fillRect(S(-hr - .6), S(hy - 7), S(hr * 2 + 1.2), S(2.2));
      if (!back) for (const sx of [-1, 1]) { const gg = ctx.createRadialGradient(S(sx * 4 - 1), S(hy - 7.5), S(.5), S(sx * 4), S(hy - 6), S(3.6)); gg.addColorStop(0, "#e0f2fe"); gg.addColorStop(1, "#0ea5e9"); ctx.fillStyle = C.hatC; ctx.beginPath(); ctx.ellipse(S(sx * 4), S(hy - 6), S(4), S(3.2), 0, 0, 7); ctx.fill(); ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(S(sx * 4), S(hy - 6), S(2.9), S(2.2), 0, 0, 7); ctx.fill(); }
    }
    if (C.hat === "tiara") {   // 보석 티아라
      ctx.fillStyle = "#e2e8f0"; ctx.beginPath(); ctx.ellipse(0, S(hy - 6), S(hr), S(2.2), 0, Math.PI, 0); ctx.lineTo(S(hr), S(hy - 5)); ctx.lineTo(S(-hr), S(hy - 5)); ctx.fill();
      if (!back) { ctx.fillStyle = C.hatC; ctx.beginPath(); ctx.moveTo(0, S(hy - 14)); ctx.lineTo(S(3), S(hy - 9.5)); ctx.lineTo(0, S(hy - 6.5)); ctx.lineTo(S(-3), S(hy - 9.5)); ctx.closePath(); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.beginPath(); ctx.moveTo(0, S(hy - 13)); ctx.lineTo(S(1.2), S(hy - 9.5)); ctx.lineTo(0, S(hy - 9)); ctx.fill(); for (const sx of [-1, 1]) { ctx.fillStyle = C.hatC; ctx.beginPath(); ctx.arc(S(sx * 5.5), S(hy - 8.2), S(1.4), 0, 7); ctx.fill(); } }
    }
    if (C.hat === "laurel") {   // 승리의 월계관
      ctx.fillStyle = C.hatC; for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) { const an = Math.PI * (sx < 0 ? 1.05 + i * .13 : 1.95 - i * .13), x2 = Math.cos(an) * (hr + .5), y2 = hy - 3 + Math.sin(an) * (hr * .8); ctx.beginPath(); ctx.ellipse(S(x2), S(y2), S(2.6), S(1.2), an + Math.PI / 2 + sx * .5, 0, 7); ctx.fill(); }
      ctx.fillStyle = shade(C.hatC, 1.3); ctx.beginPath(); ctx.arc(0, S(hy - 11.5), S(1.3), 0, 7); ctx.fill();
    }
    if (crown || C.hat === "crown") {   // 👑 챔피언 왕관
      const cy2 = hy - hr - (C.hat === "wizard" ? 1 : C.hat === "beanie" || C.hat === "cap" || C.hat === "helmet" ? 1.5 : .5), g3 = ctx.createLinearGradient(0, S(cy2 - 7), 0, S(cy2 + 1)); g3.addColorStop(0, "#fff3b0"); g3.addColorStop(.5, "#f5c542"); g3.addColorStop(1, "#b8860b");
      ctx.fillStyle = g3; ctx.beginPath(); ctx.moveTo(S(-6.5), S(cy2 + 1)); ctx.lineTo(S(-7.5), S(cy2 - 6)); ctx.lineTo(S(-3.5), S(cy2 - 2.5)); ctx.lineTo(0, S(cy2 - 8)); ctx.lineTo(S(3.5), S(cy2 - 2.5)); ctx.lineTo(S(7.5), S(cy2 - 6)); ctx.lineTo(S(6.5), S(cy2 + 1)); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#8a6a00"; ctx.lineWidth = S(.5); ctx.stroke();
      for (const [x2, col] of [[-4, "#e11d48"], [0, "#2563eb"], [4, "#16a34a"]]) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(S(x2), S(cy2 - 1.2), S(1), 0, 7); ctx.fill(); }
    }
    if (C.acc === "star") { ctx.fillStyle = "#ffd84d"; const sx = back ? -6 : 6.5, sy = hy - 6.5; ctx.beginPath(); for (let i = 0; i < 10; i++) { const r2 = i % 2 ? 1.3 : 3, an = -Math.PI / 2 + i * Math.PI / 5; ctx[i ? "lineTo" : "moveTo"](S(sx + Math.cos(an) * r2), S(sy + Math.sin(an) * r2)); } ctx.closePath(); ctx.fill(); }
    if (C.style === "pigtails" || C.style === "buns") { ctx.fillStyle = "#ff6fa8"; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(S(sx * (C.style === "buns" ? 5 : hr)), S(hy - (C.style === "buns" ? 6.5 : 1)), S(1.4), 0, 7); ctx.fill(); } }
    ctx.restore();
  }
  // ---- 둥근 모양 그리기 도우미 ----
  const TIER_RING = { bronze: ["#c07a45", 0], silver: ["#cbd5e1", 0], gold: ["#f5c542", .3], platinum: ["#2dd4bf", .6], diamond: ["#60a5fa", .8], master: ["#c084fc", 1], challenger: ["#fb7185", 1], champion: ["rainbow", 1.2] };
  // [변경] 2D 미리보기 — mode: "char"(레이서 얼굴) · "kart"(위에서 본 카트) · 그 밖(둘 다)
  function preview(cv, ci, kid, mode, ex) {
    const ctx = cv.getContext("2d"), W = cv.width, H = cv.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    if (mode === "bare") { const sc = Math.min(W, H) / 78; ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(sc, sc); kartTop(ctx, { x: 0, y: 0, a: 0 }, Object.assign({ c: ci, k: kid }, ex || {}), { noShadow: true }); ctx.restore(); return; }   // [추가 12-18] 🎬 배경 없이 오른쪽을 보는 카트 (뽑기 연출용)
    if (!(ex && ex.noBg)) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#e0f2fe"); g.addColorStop(1, "#bbf7d0"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }   // [추가 12-21] noBg: 배경 없이 (결승 중간 순위 화면)
    const look = Object.assign({ c: ci, k: kid }, ex || {});
    const kartAt = (x, y, sc) => { ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.arc(0, 0, 44, 0, 7); ctx.fill(); kartTop(ctx, { x: 0, y: 0, a: -Math.PI / 2 }, look, { noShadow: true }); ctx.restore(); };
    if (mode === "char") { const tall = ["wizard", "crown", "tiara"].includes((CHARS[ci] || {}).hat) || look.crown; drawRacer(ctx, W / 2, H * 1.03, H / (tall ? 50 : 44), ci, "front", 1, 0, !!look.crown); return; }
    if (mode === "kart") { kartAt(W / 2, H / 2, Math.min(W, H) / 100); return; }
    { const tall = ["wizard", "crown", "tiara"].includes((CHARS[ci] || {}).hat) || look.crown; drawRacer(ctx, W * .28, H * 1.03, H / (tall ? 50 : 44), ci, "front", 1, 0, !!look.crown); }
    kartAt(W * .72, H * .52, Math.min(W * .45, H) / 100);
  }
  // =====================================================================
  //  [변경] 🛰️ 하늘에서 내려다보는 화면 (GTA 차이나타운처럼) — 가볍게!
  //   땅 · 집 · 나무는 맵마다 한 번만 그려 두고(TM), 매 프레임은 그 그림의 필요한 부분만 잘라 붙여요.
  // =====================================================================
  const TM_S = .7, tmCache = {};
  function topMap(T) {
    if (tmCache[T.idx]) return tmCache[T.idx];
    tmCache._o = (tmCache._o || []).filter(k => k !== T.idx && tmCache[k]); while (tmCache._o.length >= 2) { const k = tmCache._o.shift(), o = tmCache[k]; if (o) (o.tiles || []).forEach(t => { t.cv.width = t.cv.height = 0; }); delete tmCache[k]; } tmCache._o.push(T.idx);   // [수정 12-14] 렉 원인: 지나간 맵 그림(맵마다 약 30MB)을 계속 쌓아 두던 것 → 최근 맵 2개만 남겨요
    const c = document.createElement("canvas"); c.width = Math.round(T.W * TM_S); c.height = Math.round(T.H * TM_S);
    const g = c.getContext("2d"); g.scale(TM_S, TM_S); paintGround(g, T, { houses: false });
    // 나무 · 집 그림자
    g.fillStyle = "rgba(0,0,0,.2)";
    for (const t of T.trees) { g.beginPath(); g.ellipse(t.x + t.s * .35, t.y + t.s * .45, t.s * .95, t.s * .8, 0, 0, 7); g.fill(); }
    for (const h of T.houses) { g.save(); g.translate(h.x + 14, h.y + 18); if (T.def.scene.kind === "mushroom") { g.beginPath(); g.arc(0, 0, Math.max(h.w, h.h) * .55, 0, 7); g.fill(); } else { g.rotate(h.rot); g.fillRect(-h.w / 2, -h.h / 2, h.w, h.h); } g.restore(); }
    // 집 (지붕을 위에서 본 모습: 박공 두 면 + 용마루 + 굴뚝)
    for (const h of T.houses) {
      if (T.def.scene.kind === "mushroom") {   // [추가 12-16] 🍄 위에서 본 버섯 집: 둥근 주황 갓 + 하얀 점
        const R0 = Math.max(h.w, h.h) * .55; g.save(); g.translate(h.x, h.y);
        const cg = g.createRadialGradient(-R0 * .35, -R0 * .35, R0 * .1, 0, 0, R0); cg.addColorStop(0, shade(h.roof, 1.25)); cg.addColorStop(.7, h.roof); cg.addColorStop(1, shade(h.roof, .75));
        g.fillStyle = cg; g.beginPath(); g.arc(0, 0, R0, 0, 7); g.fill(); g.strokeStyle = shade(h.roof, .55); g.lineWidth = 3; g.stroke();
        g.fillStyle = "#fffaf0"; for (let q = 0; q < 6; q++) { const a = q * 1.1 + h.rot, rr2 = R0 * (.35 + (q % 3) * .17); g.beginPath(); g.ellipse(Math.cos(a) * rr2, Math.sin(a) * rr2, R0 * (.16 - (q % 3) * .03), R0 * (.13 - (q % 3) * .025), a, 0, 7); g.fill(); }
        g.fillStyle = "#8b5a2b"; g.beginPath(); g.arc(R0 * .55, -R0 * .45, R0 * .12, 0, 7); g.fill();   // 굴뚝
        g.restore(); continue;
      }
      g.save(); g.translate(h.x, h.y); g.rotate(h.rot);
      const w = h.w / 2 + 6, d = h.h / 2 + 6, long = h.w >= h.h;
      g.fillStyle = shade(h.roof, 1.12); g.fillRect(-w, -d, w * 2, d * 2);
      g.fillStyle = shade(h.roof, .82); if (long) g.fillRect(-w, 0, w * 2, d); else g.fillRect(0, -d, w, d * 2);
      g.strokeStyle = shade(h.roof, .62); g.lineWidth = 3; g.beginPath(); if (long) { g.moveTo(-w, 0); g.lineTo(w, 0); } else { g.moveTo(0, -d); g.lineTo(0, d); } g.stroke();
      g.strokeStyle = "rgba(0,0,0,.25)"; g.lineWidth = 2; g.strokeRect(-w, -d, w * 2, d * 2);
      if (T.def.scene.kind === "ilios") { const dr = Math.min(w, d) * .62, dg = g.createRadialGradient(-dr * .3, -dr * .3, 2, 0, 0, dr); dg.addColorStop(0, "#7cc0ff"); dg.addColorStop(1, "#1e5fbf"); g.fillStyle = dg; g.beginPath(); g.arc(0, 0, dr, 0, 7); g.fill(); g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 3; g.stroke(); g.fillStyle = "#2563eb"; g.fillRect(w * .5, d * .4, 10, 6); }   // [추가 12-14] 파란 돔 지붕
      else { g.fillStyle = "#8a7a70"; g.fillRect(w * .45, -d * .7, 12, 12); g.fillStyle = "#5f5550"; g.fillRect(w * .45 + 2, -d * .7 + 2, 8, 8); }
      g.restore();
    }
    // 나무 · 야자수 · 파라솔 · 눈사람
    for (const t of T.trees) {
      const x = t.x, y = t.y, sz = t.s;
      if (t.kind === "mushc" || t.kind === "mushw") {   // [추가 12-16] 🍄 위에서 본 작은 버섯
        const col = t.kind === "mushc" ? ["#ffb066", "#f97316", "#c2410c"] : ["#ffffff", "#f1e6d6", "#c9b8a0"], rr2 = sz * .62, cg = g.createRadialGradient(x - rr2 * .3, y - rr2 * .3, 1, x, y, rr2);
        cg.addColorStop(0, col[0]); cg.addColorStop(.7, col[1]); cg.addColorStop(1, col[2]); g.fillStyle = cg; g.beginPath(); g.arc(x, y, rr2, 0, 7); g.fill();
        g.fillStyle = t.kind === "mushc" ? "#fffaf0" : "#f97316"; for (let q = 0; q < 3; q++) { const a = q * 2.1 + t.c * 6; g.beginPath(); g.arc(x + Math.cos(a) * rr2 * .5, y + Math.sin(a) * rr2 * .5, rr2 * .17, 0, 7); g.fill(); }
        continue; }
      if (t.kind === "stone") { g.fillStyle = "#e7e1d6"; g.beginPath(); g.ellipse(x, y, sz * .5, sz * .36, t.c * 3, 0, 7); g.fill(); g.strokeStyle = "#c8bfb0"; g.lineWidth = 2; g.stroke(); continue; }
      if (t.kind === "bush") { g.fillStyle = "#7ccf6a"; for (let q = 0; q < 4; q++) { const a = q * 1.6 + t.c * 5; g.beginPath(); g.arc(x + Math.cos(a) * sz * .22, y + Math.sin(a) * sz * .22, sz * .32, 0, 7); g.fill(); } g.fillStyle = "#a3e08f"; g.beginPath(); g.arc(x - sz * .1, y - sz * .12, sz * .18, 0, 7); g.fill(); continue; }
      if (t.kind === "palm") { g.fillStyle = "#2f8f46"; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + t.c * 3; g.beginPath(); g.ellipse(x + Math.cos(a) * sz * .55, y + Math.sin(a) * sz * .55, sz * .62, sz * .2, a, 0, 7); g.fill(); } g.fillStyle = "#7a5230"; g.beginPath(); g.arc(x, y, sz * .18, 0, 7); g.fill(); }
      else if (t.kind === "umb") { const cols = ["#ff5a5f", "#fff", "#38bdf8", "#fff"]; for (let i = 0; i < 8; i++) { g.fillStyle = cols[i % 4]; g.beginPath(); g.moveTo(x, y); g.arc(x, y, sz * .9, i / 8 * Math.PI * 2, (i + 1) / 8 * Math.PI * 2); g.fill(); } }
      else if (t.kind === "jbush") { for (const [k2, col] of [[1, "#1d4a44"], [.75, "#245a52"], [.45, "#2f7064"]]) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 9; i++) { const a2 = i / 9 * Math.PI * 2 + t.c, rr = sz * k2 * (i % 2 ? .78 : 1.05); g.lineTo(x + Math.cos(a2) * rr * 1.25, y + Math.sin(a2) * rr); } g.closePath(); g.fill(); } }
      else if (t.kind === "crystal") { const col = t.c > .5 ? "#a78bfa" : "#5eead4"; g.fillStyle = shade(col, .7); g.beginPath(); g.arc(x, y, sz * .55, 0, 7); g.fill(); g.fillStyle = col; for (let i = 0; i < 3; i++) { const a2 = i * 2.1 + t.c * 5; g.beginPath(); g.moveTo(x + Math.cos(a2) * sz * .1, y + Math.sin(a2) * sz * .1); g.lineTo(x + Math.cos(a2 - .3) * sz * .7, y + Math.sin(a2 - .3) * sz * .7); g.lineTo(x + Math.cos(a2 + .3) * sz * .7, y + Math.sin(a2 + .3) * sz * .7); g.closePath(); g.fill(); } }
      else if (t.kind === "cactus") { g.fillStyle = "#3f8f4a"; g.beginPath(); g.arc(x, y, sz * .42, 0, 7); g.fill(); for (const a of [0, 2.1, 4.2]) { const ax = x + Math.cos(a + t.c) * sz * .55, ay = y + Math.sin(a + t.c) * sz * .55; g.beginPath(); g.arc(ax, ay, sz * .24, 0, 7); g.fill(); } g.fillStyle = "#6cc077"; g.beginPath(); g.arc(x - sz * .1, y - sz * .1, sz * .18, 0, 7); g.fill(); if (t.c > .6) { g.fillStyle = "#f472b6"; g.beginPath(); g.arc(x, y, sz * .12, 0, 7); g.fill(); } }
      else if (t.kind === "rock") { g.fillStyle = "#a0674a"; g.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, rr = sz * (.7 + ((i * 37 + t.c * 100) % 10) / 30); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); g.fillStyle = "#c48a62"; g.beginPath(); g.arc(x - sz * .2, y - sz * .2, sz * .35, 0, 7); g.fill(); }
      else if (t.kind === "lolly") { const cols = ["#f472b6", "#60a5fa", "#facc15", "#a78bfa"], c1 = cols[Math.floor(t.c * 4)]; g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, sz * .8, 0, 7); g.fill(); g.strokeStyle = c1; g.lineWidth = sz * .2; g.beginPath(); for (let a = 0; a < 12; a += .3) { const rr = sz * .07 * a; g.lineTo(x + Math.cos(a + t.c * 6) * rr, y + Math.sin(a + t.c * 6) * rr); } g.stroke(); }
      else if (t.kind === "gum") { const cols = ["#ef4444", "#22c55e", "#f59e0b", "#8b5cf6", "#ec4899"], c1 = cols[Math.floor(t.c * 5)]; g.fillStyle = shade(c1, .8); g.beginPath(); g.arc(x, y, sz * .7, 0, 7); g.fill(); g.fillStyle = c1; g.beginPath(); g.arc(x - sz * .1, y - sz * .1, sz * .58, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,.7)"; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + Math.cos(i * 1.3) * sz * .35, y + Math.sin(i * 1.3) * sz * .35, sz * .07, 0, 7); g.fill(); } }
      else if (t.kind === "cypress") { g.fillStyle = "#1f5e3a"; g.beginPath(); g.ellipse(x, y, sz * .42, sz * .7, t.c * 3, 0, 7); g.fill(); g.fillStyle = "#2f7d4f"; g.beginPath(); g.ellipse(x - sz * .08, y - sz * .1, sz * .26, sz * .48, t.c * 3, 0, 7); g.fill(); }   // [추가 12-14] 사이프러스
      else if (t.kind === "flake") { const fg = g.createRadialGradient(x, y, 0, x, y, sz * .7); fg.addColorStop(0, "rgba(255,255,255,1)"); fg.addColorStop(.55, "rgba(255,255,255,.85)"); fg.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = fg; g.beginPath(); g.arc(x, y, sz * .7, 0, 7); g.fill(); }   // [추가 12-14] 번진 큰 눈송이
      else if (t.kind === "snowball") { g.fillStyle = "rgba(20,60,140,.25)"; g.beginPath(); g.ellipse(x + sz * .12, y + sz * .14, sz * .72, sz * .6, 0, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, rr = sz * (.58 + ((i * 31 + t.c * 100) % 10) / 70); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); g.fillStyle = "#dde9fa"; g.beginPath(); g.arc(x + sz * .14, y + sz * .14, sz * .3, 0, 7); g.fill(); }   // 울퉁불퉁 눈뭉치
      else if (t.kind === "snowman") { g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, sz * .6, 0, 7); g.fill(); g.fillStyle = "#e5edf7"; g.beginPath(); g.arc(x - sz * .1, y - sz * .1, sz * .38, 0, 7); g.fill(); g.fillStyle = "#f97316"; g.beginPath(); g.arc(x, y - sz * .05, sz * .08, 0, 7); g.fill(); }
      else if (t.kind === "maple") { const cols = [["#dc2626", "#ef4444", "#f87171"], ["#ea580c", "#f97316", "#fdba74"], ["#ca8a04", "#eab308", "#fde047"], ["#b91c1c", "#e11d48", "#fb7185"]], C = cols[Math.floor(t.c * 4)];   // 🍁 단풍나무 (빨강 · 주황 · 노랑)
        for (const [k2, col, ox] of [[1, C[0], 0], [.78, C[1], -.12], [.45, C[2], -.22]]) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 10; i++) { const a2 = i / 10 * Math.PI * 2 + t.c * 4, rr = sz * k2 * (i % 2 ? .82 : 1.04); g.lineTo(x + ox * sz + Math.cos(a2) * rr, y + ox * sz + Math.sin(a2) * rr); } g.closePath(); g.fill(); } }
      else if (t.kind === "planet") { const cols = ["#f472b6", "#60a5fa", "#fbbf24", "#34d399", "#a78bfa"], c1 = cols[Math.floor(t.c * 5)];   // 🪐 고리 행성
        const pg = g.createRadialGradient(x - sz * .3, y - sz * .3, sz * .1, x, y, sz * .8); pg.addColorStop(0, shade(c1, 1.4)); pg.addColorStop(1, shade(c1, .6)); g.fillStyle = pg; g.beginPath(); g.arc(x, y, sz * .72, 0, 7); g.fill();
        g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = sz * .12; g.beginPath(); g.ellipse(x, y, sz * 1.2, sz * .38, -.4 + t.c, 0, 7); g.stroke(); }
      else if (t.kind === "meteor") { g.fillStyle = "#6b7280"; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, rr = sz * (.62 + ((i * 29 + t.c * 100) % 10) / 28); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill();   // ☄️ 운석
        g.fillStyle = "#4b5563"; for (const [cx2, cy2, cr] of [[-.2, -.15, .2], [.25, .2, .14], [.1, -.35, .1]]) { g.beginPath(); g.arc(x + cx2 * sz, y + cy2 * sz, cr * sz, 0, 7); g.fill(); } }
      else if (t.kind === "beacon") { g.fillStyle = "#334155"; g.beginPath(); g.arc(x, y, sz * .42, 0, 7); g.fill(); const bc = t.c > .5 ? "#22d3ee" : "#f472b6";   // 📡 빛나는 신호등
        const bg = g.createRadialGradient(x, y, 0, x, y, sz * 1.1); bg.addColorStop(0, bc); bg.addColorStop(.4, bc === "#22d3ee" ? "rgba(34,211,238,.45)" : "rgba(244,114,182,.45)"); bg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = bg; g.beginPath(); g.arc(x, y, sz * 1.1, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, sz * .14, 0, 7); g.fill(); }
      else if (t.kind === "pine") { for (const [k, col] of [[1, "#1f5a3a"], [.7, "#2a7048"], [.4, "#3c8a5a"]]) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, rr = sz * k * (i % 2 ? .6 : 1); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); } g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.arc(x - sz * .2, y - sz * .2, sz * .25, 0, 7); g.fill(); }
      else { const base = t.kind === "bush" ? "#4c9a3f" : "#3c9a4f", k = t.kind === "bush" ? .7 : 1; g.fillStyle = shade(base, .8); g.beginPath(); g.arc(x, y, sz * k, 0, 7); g.fill(); g.fillStyle = base; g.beginPath(); g.arc(x - sz * .15 * k, y - sz * .15 * k, sz * .78 * k, 0, 7); g.fill(); g.fillStyle = shade(base, 1.25); g.beginPath(); g.arc(x - sz * .32 * k, y - sz * .32 * k, sz * .35 * k, 0, 7); g.fill(); }
    }
    // [추가] 길 안내 표지판 (구역 이름)
    for (const [x, y, txt] of (T.def.signs || [])) {
      g.font = "900 64px system-ui, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      const w = g.measureText(txt).width + 44; g.fillStyle = "rgba(12,20,32,.72)"; g.beginPath(); g.roundRect ? g.roundRect(x - w / 2, y - 46, w, 92, 46) : g.rect(x - w / 2, y - 46, w, 92); g.fill();
      g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 3; g.stroke(); g.fillStyle = "#fff"; g.fillText(txt, x, y + 2);
    }
    // [고침 12-18] 렉 줄이기: 맵 그림을 1024칸 조각으로 잘라 둬요. 큰 맵(쟌동원 하드 · 엽엽 하드)은 그림 한 장이 4000칸이 넘어서
    //  그래픽 카드에 한 번에 못 올라가고 매 프레임 느린 길로 그려졌어요. 이제 화면에 보이는 조각(보통 4~6개)만 그려요.
    const TS = 1024, tiles = [];
    for (let ty = 0; ty < c.height; ty += TS) for (let tx = 0; tx < c.width; tx += TS) {
      const x0 = Math.max(0, tx - 1), y0 = Math.max(0, ty - 1), w = Math.min(c.width, tx + TS + 1) - x0, h = Math.min(c.height, ty + TS + 1) - y0;   // 이웃 조각과 1칸씩 겹쳐서 이음새가 안 보여요
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h; cv.getContext("2d").drawImage(c, x0, y0, w, h, 0, 0, w, h); tiles.push({ x0, y0, w, h, cv });
    }
    const out = { width: c.width, height: c.height, tiles };
    c.width = c.height = 0;   // 큰 그림은 버려요 (메모리 절약)
    return (tmCache[T.idx] = out);
  }
  function blitTM(ctx, tm, sx, sy, ex, ey) {   // 맵 그림 중 (sx, sy)~(ex, ey) 칸에 걸친 조각만 월드 좌표로 그려요
    for (const t of tm.tiles) { if (t.x0 >= ex || t.y0 >= ey || t.x0 + t.w <= sx || t.y0 + t.h <= sy) continue; ctx.drawImage(t.cv, 0, 0, t.w, t.h, t.x0 / TM_S, t.y0 / TM_S, t.w / TM_S, t.h / TM_S); }
  }
  // [추가] 숲 친구들 (화면 기준으로 똑바로 서 있게) — 모두 이 앱만의 귀여운 그림이에요
  //  x, y = 발 밑 가운데(화면), u = 1단위 픽셀
  // [추가 12-14] ⛄ 「눈 오는 날」: 화면 가득 펑펑 내리는 눈 (그림처럼 동글게 번진 눈송이 · 가끔 큰 눈송이)
  const FLAKES = Array.from({ length: 70 }, (_, i) => { const r = rng(900 + i); return { x: r(), y: r(), s: .004 + r() * .009 + (i % 9 === 0 ? .012 : 0), v: .04 + r() * .06, w: r() * 6 }; });
  let FLAKE = null;   // [고침 12-18] 렉 줄이기: 눈송이 그림을 한 번만 만들어 두고 찍어요 (예전엔 매 프레임 70번 새로 칠했어요)
  function snowFall(ctx, W, H, t) {
    if (!FLAKE) { FLAKE = document.createElement("canvas"); FLAKE.width = FLAKE.height = 64; const g0 = FLAKE.getContext("2d"), g = g0.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(.6, "rgba(255,255,255,.7)"); g.addColorStop(1, "rgba(255,255,255,0)"); g0.fillStyle = g; g0.fillRect(0, 0, 64, 64); }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const f of FLAKES) {
      const y = ((f.y + t / 1000 * f.v) % 1.05) * H - H * .02, x = ((f.x + Math.sin(t / 1600 + f.w) * .015) % 1) * W, r = f.s * W;
      ctx.drawImage(FLAKE, x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
  }
  const KIDIMG = {}, KIDOK = {};
  if (typeof Image !== "undefined") for (const [k, src] of [["kidg", "img/yy-kidg.png?v=1"], ["kidr", "img/yy-kidr.png?v=1"], ["snowhee", "img/snowhee.png?v=1"], ["ystar", "img/ystar.png?v=1"], ["linlin", "img/linlin.png?v=1"], ...["full", "ele", "house", "turtle", "cat", "rabbit", "lion"].map(n => ["jy-" + n, `img/jy-${n}.png?v=1`])]) { KIDIMG[k] = new Image(); KIDIMG[k].onload = () => { KIDOK[k] = true; if (k === "snowhee" || k === "jy-full") { for (const id of k === "jy-full" ? ["jandong", "jandong_h"] : ["snowhee"]) { const i = TRACK_DEFS.findIndex(d => d.id === id); if (tmCache[i]) (tmCache[i].tiles || []).forEach(t => { t.cv.width = t.cv.height = 0; }); delete tmCache[i]; } } }; KIDIMG[k].src = src; }   // 눈사람 그림이 늦게 오면 바닥을 다시 그려요
  // [추가 12-16] 😊 버섯 얼굴: 반짝이는 동그란 눈 · 분홍 볼 · 작은 미소 (가끔 눈을 깜빡여요)
  function cuteFace(ctx, x, y, s, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const blink = ((t / 3100) % 1) < .05;
    for (const ex of [-6.5, 6.5]) {
      if (blink) { ctx.strokeStyle = "#3b1d0a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ex - 3, 0); ctx.quadraticCurveTo(ex, 2, ex + 3, 0); ctx.stroke(); continue; }
      ctx.fillStyle = "#3b1d0a"; ctx.beginPath(); ctx.ellipse(ex, 0, 3.2, 4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(ex - 1, -1.5, 1.3, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(ex + 1.1, 1.3, .6, 0, 7); ctx.fill();
    }
    ctx.fillStyle = "rgba(255,120,140,.55)"; ctx.beginPath(); ctx.ellipse(-11, 4.5, 3.2, 2, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(11, 4.5, 3.2, 2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#c2410c"; ctx.beginPath(); ctx.arc(0, 3, 1.1, 0, 7); ctx.fill();   // 코
    ctx.strokeStyle = "#3b1d0a"; ctx.lineWidth = 1.6; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-3, 5.5); ctx.quadraticCurveTo(-1.5, 7.8, 0, 6); ctx.quadraticCurveTo(1.5, 7.8, 3, 5.5); ctx.stroke();   // 입
    ctx.restore();
  }
  function drawCreature(ctx, kind, x, y, u, t, flip = 1) {
    const bob = Math.sin(t / 420 + x) * 1.2 * u, E = (cx, cy, rx, ry, col, rot = 0) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, rot, 0, 7); ctx.fill(); };
    const eye = (cx, cy, r) => { E(cx, cy, r, r * 1.15, "#fff"); E(cx + r * .2, cy + r * .15, r * .6, r * .7, "#111827"); E(cx - r * .15, cy - r * .3, r * .25, r * .25, "#fff"); };
    ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
    E(x, y, 26 * u, 7 * u, "rgba(0,0,0,.28)");
    if (kind === "mush" || kind === "mushs") {   // (얼굴: cuteFace)   // [추가 12-16] 🍄 길가에 선 주황 버섯 집(mush) · 작은 버섯 무리(mushs) — 화면에 똑바로
      ctx.translate(x, y); ctx.scale(flip * u, u); const INK = "#5b2a0c", ol = (w = 2.4) => { ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.stroke(); };
      const one = (ox, sc, door) => { ctx.save(); ctx.translate(ox, 0); ctx.scale(sc, sc);
        ctx.fillStyle = "#fff4e0"; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.quadraticCurveTo(-17, -22, -11, -36); ctx.lineTo(11, -36); ctx.quadraticCurveTo(17, -22, 14, 0); ctx.closePath(); ctx.fill(); ol();
        if (door) { ctx.fillStyle = "#a0522d"; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-5, -8); ctx.arc(0, -8, 5, Math.PI, 0); ctx.lineTo(5, 0); ctx.closePath(); ctx.fill(); ol(1.4); }
        const g2 = ctx.createLinearGradient(0, -66, 0, -32); g2.addColorStop(0, "#ffa04a"); g2.addColorStop(1, "#e2620e");
        ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(-34, -32); ctx.quadraticCurveTo(-36, -70, 0, -72); ctx.quadraticCurveTo(36, -70, 34, -32); ctx.quadraticCurveTo(0, -24, -34, -32); ctx.closePath(); ctx.fill(); ol(2.8);
        ctx.fillStyle = "#fffaf0"; for (const [sx, sy, rx, ry] of [[-17, -52, 6.5, 5], [6, -60, 7.5, 5.5], [21, -44, 5.5, 4.2], [-4, -42, 4.5, 3.4]]) { ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, 7); ctx.fill(); }
        ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-24, -50); ctx.quadraticCurveTo(-20, -62, -8, -66); ctx.stroke();
        cuteFace(ctx, 0, door ? -24 : -18, door ? .8 : 1, t + ox * 50); ctx.restore(); };
      const sw = 1 + Math.sin(t / 600 + x * .01) * .025;
      if (kind === "mush") { ctx.scale(1, sw); one(0, 1.05, true); } else { one(-18, .48, false); one(8, .62, false); one(26, .4, false); }
      ctx.restore(); return;
    }
    if (kind === "snowhee" && KIDOK.snowhee) {   // [추가 12-14] ☃️ 학생이 그린 눈사람 (살랑살랑)
      const im = KIDIMG.snowhee, sw = Math.sin(t / 500 + x * .01) * .06, h = 62 * u, w = h * im.width / im.height;
      ctx.save(); ctx.translate(x, y); ctx.rotate(sw); if (flip < 0) ctx.scale(-1, 1); ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore();
      ctx.restore(); return;
    }
    if (kind === "lighthouse") {   // [추가 12-14] 🗼 등대 (빙글 도는 불빛)
      const H = 90 * u; ctx.fillStyle = "#f8fafc"; ctx.beginPath(); ctx.moveTo(x - 13 * u, y); ctx.lineTo(x - 8 * u, y - H); ctx.lineTo(x + 8 * u, y - H); ctx.lineTo(x + 13 * u, y); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#334155"; ctx.lineWidth = 1.2 * u; ctx.stroke();
      ctx.fillStyle = "#2563eb"; for (const f of [.25, .55]) { const y0 = y - H * f; ctx.fillRect(x - 12 * u + f * 4 * u, y0 - 6 * u, 24 * u - f * 8 * u, 7 * u); }
      ctx.fillStyle = "#1e3a8a"; ctx.fillRect(x - 11 * u, y - H - 5 * u, 22 * u, 5 * u); ctx.fillStyle = "#fde68a"; ctx.fillRect(x - 7 * u, y - H - 16 * u, 14 * u, 11 * u); ctx.fillStyle = "#dc2626"; ctx.beginPath(); ctx.moveTo(x - 10 * u, y - H - 16 * u); ctx.lineTo(x, y - H - 27 * u); ctx.lineTo(x + 10 * u, y - H - 16 * u); ctx.closePath(); ctx.fill();
      const a = t / 700; ctx.save(); ctx.globalCompositeOperation = "lighter"; const bx = x, by = y - H - 10 * u; const bg = ctx.createRadialGradient(bx, by, 2, bx, by, 80 * u); bg.addColorStop(0, "rgba(255,240,170,.55)"); bg.addColorStop(1, "rgba(255,240,170,0)"); ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(bx, by); ctx.arc(bx, by, 80 * u, a - .25, a + .25); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.restore(); return;
    }
    if (kind === "boat") {   // [추가 12-14] ⛵ 하얀 돛단배 (출렁출렁)
      const bob = Math.sin(t / 600 + x) * 3 * u, by = y + bob; ctx.fillStyle = "#f8fafc"; ctx.beginPath(); ctx.moveTo(x - 26 * u, by - 8 * u); ctx.lineTo(x + 26 * u, by - 8 * u); ctx.lineTo(x + 18 * u, by + 4 * u); ctx.lineTo(x - 18 * u, by + 4 * u); ctx.closePath(); ctx.fill(); ctx.fillStyle = "#dc2626"; ctx.fillRect(x - 22 * u, by - 8 * u, 44 * u, 3 * u);
      ctx.fillStyle = "#e2e8f0"; ctx.beginPath(); ctx.moveTo(x, by - 10 * u); ctx.lineTo(x, by - 60 * u); ctx.lineTo(x + 24 * u, by - 12 * u); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#475569"; ctx.lineWidth = 1.5 * u; ctx.beginPath(); ctx.moveTo(x, by - 8 * u); ctx.lineTo(x, by - 62 * u); ctx.stroke();
      ctx.restore(); return;
    }
    if (kind.startsWith("jy-")) {   // [추가 12-16] 🌈 쟌동원 학생 그림 그대로 (말풍선 글자가 뒤집히지 않게 좌우 반전 없음 · 통통 튀어요)
      const im = KIDIMG[kind]; if (KIDOK[kind]) { const hop = Math.abs(Math.sin(t / 340 + x * .011)) * 4 * u, h = ({ "jy-ele": 50, "jy-house": 66, "jy-turtle": 50, "jy-cat": 56, "jy-rabbit": 64, "jy-lion": 78 })[kind] * u, w = h * im.width / im.height;
        ctx.save(); ctx.translate(x, y - hop); ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore(); }
      ctx.restore(); return;
    }
    if ((kind === "kidg" || kind === "kidr") && KIDOK[kind]) {   // [변경 12-14] 학생 그림 그대로 (엽엽 빌리지)
      const im = KIDIMG[kind], hop = Math.abs(Math.sin(t / 300 + x * .013)) * 5 * u, h = (kind === "kidr" ? 56 : 44) * u, w = h * im.width / im.height;
      ctx.save(); ctx.translate(x, y - hop); if (flip < 0) ctx.scale(-1, 1); ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore();
      ctx.restore(); return;
    }
    if (kind === "kidg" || kind === "kidr") {   // [추가 12-14] ⛄ 눈싸움하는 친구 (학생 그림처럼: 동그란 얼굴 · ^^ 눈 · 막대 팔다리)
      const shirt = kind === "kidg" ? "#7be36b" : "#ef2b2b", ph = t / 260 + x * .01, sw = Math.sin(ph), hop = Math.abs(Math.sin(ph)) * 4 * u;
      ctx.strokeStyle = "#111"; ctx.lineWidth = Math.max(1, 1.4 * u);
      const by = y - hop;
      // 다리 (파란 바지 · 검은 신발)
      ctx.strokeStyle = "#2b4fb8"; ctx.lineWidth = 3.2 * u;
      for (const s2 of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x, by - 16 * u); ctx.lineTo(x + s2 * (7 + sw * s2 * 3) * u, by - 2 * u); ctx.stroke(); E(x + s2 * (8 + sw * s2 * 3) * u, by - 1 * u, 3.2 * u, 1.8 * u, "#111"); }
      // 몸 (셔츠)
      ctx.fillStyle = shirt; ctx.beginPath(); ctx.moveTo(x - 6 * u, by - 30 * u); ctx.lineTo(x + 6 * u, by - 30 * u); ctx.lineTo(x + 5 * u, by - 15 * u); ctx.lineTo(x - 5 * u, by - 15 * u); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#111"; ctx.lineWidth = Math.max(1, .9 * u); ctx.stroke();
      // 팔 (한 팔은 눈뭉치를 들고 흔들어요)
      ctx.strokeStyle = shirt; ctx.lineWidth = 3 * u;
      ctx.beginPath(); ctx.moveTo(x - 5 * u, by - 27 * u); ctx.lineTo(x - 15 * u, by - (24 + sw * 4) * u); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 5 * u, by - 27 * u); ctx.lineTo(x + 14 * u, by - (34 - sw * 5) * u); ctx.stroke();
      E(x - 16 * u, by - (24 + sw * 4) * u, 2.2 * u, 2.2 * u, "#f8f0c8"); E(x + 15 * u, by - (35 - sw * 5) * u, 3.4 * u, 3.4 * u, "#ffffff");
      // 얼굴 · 머리카락 · ^^ 눈 · 웃는 입
      E(x, by - 39 * u, 9 * u, 9.5 * u, "#f8f0c4"); ctx.strokeStyle = "#111"; ctx.lineWidth = Math.max(1, u); ctx.beginPath(); ctx.ellipse(x, by - 39 * u, 9 * u, 9.5 * u, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = "#151515"; ctx.beginPath(); ctx.ellipse(x + 1 * u, by - 47 * u, 8.5 * u, 3.6 * u, -.15, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 6 * u, by - 47 * u); ctx.lineTo(x - 11 * u, by - 46 * u); ctx.lineTo(x - 5 * u, by - 44.5 * u); ctx.fill();
      ctx.lineWidth = Math.max(1, .9 * u); for (const s2 of [-1, 1]) { ctx.beginPath(); ctx.arc(x + s2 * 3.4 * u, by - 39 * u, 2 * u, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(x, by - 36.5 * u, 2.4 * u, Math.PI * .2, Math.PI * .8); ctx.stroke();
      ctx.restore(); return;
    }
    if (kind === "wolf") {   // 🐺 앉아서 우는 늑대
      ctx.fillStyle = "#64748b"; ctx.beginPath(); ctx.moveTo(x + 14 * u, y - 6 * u); ctx.quadraticCurveTo(x + 30 * u, y - 10 * u, x + 26 * u, y - 26 * u); ctx.quadraticCurveTo(x + 22 * u, y - 14 * u, x + 10 * u, y - 12 * u); ctx.fill();   // 꼬리
      E(x, y - 14 * u, 15 * u, 15 * u, "#64748b"); E(x - 2 * u, y - 10 * u, 8 * u, 10 * u, "#cbd5e1");   // 몸 · 배
      E(x - 8 * u, y - 2 * u, 5 * u, 3 * u, "#475569"); E(x + 7 * u, y - 2 * u, 5 * u, 3 * u, "#475569");   // 발
      const hy = y - 36 * u + bob;
      ctx.fillStyle = "#64748b"; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + sx * 4 * u, hy - 8 * u); ctx.lineTo(x + sx * 11 * u, hy - 20 * u); ctx.lineTo(x + sx * 12 * u, hy - 5 * u); ctx.fill(); }
      ctx.fillStyle = "#fda4af"; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + sx * 6 * u, hy - 8 * u); ctx.lineTo(x + sx * 10.5 * u, hy - 16 * u); ctx.lineTo(x + sx * 10.5 * u, hy - 7 * u); ctx.fill(); }
      E(x, hy, 12 * u, 11 * u, "#64748b"); E(x, hy + 5 * u, 7 * u, 5 * u, "#e2e8f0"); E(x, hy + 2.5 * u, 2.4 * u, 1.8 * u, "#111827");
      ctx.strokeStyle = "#334155"; ctx.lineWidth = 1.4 * u; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(x + sx * 5 * u, hy - 3 * u, 2.2 * u, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke(); }
      ctx.fillStyle = "#fff"; ctx.font = `900 ${7 * u}px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("아우~", x - 14 * u, hy - 20 * u);
    } else if (kind === "toad") {   // 🐸 통통한 두꺼비
      const hy = y - 18 * u + bob * .5;
      E(x, hy, 25 * u, 18 * u, "#4d7c0f"); E(x, hy + 5 * u, 17 * u, 11 * u, "#d9f99d");
      ctx.fillStyle = "#3f6212"; for (const [dx, dy, r] of [[-15, -6, 2.4], [14, -9, 2], [-6, -14, 1.8], [18, 2, 1.8], [-20, 4, 1.6]]) { ctx.beginPath(); ctx.arc(x + dx * u, hy + dy * u, r * u, 0, 7); ctx.fill(); }
      E(x - 17 * u, y - 2 * u, 8 * u, 4 * u, "#4d7c0f"); E(x + 17 * u, y - 2 * u, 8 * u, 4 * u, "#4d7c0f");
      E(x - 9 * u, hy - 16 * u, 7 * u, 7 * u, "#4d7c0f"); E(x + 9 * u, hy - 16 * u, 7 * u, 7 * u, "#4d7c0f"); eye(x - 9 * u, hy - 17 * u, 4.4 * u); eye(x + 9 * u, hy - 17 * u, 4.4 * u);
      ctx.strokeStyle = "#1a2e05"; ctx.lineWidth = 1.6 * u; ctx.beginPath(); ctx.moveTo(x - 13 * u, hy - 4 * u); ctx.quadraticCurveTo(x, hy + 4 * u, x + 13 * u, hy - 4 * u); ctx.stroke();
      E(x - 14 * u, hy - 3 * u, 3 * u, 1.8 * u, "rgba(251,113,133,.6)"); E(x + 14 * u, hy - 3 * u, 3 * u, 1.8 * u, "rgba(251,113,133,.6)");
      ctx.fillStyle = "#fff"; ctx.font = `900 ${7 * u}px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("개굴!", x + 22 * u, hy - 26 * u);
    } else if (kind === "dragon") {   // 🐉 아기 용 (날개 · 작은 불꽃)
      const hy = y - 40 * u + bob;
      ctx.fillStyle = "#f97316"; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + sx * 8 * u, y - 26 * u); ctx.quadraticCurveTo(x + sx * 30 * u, y - 46 * u + bob, x + sx * 28 * u, y - 20 * u); ctx.quadraticCurveTo(x + sx * 20 * u, y - 24 * u, x + sx * 10 * u, y - 16 * u); ctx.fill(); }
      ctx.fillStyle = "#0d9488"; ctx.beginPath(); ctx.moveTo(x + 10 * u, y - 4 * u); ctx.quadraticCurveTo(x + 28 * u, y - 2 * u, x + 30 * u, y - 12 * u); ctx.lineTo(x + 34 * u, y - 10 * u); ctx.lineTo(x + 30 * u, y - 17 * u); ctx.quadraticCurveTo(x + 22 * u, y - 8 * u, x + 8 * u, y - 10 * u); ctx.fill();   // 꼬리
      E(x, y - 15 * u, 14 * u, 15 * u, "#14b8a6"); E(x, y - 12 * u, 8 * u, 11 * u, "#fde68a");
      ctx.strokeStyle = "#d97706"; ctx.lineWidth = 1 * u; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - 6 * u, y - (18 - i * 4.5) * u); ctx.lineTo(x + 6 * u, y - (18 - i * 4.5) * u); ctx.stroke(); }
      E(x - 8 * u, y - 2 * u, 5 * u, 3 * u, "#0f766e"); E(x + 8 * u, y - 2 * u, 5 * u, 3 * u, "#0f766e");
      ctx.fillStyle = "#fde68a"; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + sx * 5 * u, hy - 9 * u); ctx.lineTo(x + sx * 8 * u, hy - 18 * u); ctx.lineTo(x + sx * 10 * u, hy - 7 * u); ctx.fill(); }   // 뿔
      E(x, hy, 13 * u, 11 * u, "#14b8a6"); E(x + 3 * u, hy + 5 * u, 9 * u, 5.5 * u, "#5eead4"); eye(x - 4 * u, hy - 2 * u, 3.6 * u); eye(x + 6 * u, hy - 2 * u, 3.6 * u);
      E(x + 7 * u, hy + 5 * u, 1 * u, 1 * u, "#134e4a"); E(x + 11 * u, hy + 5 * u, 1 * u, 1 * u, "#134e4a");
      const fl = 1 + Math.sin(t / 120) * .25; ctx.fillStyle = "#fb923c"; ctx.beginPath(); ctx.moveTo(x + 13 * u, hy + 5 * u); ctx.quadraticCurveTo(x + 22 * u * fl, hy - 2 * u, x + 26 * u * fl, hy + 6 * u); ctx.quadraticCurveTo(x + 20 * u * fl, hy + 12 * u, x + 13 * u, hy + 7 * u); ctx.fill();
      E(x + 18 * u * fl, hy + 6 * u, 3 * u, 2 * u, "#fde047");
    } else if (kind === "turtle") {   // 🐢 강을 지키는 큰 거북 (등에 이끼와 연꽃)
      const hy = y - 18 * u;
      E(x - 26 * u, hy + 6 * u + bob * .3, 9 * u, 8 * u, "#65a30d"); eye(x - 29 * u, hy + 3 * u + bob * .3, 2.6 * u);
      E(x - 14 * u, y - 3 * u, 6 * u, 4 * u, "#65a30d"); E(x + 14 * u, y - 3 * u, 6 * u, 4 * u, "#65a30d");
      ctx.fillStyle = "#166534"; ctx.beginPath(); ctx.ellipse(x, hy, 24 * u, 17 * u, 0, Math.PI, 0); ctx.lineTo(x + 24 * u, hy + 6 * u); ctx.lineTo(x - 24 * u, hy + 6 * u); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#14532d"; ctx.lineWidth = 1.4 * u; for (const [dx, dy] of [[-10, -6], [0, -11], [10, -6], [-14, 2], [14, 2], [0, 0]]) { ctx.beginPath(); ctx.arc(x + dx * u, hy + dy * u, 5 * u, 0, 7); ctx.stroke(); }
      E(x - 6 * u, hy - 15 * u, 8 * u, 3 * u, "#4ade80");
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; E(x + 6 * u + Math.cos(a) * 3.5 * u, hy - 18 * u + Math.sin(a) * 2 * u, 3 * u, 1.6 * u, "#f9a8d4", a); } E(x + 6 * u, hy - 18 * u, 1.6 * u, 1.6 * u, "#fde047");
      ctx.fillStyle = "#fff"; ctx.font = `900 ${6 * u}px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("느긋~", x + 20 * u, hy - 24 * u);
    }
    ctx.restore();
  }
  // [추가] 미드 동상 (이 앱만의 '전설의 미드 레이서' 금빛 동상 · 검지를 입에 대고 "쉿!")  — 화면 기준으로 똑바로 서 있게 그려요
  //  x, y = 받침대 바닥 가운데(화면), u = 1단위 픽셀
  function drawBomb(ctx, x, y, roll, t) {   // [추가 12-14] 💣 동글동글 굴러오는 폭탄 (월드 좌표)
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(x + 6, y + 8, 24, 18, 0, 0, 7); ctx.fill();
    const g = ctx.createRadialGradient(x - 7, y - 7, 2, x, y, 22); g.addColorStop(0, "#6b7280"); g.addColorStop(.45, "#1f2937"); g.addColorStop(1, "#05070b");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 22, 0, 7); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, 22, 0, 7); ctx.clip(); ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 3;   // 구르는 줄무늬
    for (let j = -2; j <= 2; j++) { const o = ((roll * 6 + j * 14) % 70 + 70) % 70 - 35; ctx.beginPath(); ctx.moveTo(x + o, y - 24); ctx.lineTo(x + o - 8, y + 24); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.ellipse(x - 8, y - 9, 6, 4, -.6, 0, 7); ctx.fill();
    ctx.fillStyle = "#9ca3af"; ctx.fillRect(x - 5, y - 27, 10, 7);   // 뚜껑 · 심지
    ctx.strokeStyle = "#a16207"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y - 27); ctx.quadraticCurveTo(x + 8, y - 36, x + 4, y - 42); ctx.stroke();
    const f = .7 + .3 * Math.sin(t / 60); ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(x + 4, y - 43, 6 * f, 0, 7); ctx.fill(); ctx.fillStyle = "#f97316"; ctx.beginPath(); ctx.arc(x + 4, y - 43, 3.4 * f, 0, 7); ctx.fill();
    if ((t / 300 | 0) % 2) { ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(x + 9, y + 2, 3.5, 0, 7); ctx.fill(); }   // 깜빡이는 불빛
    ctx.restore();
  }
  function drawGuardian(ctx, x, y, u, t, name) {   // [추가 12-14] 🤖 125S 우물 한가운데 동상: 하양 · 청록 수호 로봇 (화면에 똑바로)
    ctx.save(); ctx.translate(x, y); ctx.scale(u, u); ctx.lineJoin = "round";
    const INK = "#1e293b", ol = (w = 3) => { ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.stroke(); };
    // 받침대
    ctx.fillStyle = "#e7e1d3"; ctx.beginPath(); ctx.ellipse(0, 0, 70, 20, 0, 0, 7); ctx.fill(); ol();
    ctx.fillStyle = "#d4ccb9"; ctx.fillRect(-58, -34, 116, 34); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(-58, -34, 116, 34);
    ctx.fillStyle = "#f4efe4"; ctx.fillRect(-64, -42, 128, 10); ctx.strokeRect(-64, -42, 128, 10);
    // 다리
    for (const sx of [-1, 1]) { ctx.fillStyle = "#94a3b8"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(sx * 22 - 11, -92, 22, 52, 6) : ctx.rect(sx * 22 - 11, -92, 22, 52); ctx.fill(); ol();
      ctx.fillStyle = "#f8fafc"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(sx * 22 - 17, -52, 34, 12, 5) : ctx.rect(sx * 22 - 17, -52, 34, 12); ctx.fill(); ol(); }
    // 몸통
    const bg = ctx.createLinearGradient(-44, 0, 44, 0); bg.addColorStop(0, "#e2e8f0"); bg.addColorStop(.4, "#ffffff"); bg.addColorStop(1, "#cbd5e1");
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-44, -168, 88, 82, 22) : ctx.rect(-44, -168, 88, 82); ctx.fill(); ol();
    ctx.fillStyle = "#14b8a6"; ctx.beginPath(); ctx.arc(0, -128, 13, 0, 7); ctx.fill(); ol(2.5);   // 가슴 코어
    ctx.fillStyle = `rgba(153,246,228,${.55 + .45 * Math.sin(t / 300)})`; ctx.beginPath(); ctx.arc(0, -128, 7, 0, 7); ctx.fill();
    ctx.fillStyle = "#f97316"; ctx.fillRect(-36, -100, 72, 6);
    // 팔: 왼팔은 아래, 오른팔은 번쩍 (인사)
    ctx.fillStyle = "#94a3b8"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-66, -160, 20, 62, 9) : ctx.rect(-66, -160, 20, 62); ctx.fill(); ol();
    ctx.fillStyle = "#f8fafc"; ctx.beginPath(); ctx.arc(-56, -94, 13, 0, 7); ctx.fill(); ol();
    ctx.save(); ctx.translate(52, -156); ctx.rotate(-2.5 + .12 * Math.sin(t / 400));
    ctx.fillStyle = "#94a3b8"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-10, 0, 20, 62, 9) : ctx.rect(-10, 0, 20, 62); ctx.fill(); ol();
    ctx.fillStyle = "#f8fafc"; ctx.beginPath(); ctx.arc(0, 66, 13, 0, 7); ctx.fill(); ol(); ctx.restore();
    for (const sx of [-1, 1]) { ctx.fillStyle = "#14b8a6"; ctx.beginPath(); ctx.arc(sx * 52, -158, 15, 0, 7); ctx.fill(); ol(); }   // 어깨
    // 머리
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-36, -226, 72, 54, 18) : ctx.rect(-36, -226, 72, 54); ctx.fill(); ol();
    ctx.fillStyle = "#0f172a"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-27, -212, 54, 22, 11) : ctx.rect(-27, -212, 54, 22); ctx.fill();
    const blink = (t / 2600 % 1) < .06 ? .15 : 1; ctx.fillStyle = "#5eead4"; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 12, -201, 6, 6 * blink, 0, 0, 7); ctx.fill(); }
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -226); ctx.lineTo(0, -244); ctx.stroke();   // 안테나
    ctx.fillStyle = (t / 500 | 0) % 2 ? "#f97316" : "#fdba74"; ctx.beginPath(); ctx.arc(0, -248, 6, 0, 7); ctx.fill(); ol(2);
    // 이름판
    if (name) { ctx.font = "900 15px system-ui, sans-serif"; const w = ctx.measureText(name).width + 18; ctx.fillStyle = "#b45309"; ctx.fillRect(-w / 2, -30, w, 22); ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 2; ctx.strokeRect(-w / 2 + 2, -28, w - 4, 18);
      ctx.fillStyle = "#fffbeb"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(name, 0, -19); }
    ctx.restore();
  }
  function drawRock(ctx, x, y, u, kind, seed) {   // [추가 12-15] 🪨 맵마다 다른 장애물 (화면에 똑바로)
    ctx.save(); ctx.translate(x, y); ctx.scale(u, u); ctx.lineJoin = "round";
    const INK = "rgba(30,25,20,.75)", ol = (w = 2.4) => { ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.stroke(); };
    ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(4, 2, 26, 9, 0, 0, 7); ctx.fill();
    if (kind === "shroom") {   // [추가 12-16] 🍄 길 위 꼬마 버섯 (귀여운 얼굴)
      ctx.fillStyle = "#fff4e0"; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.quadraticCurveTo(-13, -14, -8, -24); ctx.lineTo(8, -24); ctx.quadraticCurveTo(13, -14, 11, 0); ctx.closePath(); ctx.fill(); ol();
      const g2 = ctx.createLinearGradient(0, -50, 0, -22); g2.addColorStop(0, "#ffa04a"); g2.addColorStop(1, "#e2620e");
      ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(-26, -22); ctx.quadraticCurveTo(-27, -52, 0, -53); ctx.quadraticCurveTo(27, -52, 26, -22); ctx.quadraticCurveTo(0, -16, -26, -22); ctx.closePath(); ctx.fill(); ol(2.6);
      ctx.fillStyle = "#fffaf0"; for (const [sx, sy, rx, ry] of [[-13, -38, 5, 4], [5, -44, 5.5, 4], [16, -31, 4, 3]]) { ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, 7); ctx.fill(); }
      cuteFace(ctx, 0, -12, .78, seed * 997 + performance.now());
    } else if (kind === "cactus") {
      ctx.fillStyle = "#3f9d4a"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-9, -58, 18, 58, 9) : ctx.rect(-9, -58, 18, 58); ctx.fill(); ol();
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-25, -40, 10, 24, 5) : ctx.rect(-25, -40, 10, 24); ctx.fill(); ol(); ctx.fillRect(-17, -22, 9, 7);
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(15, -48, 10, 22, 5) : ctx.rect(15, -48, 10, 22); ctx.fill(); ol(); ctx.fillRect(8, -32, 9, 7);
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-3, -52); ctx.lineTo(-3, -6); ctx.stroke();
      ctx.fillStyle = "#f472b6"; ctx.beginPath(); ctx.arc(0, -60, 4.5, 0, 7); ctx.fill();
    } else if (kind === "ice") {
      ctx.fillStyle = "#bfe8ff"; ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-22, -26); ctx.lineTo(-8, -36); ctx.lineTo(22, -30); ctx.lineTo(22, 0); ctx.closePath(); ctx.fill(); ol();
      ctx.fillStyle = "#e8f7ff"; ctx.beginPath(); ctx.moveTo(-22, -26); ctx.lineTo(-8, -36); ctx.lineTo(22, -30); ctx.lineTo(8, -21); ctx.closePath(); ctx.fill(); ol(1.6);
      ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-15, -6); ctx.lineTo(-15, -20); ctx.stroke();
    } else if (kind === "crystal") {
      for (const [dx, h, w, c] of [[-12, 38, 9, "#a78bfa"], [10, 30, 8, "#818cf8"], [0, 52, 11, "#c4b5fd"]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(dx - w, 0); ctx.lineTo(dx - w * .7, -h * .7); ctx.lineTo(dx, -h); ctx.lineTo(dx + w * .7, -h * .7); ctx.lineTo(dx + w, 0); ctx.closePath(); ctx.fill(); ol(2); ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(dx - w * .3, -4); ctx.lineTo(dx - w * .2, -h * .75); ctx.stroke(); }
    } else if (kind === "stump") {
      ctx.fillStyle = "#8b5a2b"; ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-18, -26); ctx.lineTo(18, -26); ctx.lineTo(20, 0); ctx.closePath(); ctx.fill(); ol();
      ctx.fillStyle = "#d9a066"; ctx.beginPath(); ctx.ellipse(0, -26, 18, 7, 0, 0, 7); ctx.fill(); ol(2);
      ctx.strokeStyle = "#a86b32"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(0, -26, 11, 4, 0, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, -26, 5, 2, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.ellipse(8, -33, 6, 3.4, -.5, 0, 7); ctx.fill();
    } else {   // sand · asteroid: 둥근 바위
      const c = kind === "asteroid" ? ["#9ca3af", "#6b7280", "#4b5563"] : ["#e2c08d", "#c9a06a", "#a67c4a"];
      const g = ctx.createLinearGradient(-22, -36, 22, 0); g.addColorStop(0, c[0]); g.addColorStop(.6, c[1]); g.addColorStop(1, c[2]);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.quadraticCurveTo(-28, -24, -8, -34); ctx.quadraticCurveTo(14, -40, 22, -20); ctx.quadraticCurveTo(28, -6, 22, 0); ctx.closePath(); ctx.fill(); ol();
      if (kind === "asteroid") { ctx.fillStyle = "rgba(55,65,81,.7)"; for (const [cx2, cy2, r2] of [[-8, -18, 5], [9, -24, 4], [6, -9, 3]]) { ctx.beginPath(); ctx.arc(cx2, cy2, r2, 0, 7); ctx.fill(); } }
      else { ctx.fillStyle = "#fff7ed"; ctx.beginPath(); ctx.arc(10, -6, 4, Math.PI, 0); ctx.fill(); ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 1; ctx.stroke(); }   // 조개
      ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-16, -16); ctx.quadraticCurveTo(-12, -28, -2, -30); ctx.stroke();
    }
    ctx.restore();
  }
  function drawPillar(ctx, x, y, u, seed) {   // [추가 12-14] 🏛️ 하얀 대리석 기둥 (위가 부서진 것도 있어요)
    const w = 15 * u, h = (seed % 2 ? 62 : 48) * u;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(x + 4 * u, y + 2 * u, w * 1.25, w * .45, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#d9d3c4"; ctx.fillRect(x - w * 1.15, y - 6 * u, w * 2.3, 7 * u);   // 받침
    const g = ctx.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, "#c9c2b2"); g.addColorStop(.35, "#ffffff"); g.addColorStop(1, "#bdb5a3");
    ctx.fillStyle = g; ctx.fillRect(x - w, y - 6 * u - h, w * 2, h);
    ctx.strokeStyle = "rgba(120,110,90,.45)"; ctx.lineWidth = Math.max(1, u * 1.2);
    for (const f of [-.55, -.18, .18, .55]) { ctx.beginPath(); ctx.moveTo(x + w * f, y - 7 * u); ctx.lineTo(x + w * f, y - 6 * u - h + 3 * u); ctx.stroke(); }   // 홈 줄
    if (seed % 2) { ctx.fillStyle = "#ece7dc"; ctx.fillRect(x - w * 1.3, y - 6 * u - h - 7 * u, w * 2.6, 8 * u); ctx.fillStyle = "#cfc8b8"; ctx.fillRect(x - w * 1.3, y - 6 * u - h + 0 * u, w * 2.6, 2 * u); }   // 머리 장식
    else { ctx.fillStyle = "#f4f1ea"; ctx.beginPath(); ctx.moveTo(x - w, y - 6 * u - h); ctx.lineTo(x - w * .3, y - 6 * u - h - 7 * u); ctx.lineTo(x + w * .2, y - 6 * u - h - 2 * u); ctx.lineTo(x + w * .6, y - 6 * u - h - 9 * u); ctx.lineTo(x + w, y - 6 * u - h); ctx.closePath(); ctx.fill(); }   // 부서진 꼭대기
    ctx.strokeStyle = "rgba(60,50,35,.55)"; ctx.lineWidth = Math.max(1, u); ctx.strokeRect(x - w, y - 6 * u - h, w * 2, h);
    ctx.restore();
  }
  function drawStatue(ctx, x, y, u, t) {
    const gold = (a, b) => { const g = ctx.createLinearGradient(x - 20 * u, 0, x + 20 * u, 0); g.addColorStop(0, a); g.addColorStop(.5, b); g.addColorStop(1, a); return g; };
    const G = gold("#a8741a", "#ffe08a"), G2 = gold("#8a5a12", "#e8b94a");
    ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round";
    // 받침대
    ctx.fillStyle = "#6b7280"; ctx.beginPath(); ctx.ellipse(x, y, 26 * u, 9 * u, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#9ca3af"; ctx.fillRect(x - 22 * u, y - 24 * u, 44 * u, 24 * u); ctx.fillStyle = "#d1d5db"; ctx.beginPath(); ctx.ellipse(x, y - 24 * u, 22 * u, 7 * u, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#1f2937"; ctx.fillRect(x - 16 * u, y - 18 * u, 32 * u, 10 * u); ctx.fillStyle = "#fde68a"; ctx.font = `900 ${5.2 * u}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("전설의 미드", x, y - 13 * u);
    const by = y - 26 * u;   // 발 위치
    // 다리 · 몸통 (팀 재킷)
    ctx.fillStyle = G2; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - 9 * u, by - 30 * u, 7.5 * u, 30 * u, 3 * u) : ctx.rect(x - 9 * u, by - 30 * u, 7.5 * u, 30 * u); ctx.fill();
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x + 1.5 * u, by - 30 * u, 7.5 * u, 30 * u, 3 * u) : ctx.rect(x + 1.5 * u, by - 30 * u, 7.5 * u, 30 * u); ctx.fill();
    ctx.fillStyle = G; ctx.beginPath(); ctx.moveTo(x - 13 * u, by - 28 * u); ctx.lineTo(x - 15 * u, by - 56 * u); ctx.quadraticCurveTo(x, by - 62 * u, x + 15 * u, by - 56 * u); ctx.lineTo(x + 13 * u, by - 28 * u); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(120,80,10,.6)"; ctx.lineWidth = 1 * u; ctx.beginPath(); ctx.moveTo(x, by - 58 * u); ctx.lineTo(x, by - 29 * u); ctx.stroke();
    // 왼팔: 허리에 손
    ctx.strokeStyle = G2; ctx.lineWidth = 6 * u; ctx.beginPath(); ctx.moveTo(x + 14 * u, by - 54 * u); ctx.lineTo(x + 21 * u, by - 42 * u); ctx.lineTo(x + 12 * u, by - 33 * u); ctx.stroke();
    // 머리 · 머리카락 · 목에 건 헤드셋
    ctx.fillStyle = G; ctx.beginPath(); ctx.arc(x, by - 70 * u, 10 * u, 0, 7); ctx.fill();
    ctx.fillStyle = G2; ctx.beginPath(); ctx.arc(x, by - 73 * u, 10.4 * u, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(x + 4 * u, by - 76 * u, x - 9 * u, by - 70 * u); ctx.fill();
    ctx.strokeStyle = "#7a5410"; ctx.lineWidth = 2.2 * u; ctx.beginPath(); ctx.arc(x, by - 58 * u, 8 * u, .15 * Math.PI, .85 * Math.PI); ctx.stroke();
    ctx.fillStyle = "#7a5410"; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + sx * 8 * u, by - 57 * u, 2.6 * u, 3.4 * u, 0, 0, 7); ctx.fill(); }
    // 눈 (감은 눈 — 여유 있는 표정)
    ctx.strokeStyle = "#6b4a10"; ctx.lineWidth = 1.2 * u; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(x + sx * 3.8 * u, by - 71 * u, 2 * u, .15 * Math.PI, .85 * Math.PI); ctx.stroke(); }
    // 오른팔: 검지를 입에 — 쉿!
    ctx.strokeStyle = G2; ctx.lineWidth = 6 * u; ctx.beginPath(); ctx.moveTo(x - 14 * u, by - 54 * u); ctx.lineTo(x - 13 * u, by - 44 * u); ctx.lineTo(x - 3 * u, by - 61 * u); ctx.stroke();
    ctx.fillStyle = G; ctx.beginPath(); ctx.arc(x - 2.5 * u, by - 62 * u, 3.2 * u, 0, 7); ctx.fill();
    ctx.strokeStyle = G; ctx.lineWidth = 2.2 * u; ctx.beginPath(); ctx.moveTo(x - 1.5 * u, by - 63 * u); ctx.lineTo(x - .5 * u, by - 69.5 * u); ctx.stroke();   // 세운 검지
    // 반짝
    const tw = (Math.sin(t / 300) + 1) / 2; ctx.fillStyle = `rgba(255,255,255,${.4 + tw * .5})`;
    for (const [dx, dy, r] of [[11, -66, 2.2], [-12, -40, 1.6], [6, -30, 1.4]]) { ctx.beginPath(); ctx.moveTo(x + dx * u, by + (dy - r * 2) * u); ctx.lineTo(x + (dx + r * .5) * u, by + dy * u); ctx.lineTo(x + dx * u, by + (dy + r * 2) * u); ctx.lineTo(x + (dx - r * .5) * u, by + dy * u); ctx.closePath(); ctx.fill(); }
    // 말풍선
    ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - 30 * u, by - 100 * u, 22 * u, 12 * u, 6 * u) : ctx.rect(x - 30 * u, by - 100 * u, 22 * u, 12 * u); ctx.fill();
    ctx.fillStyle = "#111827"; ctx.font = `900 ${6.5 * u}px ${FONT}`; ctx.fillText("쉿!", x - 19 * u, by - 94 * u);
    ctx.restore();
  }
  // [추가 12-16] 🐸 개굴 카트: 파란 몸통 + 초록 줄무늬 2줄 · 뒤쪽 하얀 타원에 「개굴」 · 꽃 2송이 · 앞에 개구리 얼굴(왕눈 · 분홍 볼 · 동그란 입) · 뒤에 하얀 범퍼(💩)
  // [추가 12-21] 🛷 린린차: 학생이 그린 썰매 그림 + 앞에서 끄는 도트 루돌프 (빨간 코가 반짝)
  const RUDOLF = [
    "..........a..a....",
    "..........aa.a....",
    "...........aaa....",
    "...........bbb....",
    "..........bbkbb...",
    "..........bbbbbbr.",
    "..........bbbbbrr.",
    "..........gbb.....",
    ".d.......bgbb.....",
    "ddbbbbbbbbbbb.....",
    ".bbbbbbbbbbbb.....",
    ".bllllllllbb......"];
  const RLEG = [["..b.b....b.b......", "..d.d....d.d......", "..d.d....d.d......"], [".b...b..b...b.....", ".d...d..d...d.....", "d.....dd.....d...."]];
  const RCOL = { a: "#8a5a2b", b: "#9a5b2e", d: "#5b3416", l: "#e8c79a", k: "#111111", r: "#ff2a2a", g: "#f5c542" };
  let rudCv = null;
  function rudolfCv(f) {
    if (!rudCv) rudCv = [0, 1].map(fr => { if (typeof document === "undefined") return null; const rows = RUDOLF.concat(RLEG[fr]), c = document.createElement("canvas"); c.width = 18; c.height = rows.length; const g = c.getContext("2d");
      rows.forEach((row, y) => [...row].forEach((ch, x) => { if (RCOL[ch]) { g.fillStyle = RCOL[ch]; g.fillRect(x, y, 1, 1); } })); return c; });
    return rudCv[f];
  }
  function sleighBody(ctx, k, steer) {
    const t = performance.now(), sp = Math.abs((k && k.v) || 0), f = sp > 30 ? Math.floor(t / (sp > 300 ? 90 : 160)) % 2 : 0;
    // 고삐 (썰매 앞 → 루돌프 목)
    ctx.save(); ctx.strokeStyle = "#7a3e12"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(24, -6); ctx.quadraticCurveTo(38, -2 + steer * 6, 50, -4 + steer * 10); ctx.moveTo(24, 6); ctx.quadraticCurveTo(38, 2 + steer * 6, 50, 4 + steer * 10); ctx.stroke(); ctx.restore();
    // 루돌프 (옆모습 도트 · 앞이 +x) — 핸들을 꺾으면 살짝 따라 돌아요
    const rc = rudolfCv(f);
    if (rc) { ctx.save(); ctx.translate(58, steer * 10); ctx.rotate(steer * .5); const px = 2.3; ctx.imageSmoothingEnabled = false; ctx.drawImage(rc, -9 * px, -7.5 * px, 18 * px, 15 * px);
      const nx = 7.7 * px, ny = -1.9 * px, gl = .55 + .45 * Math.sin(t / 180);   // 빨간 코 빛
      ctx.globalCompositeOperation = "lighter"; const ng = ctx.createRadialGradient(nx, ny, 0, nx, ny, 12); ng.addColorStop(0, `rgba(255,60,60,${.85 * gl})`); ng.addColorStop(1, "rgba(255,0,0,0)"); ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(nx, ny, 12, 0, 7); ctx.fill(); ctx.restore(); }
    // 썰매 그림 (그림의 아래쪽 = 앞)
    const im = KIDIMG.linlin;
    if (im && KIDOK.linlin) { const L = 70, Wd = L * im.width / im.height; ctx.save(); ctx.rotate(-Math.PI / 2); ctx.drawImage(im, -Wd / 2, -L / 2 - 2, Wd, L); ctx.restore(); }
    else { ctx.fillStyle = "#e3342f"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-30, -20, 56, 40, 10) : ctx.rect(-30, -20, 56, 40); ctx.fill(); }
  }
  function frogBody(ctx, rr) {
    const O = "#111", ol = (w = 1.4) => { ctx.strokeStyle = O; ctx.lineWidth = w; ctx.stroke(); };
    ctx.fillStyle = "#f8fafc"; rr(-36, -15, 10, 30, 6); ctx.fill(); ol(1.2);   // 뒤 범퍼
    ctx.fillStyle = "#4a2c12"; ctx.beginPath(); ctx.ellipse(-31, 0, 2.6, 3.4, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#6b3f1a"; ctx.beginPath(); ctx.ellipse(-29.6, 0, 1.6, 2.3, 0, 0, 7); ctx.fill();   // 💩
    const bg = ctx.createLinearGradient(0, -12, 0, 12); bg.addColorStop(0, "#3b82f6"); bg.addColorStop(.5, "#1d4ed8"); bg.addColorStop(1, "#1e3a8a"); ctx.fillStyle = bg; rr(-28, -12, 52, 24, 9); ctx.fill(); ol(1.6);
    ctx.fillStyle = "#66d11f"; for (const y of [-6.5, 3.5]) { ctx.fillRect(-25, y, 47, 3); } ctx.strokeStyle = "rgba(0,0,0,.55)"; ctx.lineWidth = .6; for (const y of [-6.5, 3.5]) ctx.strokeRect(-25, y, 47, 3);
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(-19.5, 0, 6.5, 8.5, 0, 0, 7); ctx.fill(); ol(1);
    ctx.save(); ctx.translate(-19.5, 0); ctx.rotate(Math.PI / 2); ctx.fillStyle = "#111"; ctx.font = "900 5.6px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("개굴", 0, .3); ctx.restore();
    for (const y of [-9.5, 9.5]) { ctx.fillStyle = "#e879f9"; for (let q = 0; q < 5; q++) { const a = q * 1.2566; ctx.beginPath(); ctx.arc(-10 + Math.cos(a) * 1.3, y + Math.sin(a) * 1.3, 1, 0, 7); ctx.fill(); } ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.arc(-10, y, .8, 0, 7); ctx.fill(); }   // 꽃
    ctx.fillStyle = "#f8fafc"; rr(19, -10, 11, 20, 6); ctx.fill(); ol(1.2);   // 개구리 얼굴
    for (const y of [-6.5, 6.5]) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(30, y, 4.6, 0, 7); ctx.fill(); ol(1.1); ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(30.8, y, 2.4, 0, 7); ctx.fill(); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(31.5, y - .9, .7, 0, 7); ctx.fill(); }
    ctx.fillStyle = "rgba(244,114,182,.75)"; for (const y of [-7.5, 7.5]) { ctx.beginPath(); ctx.ellipse(22.5, y, 1.1, 1.6, 0, 0, 7); ctx.fill(); }
    ctx.strokeStyle = "#dc2626"; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(25.5, -2.5); ctx.quadraticCurveTo(24, 0, 25.5, 2.5); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(22.4, 0, 1.6, 0, 7); ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = .8; ctx.stroke();   // 동그란 입
    ctx.fillStyle = "#e5e7eb"; rr(-14, -7, 9, 14, 4); ctx.fill();   // 좌석
  }
  // [추가 12-16] 🕷️ 스파이더 카트: 빨간 네모 몸통 · 앞에 큰 검은 거미 · 뒤에 「SPIDER」 글씨와 작은 거미 · 뒤 구석 거미줄 · 바퀴 = 거미줄 무늬
  function spiderBody(ctx, rr) {
    const O = "#111";
    const web = (x, y, r, dark) => { ctx.fillStyle = dark ? "#111" : "#9ca3af"; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = .55;
      for (let q = 0; q < 6; q++) { const a = q * Math.PI / 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * .95, y + Math.sin(a) * r * .95); ctx.stroke(); }
      for (const f of [.35, .65, .9]) { ctx.beginPath(); for (let q = 0; q <= 6; q++) { const a = q * Math.PI / 3; ctx.lineTo(x + Math.cos(a) * r * f, y + Math.sin(a) * r * f); } ctx.stroke(); } };
    for (const [x, y, r] of [[-15, -18, 7.5], [-15, 18, 7.5], [16, -16, 6.5], [16, 16, 6.5]]) web(x, y, r, y > 0 || x > 0);   // 거미줄 바퀴 (하나는 회색 — 그림처럼)
    const bg = ctx.createLinearGradient(0, -13, 0, 13); bg.addColorStop(0, "#ff3b30"); bg.addColorStop(.6, "#e11d1d"); bg.addColorStop(1, "#b91c1c"); ctx.fillStyle = bg; ctx.beginPath(); ctx.rect(-29, -13, 58, 26); ctx.fill(); ctx.strokeStyle = O; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = O; ctx.beginPath(); ctx.ellipse(18, 0, 6.5, 4.6, 0, 0, 7); ctx.fill();   // 큰 거미
    ctx.strokeStyle = O; ctx.lineWidth = .9; ctx.lineCap = "round";
    for (const sd of [-1, 1]) for (let q = 0; q < 4; q++) { const x = 13.5 + q * 3; ctx.beginPath(); ctx.moveTo(x, sd * 3.5); ctx.lineTo(x - 1 + q * .6, sd * 8.5); ctx.lineTo(x + .5 + q * .4, sd * 11.5); ctx.stroke(); }
    ctx.strokeStyle = O; ctx.lineWidth = .8; for (let q = 0; q < 4; q++) { ctx.beginPath(); ctx.moveTo(-29, -13 + q * 3.2); ctx.lineTo(-29 + 9 - q * 2, -13); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(-29, -13); ctx.lineTo(-20, -4); ctx.stroke();   // 구석 거미줄
    ctx.save(); ctx.translate(-21, 4); ctx.rotate(Math.PI / 2); ctx.fillStyle = O; ctx.font = "900 4.6px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("SPIDER", 0, 0); ctx.restore();
    ctx.fillStyle = O; ctx.beginPath(); ctx.ellipse(-21, -6.5, 1.4, 1.1, 0, 0, 7); ctx.fill();   // 작은 거미
    ctx.fillStyle = "#1f2937"; rr(-14, -7, 9, 14, 3); ctx.fill();   // 좌석
  }
  // [추가 12-16] 📦 카트라넵 몸통: 위에서 본 열린 종이 상자 (네 날개가 바깥으로 펼쳐져 있어요)
  function boxBody(ctx, rr) {
    const C0 = "#c98a4b", C1 = "#e0a868", C2 = "#9a6232", C3 = "#6e431f";
    const flap = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); ctx.strokeStyle = C3; ctx.lineWidth = 1; ctx.stroke(); };
    flap([[-24, -14], [24, -14], [20, -22], [-18, -22]], C1);     // 옆 날개 (위)
    flap([[-24, 14], [24, 14], [19, 22], [-20, 22]], C1);         // 옆 날개 (아래)
    flap([[24, -14], [24, 14], [31, 11], [31, -12]], "#d89a5a");   // 앞 날개
    flap([[-24, -14], [-24, 14], [-33, 12], [-32, -11]], "#d89a5a");   // 뒤 날개
    const g = ctx.createLinearGradient(0, -14, 0, 14); g.addColorStop(0, C1); g.addColorStop(1, C0); ctx.fillStyle = g; rr(-24, -14, 48, 28, 2); ctx.fill(); ctx.strokeStyle = C3; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = C2; rr(-21, -11, 42, 22, 1.5); ctx.fill();   // 상자 안쪽 (그늘)
    ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.fillRect(-21, -11, 42, 3.5);
    ctx.fillStyle = "rgba(255,240,200,.55)"; ctx.fillRect(-27.5, -2.2, 3.5, 4.4); ctx.fillRect(24, -2.2, 3.5, 4.4);   // 테이프
    ctx.save(); ctx.translate(2, 19); ctx.rotate(Math.PI); ctx.fillStyle = "#e86a1a"; ctx.font = "900 10px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("?", 0, 0); ctx.restore();   // 물음표
  }
  // [추가 12-16] 🧤 장갑 감정 표현 (머리 위로 톡 튀어나와 반짝이다가 사라져요)
  const gloveCv = {};
  function gloveEmote(ctx, x, y, S, age, gl, t) {
    const G = window.Glove; if (!G) return; const [gi, f] = gl, key = gi + ":" + f;
    if (!gloveCv[key]) { const c = document.createElement("canvas"); c.width = c.height = 128; G.draw(c.getContext("2d"), gi, f, 128); gloveCv[key] = c; }
    const p = Math.min(1, age / 280), pop = p < 1 ? 1.7 * p - .7 * p * p + Math.sin(p * Math.PI) * .35 : 1, out = age > 2150 ? Math.max(0, 1 - (age - 2150) / 450) : 1;
    const sc = pop * (1 + Math.sin(t / 160) * .03) * (out < 1 ? .85 + .15 * out : 1), yy = y - Math.min(1, age / 400) * S * .18 - Math.sin(t / 260) * S * .04;
    ctx.save(); ctx.globalAlpha = out; ctx.translate(x, yy); ctx.scale(sc, sc);
    const tier = (G.TIERS[gi] || {}), rim = tier.champ || /rainbow/.test(tier.id || "") ? `hsl(${(t / 8) % 360},90%,62%)` : "#f5c542";
    const gl0 = ctx.createRadialGradient(0, 0, S * .1, 0, 0, S * .78); gl0.addColorStop(0, "rgba(255,240,180,.55)"); gl0.addColorStop(1, "rgba(255,200,60,0)"); ctx.fillStyle = gl0; ctx.beginPath(); ctx.arc(0, 0, S * .78, 0, 7); ctx.fill();   // 은은한 빛
    // [추가 12-16] ✨ 무지개 장갑부터: 빛줄기 · 터지는 별가루 · 번쩍 고리 (높은 장갑일수록 더 화려해요)
    const lv = gi >= 5 ? gi - 4 : 0, hueOf = q => ({ s_yellow: 48, s_green: 140, s_blue: 210, s_red: 355, s_black: 275 })[tier.id] ?? ((t / 6 + q * 47) % 360);
    if (lv) {
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      const nR = 8 + lv * 2, rl = S * (.95 + lv * .07) * Math.min(1, age / 350), spin = t / 1400 * (lv > 6 ? 1.6 : 1);
      for (let q = 0; q < nR; q++) { const a = spin + q * Math.PI * 2 / nR, w = .09 + .03 * Math.sin(t / 200 + q), h = hueOf(q), L = rl * (q % 2 ? .78 : 1);
        const rg = ctx.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L); rg.addColorStop(0, `hsla(${h},100%,75%,.75)`); rg.addColorStop(1, `hsla(${h},100%,60%,0)`);
        ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - w) * L, Math.sin(a - w) * L); ctx.lineTo(Math.cos(a + w) * L, Math.sin(a + w) * L); ctx.closePath(); ctx.fill(); }
      if (age < 520) { const fr = age / 520; ctx.strokeStyle = `rgba(255,255,255,${(1 - fr) * .9})`; ctx.lineWidth = S * .1 * (1 - fr); ctx.beginPath(); ctx.arc(0, 0, S * (.5 + fr * (.8 + lv * .08)), 0, 7); ctx.stroke();   // 번쩍 고리
        const fl = ctx.createRadialGradient(0, 0, 0, 0, 0, S * .9); fl.addColorStop(0, `rgba(255,255,255,${(1 - fr) * .8})`); fl.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = fl; ctx.beginPath(); ctx.arc(0, 0, S * .9, 0, 7); ctx.fill(); }
      const nP = 10 + lv * 3, pa = Math.min(1, age / 1100);
      if (pa < 1) for (let q = 0; q < nP; q++) { const a = q * 2.399 + gi, d = S * (.45 + pa * (1.1 + (q % 4) * .18)), r = S * .07 * (1 - pa) * (q % 3 ? 1 : 1.6), x = Math.cos(a) * d, y = Math.sin(a) * d + pa * pa * S * .25;
        ctx.fillStyle = `hsla(${hueOf(q)},100%,${q % 2 ? 85 : 70}%,${1 - pa})`; ctx.beginPath(); ctx.moveTo(x, y - r * 2.2); ctx.lineTo(x + r * .7, y); ctx.lineTo(x, y + r * 2.2); ctx.lineTo(x - r * .7, y); ctx.closePath(); ctx.fill(); }   // 터지는 별가루
      ctx.restore();
    }
    ctx.fillStyle = "rgba(15,23,42,.82)"; ctx.beginPath(); ctx.arc(0, 0, S * .52, 0, 7); ctx.fill();
    ctx.lineWidth = S * .07; ctx.strokeStyle = rim; ctx.stroke(); ctx.lineWidth = S * .025; ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.beginPath(); ctx.arc(0, 0, S * .44, 0, 7); ctx.stroke();
    ctx.drawImage(gloveCv[key], -S * .45, -S * .47, S * .9, S * .9);
    if (lv) {   // ✨ 배지 위로 지나가는 반짝 빛 (0.9초마다)
      const sw = ((age + 200) % 900) / 900; ctx.save(); ctx.beginPath(); ctx.arc(0, 0, S * .52, 0, 7); ctx.clip(); ctx.globalCompositeOperation = "lighter";
      const x0 = -S + sw * S * 2.2, sg = ctx.createLinearGradient(x0 - S * .25, 0, x0 + S * .25, 0); sg.addColorStop(0, "rgba(255,255,255,0)"); sg.addColorStop(.5, "rgba(255,255,255,.75)"); sg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sg; ctx.rotate(-.5); ctx.fillRect(x0 - S * .25, -S, S * .5, S * 2); ctx.restore();
    }
    ctx.fillStyle = "rgba(255,255,255,.95)"; for (let q = 0, nQ = 4 + lv; q < nQ; q++) { const a = t / 500 + q * Math.PI * 2 / nQ, r = S * (.62 + .05 * Math.sin(t / 120 + q)), s2 = S * (lv ? .085 : .06) * (.6 + .4 * Math.sin(t / 90 + q * 2)); ctx.beginPath(); ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r - s2 * 2); ctx.lineTo(Math.cos(a) * r + s2 * .6, Math.sin(a) * r); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r + s2 * 2); ctx.lineTo(Math.cos(a) * r - s2 * .6, Math.sin(a) * r); ctx.closePath(); ctx.fill(); }   // 반짝이
    ctx.restore();
  }
  // 위에서 본 카트 + 레이서 (k.a 방향이 앞)
  // [추가 12-21] ⭐ 엽스타: 마리오카트 스타처럼 카트가 무지개빛으로 번쩍여요
  function starHalo(ctx, k, t, left) {
    if (left < 1.5 && Math.floor(t / 90) % 2) return;   // 끝나기 직전엔 깜빡깜빡
    const h = t / 3 % 360; ctx.save(); ctx.translate(k.x, k.y); ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(0, 0, 14, 0, 0, 92); g.addColorStop(0, `hsla(${h},100%,62%,.85)`); g.addColorStop(.5, `hsla(${(h + 120) % 360},100%,60%,.5)`); g.addColorStop(1, `hsla(${(h + 240) % 360},100%,60%,0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 92, 0, 7); ctx.fill();
    ctx.lineWidth = 7; for (let j = 0; j < 6; j++) { ctx.strokeStyle = `hsla(${(h + j * 60) % 360},100%,62%,.95)`; ctx.beginPath(); ctx.arc(0, 0, 46 + Math.sin(t / 120) * 3, t / 300 + j * 1.047, t / 300 + j * 1.047 + .9); ctx.stroke(); }
    for (let j = 0; j < 7; j++) { const a = t / 260 + j * .9, r = 50 + (j % 3) * 9, x = Math.cos(a) * r, y = Math.sin(a) * r, s = 4 + Math.sin(t / 80 + j) * 2;   // 반짝이 별
      ctx.fillStyle = `hsl(${(h + j * 50) % 360},100%,75%)`; ctx.beginPath(); for (let q = 0; q < 8; q++) { const rr = q % 2 ? s * .4 : s * 1.6, aa = q * Math.PI / 4; ctx.lineTo(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr); } ctx.fill(); }
    ctx.restore();
  }
  function starTint(ctx, k, t, spin) {
    const h = t / 2 % 360; ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.a + (spin || 0)); ctx.globalCompositeOperation = "lighter";
    const g = ctx.createLinearGradient(-34, 0, 34, 0); for (let j = 0; j <= 4; j++) g.addColorStop(j / 4, `hsla(${(h + j * 70) % 360},100%,55%,.75)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 34, 22, 0, 0, 7); ctx.fill(); ctx.restore();
  }
  function kartTop(ctx, k, look, o = {}) {
    const kd = kartDef(look && look.k), C = CHARS[((look && typeof look.c === "number" ? look.c : 0) % CHARS.length + CHARS.length) % CHARS.length], sc = (k.zapT > 0 || o.zapped) ? .7 : 1;
    ctx.save(); ctx.translate(k.x, k.y);
    // 티어 테두리
    const R = TIER_RING[look && look.t];
    if (R) { ctx.save(); ctx.lineWidth = 5; if (R[0] === "rainbow") { const g = ctx.createLinearGradient(-40, 0, 40, 0), h = performance.now() / 20 % 360; for (let i = 0; i <= 4; i++) g.addColorStop(i / 4, `hsl(${(h + i * 72) % 360},95%,62%)`); ctx.strokeStyle = g; } else ctx.strokeStyle = R[0]; ctx.globalAlpha = .9; ctx.beginPath(); ctx.arc(0, 0, 38 * sc, 0, 7); ctx.stroke(); ctx.restore(); }
    if (o.shield) { ctx.fillStyle = "rgba(140,210,255,.28)"; ctx.strokeStyle = "rgba(200,240,255,.9)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 42, 0, 7); ctx.fill(); ctx.stroke(); }
    ctx.rotate(k.a + (o.spin || 0)); ctx.scale(sc, sc);
    if (!o.noShadow) { const sg = ctx.createRadialGradient(6, 7, 6, 6, 7, 36); sg.addColorStop(0, "rgba(0,0,0,.45)"); sg.addColorStop(.6, "rgba(0,0,0,.22)"); sg.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(6, 7, 38, 28, 0, 0, 7); ctx.fill(); }   // 부드러운 그림자
    if (o.boost) {   // [변경 12-14] 🔥 부스터: 뒤쪽 배기구에서 크고 활활 타는 불꽃 (바깥 빨강 → 주황 → 노랑 → 파란 심지)
      const t = performance.now() / 60;
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      const glow = ctx.createRadialGradient(-44, 0, 2, -44, 0, 48); glow.addColorStop(0, "rgba(255,170,40,.6)"); glow.addColorStop(1, "rgba(255,60,0,0)"); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(-44, 0, 48, 0, 7); ctx.fill();
      for (const y of [-5, 5]) {
        const f = 52 + Math.random() * 38 + Math.sin(t + y) * 6, w = 8.5 + Math.random() * 2;
        const layer = (len, wid, c0, c1, c2) => { const fg = ctx.createLinearGradient(-27, 0, -27 - len, 0); fg.addColorStop(0, c0); fg.addColorStop(.45, c1); fg.addColorStop(1, c2); ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-27, y - wid); ctx.quadraticCurveTo(-27 - len * .55, y - wid * .9 + (Math.random() - .5) * 3, -27 - len, y + (Math.random() - .5) * 3); ctx.quadraticCurveTo(-27 - len * .55, y + wid * .9 + (Math.random() - .5) * 3, -27, y + wid); ctx.fill(); };
        layer(f, w, "rgba(255,120,40,.95)", "rgba(255,60,0,.7)", "rgba(255,0,0,0)");
        layer(f * .72, w * .7, "#fff3b0", "rgba(255,190,40,.95)", "rgba(255,120,0,0)");
        layer(f * .38, w * .4, "#ffffff", "rgba(120,200,255,.9)", "rgba(80,160,255,0)");
      }
      ctx.restore();
    }
    const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); };
    const big = kd.type === "buggy" ? 1.22 : 1, steer = (o.steer || 0) * .42, body = kd.body, trim = kd.trim;
    // 차축
    if (kd.type !== "sleigh") { ctx.strokeStyle = "#2b2e34"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-15, -17); ctx.lineTo(-15, 17); ctx.moveTo(16, -15); ctx.lineTo(16, 15); ctx.stroke(); }
    // 타이어 (홈 무늬 · 옆면 반사) — 앞바퀴는 핸들 따라 꺾여요
    const tire = (x, y, w, h, a) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); rr(-w / 2, -h / 2, w, h, 3); const tg = ctx.createLinearGradient(0, -h / 2, 0, h / 2); tg.addColorStop(0, "#3a3d44"); tg.addColorStop(.5, "#15161a"); tg.addColorStop(1, "#2a2c31"); ctx.fillStyle = tg; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.13)"; ctx.lineWidth = 1.2; ctx.beginPath(); for (let tx = -w / 2 + 2.5; tx < w / 2 - 1; tx += 3) { ctx.moveTo(tx, -h / 2 + 1); ctx.lineTo(tx + 1.2, h / 2 - 1); } ctx.stroke();
      ctx.fillStyle = "#b8c0c8"; ctx.fillRect(-w * .22, y < 0 ? -h / 2 : h / 2 - 1.8, w * .44, 1.8); ctx.restore(); };
    const ty = kd.type === "box" ? 1.5 : 1;   // 📦 상자 카트는 바퀴가 상자 바깥으로 보이게
    if (kd.type !== "sleigh") { for (const y of [-18, 18]) tire(-15, y * ty, 16 * big, 11 * big, 0);
    for (const y of [-16, 16]) tire(16, y * (kd.type === "box" ? 1.65 : 1), 13 * big, 9 * big, steer); }
    if (kd.type === "sleigh") sleighBody(ctx, k, steer);   // [추가 12-21] 🛷 린린차
    else if (kd.type === "box") boxBody(ctx, rr);   // [추가 12-16] 📦 종이 상자 몸통
    else if (kd.type === "frog") frogBody(ctx, rr);   // [추가 12-16] 🐸 개굴 카트 (학생 그림을 따라 그림)
    else if (kd.type === "spider") spiderBody(ctx, rr);   // [추가 12-16] 🕷️ 스파이더 카트 (학생 그림을 따라 그림)
    else {
    // 바닥판 · 옆 포드
    ctx.fillStyle = "#24272d"; rr(-23, -13, 48, 26, 6); ctx.fill();
    for (const sd of [-1, 1]) { const pg = ctx.createLinearGradient(0, sd * 9, 0, sd * 16); pg.addColorStop(0, shade(body, 1.2)); pg.addColorStop(1, shade(body, .62)); ctx.fillStyle = pg; rr(-14, sd > 0 ? 9 : -16, 24, 7, 3.5); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(-11, sd > 0 ? 10 : -15, 18, 1.2); }
    // 몸통 (물방울 모양 · 광택)
    ctx.beginPath(); ctx.moveTo(31, 0); ctx.quadraticCurveTo(29, -9, 16, -10); ctx.lineTo(-19, -11); ctx.quadraticCurveTo(-25, -11, -25, -6); ctx.lineTo(-25, 6); ctx.quadraticCurveTo(-25, 11, -19, 11); ctx.lineTo(16, 10); ctx.quadraticCurveTo(29, 9, 31, 0); ctx.closePath();
    const bg = ctx.createLinearGradient(0, -11, 0, 11); bg.addColorStop(0, shade(body, 1.4)); bg.addColorStop(.3, body); bg.addColorStop(.75, shade(body, .8)); bg.addColorStop(1, shade(body, .55)); ctx.fillStyle = bg; ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.4)"; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = trim; ctx.globalAlpha = .95; ctx.beginPath(); ctx.moveTo(30, -1.6); ctx.lineTo(8, -2.4); ctx.lineTo(8, 2.4); ctx.lineTo(30, 1.6); ctx.fill(); ctx.globalAlpha = 1;   // 줄무늬
    ctx.fillStyle = "rgba(255,255,255,.42)"; ctx.beginPath(); ctx.ellipse(10, -6, 15, 1.8, -.04, 0, 7); ctx.fill();   // 반사광
    // 앞 날개
    const fw = ctx.createLinearGradient(0, -15, 0, 15); fw.addColorStop(0, shade(trim, 1.1)); fw.addColorStop(1, shade(trim, .7)); ctx.fillStyle = fw; rr(26, -14, 6, 28, 2.5); ctx.fill(); ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 1; ctx.stroke();
    // 뒤 엔진 · 배기구
    ctx.fillStyle = "#3b3f46"; rr(-29, -8, 9, 16, 2); ctx.fill(); ctx.fillStyle = "#5b616b"; ctx.fillRect(-27, -6, 5, 12);
    for (const y of [-4, 4]) { ctx.fillStyle = "#c3c9d0"; ctx.beginPath(); ctx.arc(-30, y, 2.4, 0, 7); ctx.fill(); ctx.fillStyle = "#26282c"; ctx.beginPath(); ctx.arc(-30.4, y, 1.2, 0, 7); ctx.fill(); }
    if (kd.type === "rainbow") {   // [추가 12-21] 🌈 무지개 카트: 몸통을 일곱 빛깔 줄로 칠하고, 흐르는 반짝임 · 무지개 날개
      const tt = (typeof performance !== "undefined" ? performance.now() : 0) / 1000, RB = ["#ff4b4b", "#ff9f1c", "#ffd93b", "#3ccf4e", "#3b9bff", "#4f46e5", "#a855f7"];
      ctx.save(); ctx.beginPath(); ctx.moveTo(31, 0); ctx.quadraticCurveTo(29, -9, 16, -10); ctx.lineTo(-19, -11); ctx.quadraticCurveTo(-25, -11, -25, -6); ctx.lineTo(-25, 6); ctx.quadraticCurveTo(-25, 11, -19, 11); ctx.lineTo(16, 10); ctx.quadraticCurveTo(29, 9, 31, 0); ctx.closePath(); ctx.clip();
      RB.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(-26, -11 + i * 22 / 7, 58, 22 / 7 + .3); });
      const sx = -30 + ((tt * 40) % 75), sh = ctx.createLinearGradient(sx - 8, 0, sx + 8, 0); sh.addColorStop(0, "rgba(255,255,255,0)"); sh.addColorStop(.5, "rgba(255,255,255,.75)"); sh.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = sh; ctx.fillRect(sx - 8, -12, 16, 24);
      const gl = ctx.createLinearGradient(0, -11, 0, 11); gl.addColorStop(0, "rgba(255,255,255,.45)"); gl.addColorStop(.35, "rgba(255,255,255,0)"); gl.addColorStop(1, "rgba(0,0,0,.25)"); ctx.fillStyle = gl; ctx.fillRect(-26, -12, 58, 24);
      ctx.restore(); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.4; ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 5; ctx.beginPath(); ctx.moveTo(30, 0); ctx.quadraticCurveTo(28, -8.5, 16, -9.4); ctx.lineTo(-19, -10.4); ctx.moveTo(30, 0); ctx.quadraticCurveTo(28, 8.5, 16, 9.4); ctx.lineTo(-19, 10.4); ctx.stroke(); ctx.shadowBlur = 0;
      for (const sd of [-1, 1]) { const wg = ctx.createLinearGradient(-6, sd * 11, 12, sd * 21); RB.forEach((c, i) => wg.addColorStop(i / 6, c)); ctx.fillStyle = wg; ctx.beginPath(); ctx.moveTo(-6, sd * 11); ctx.lineTo(9, sd * 21); ctx.lineTo(13, sd * 11); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = .8; ctx.stroke(); }
      const sg3 = ctx.createLinearGradient(0, -14, 0, 14); RB.forEach((c, i) => sg3.addColorStop(i / 6, c)); ctx.fillStyle = sg3; rr(-34, -14, 5, 28, 2); ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = .8; ctx.stroke();   // 무지개 뒷날개
    }
    if (kd.type === "spoiler" || kd.type === "wing" || kd.type === "ta") { const sg2 = ctx.createLinearGradient(-33, 0, -26, 0); sg2.addColorStop(0, shade(trim, .6)); sg2.addColorStop(1, shade(trim, 1.05)); ctx.fillStyle = sg2; rr(-34, -17, 7, 34, 2); ctx.fill(); ctx.fillStyle = "#26282c"; ctx.fillRect(-28, -9, 2, 4); ctx.fillRect(-28, 5, 2, 4); }
    if (kd.type === "ta") {   // [추가 12-17] ⏱ 타임 어택 카트: 체크무늬 줄 · 하늘색 네온 테두리 · 날개
      ctx.save(); ctx.beginPath(); ctx.moveTo(31, 0); ctx.quadraticCurveTo(29, -9, 16, -10); ctx.lineTo(-19, -11); ctx.quadraticCurveTo(-25, -11, -25, -6); ctx.lineTo(-25, 6); ctx.quadraticCurveTo(-25, 11, -19, 11); ctx.lineTo(16, 10); ctx.quadraticCurveTo(29, 9, 31, 0); ctx.closePath(); ctx.clip();
      for (let cx = -24, n = 0; cx < 30; cx += 3, n++) for (const r of [0, 1]) { ctx.fillStyle = (n + r) % 2 ? "#ffffff" : "#111827"; ctx.fillRect(cx, -3 + r * 3, 3, 3); }
      ctx.restore(); ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = 1.8; ctx.shadowColor = "#22d3ee"; ctx.shadowBlur = 6; ctx.beginPath(); ctx.moveTo(30, 0); ctx.quadraticCurveTo(28, -8.5, 16, -9.4); ctx.lineTo(-19, -10.4); ctx.moveTo(30, 0); ctx.quadraticCurveTo(28, 8.5, 16, 9.4); ctx.lineTo(-19, 10.4); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.fillStyle = "#f43f5e"; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-6, sd * 11); ctx.lineTo(10, sd * 20); ctx.lineTo(14, sd * 11); ctx.fill(); } }
    if (kd.type === "wing") { ctx.fillStyle = trim; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-6, sd * 11); ctx.lineTo(8, sd * 21); ctx.lineTo(12, sd * 11); ctx.fill(); } }
    if (kd.type === "rocket") { for (const y of [-7, 7]) { const rg = ctx.createLinearGradient(0, y - 4, 0, y + 4); rg.addColorStop(0, "#94a3b8"); rg.addColorStop(1, "#475569"); ctx.fillStyle = rg; rr(-34, y - 3.8, 12, 7.6, 3); ctx.fill(); } }
    if (kd.vic) { ctx.strokeStyle = "#e8b923"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(30, 0); ctx.quadraticCurveTo(28, -8.5, 16, -9.4); ctx.lineTo(-19, -10.4); ctx.moveTo(30, 0); ctx.quadraticCurveTo(28, 8.5, 16, 9.4); ctx.lineTo(-19, 10.4); ctx.stroke(); }
    // 좌석 · 핸들
    ctx.fillStyle = kd.seat || "#374151"; rr(-14, -8, 10, 16, 4); ctx.fill();
    }
    ctx.strokeStyle = "#111"; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.ellipse(8, 0, 1.8, 5, 0, 0, 7); ctx.stroke();
    // 레이서: 어깨 · 팔 · 헬멧 (헬멧 색 = 캐릭터 모자색 또는 옷 색)
    const sh = ctx.createLinearGradient(0, -10, 0, 10); sh.addColorStop(0, shade(C.shirt, 1.25)); sh.addColorStop(1, shade(C.shirt, .7)); ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(-6, 0, 6.5, 10.5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = shade(C.shirt, .85); ctx.lineWidth = 3.6; ctx.lineCap = "round"; for (const y of [-7, 7]) { ctx.beginPath(); ctx.moveTo(-4, y); ctx.lineTo(7, y * .62); ctx.stroke(); }
    ctx.fillStyle = "#1f2937"; for (const y of [-4.4, 4.4]) { ctx.beginPath(); ctx.arc(7.5, y, 1.9, 0, 7); ctx.fill(); }   // 장갑
    ctx.fillStyle = C.hair; if (C.style === "pigtails") for (const y of [-8.5, 8.5]) { ctx.beginPath(); ctx.arc(-7, y, 3, 0, 7); ctx.fill(); }
    if (C.style === "buns") for (const y of [-5.5, 5.5]) { ctx.beginPath(); ctx.arc(-9.5, y, 3.2, 0, 7); ctx.fill(); }
    if (C.style === "pony" || C.style === "long") { ctx.beginPath(); ctx.ellipse(-12.5, 0, 5, 3.2, 0, 0, 7); ctx.fill(); }
    const hc = C.hat !== "none" && C.hatC ? C.hatC : C.shirt;
    const hg = ctx.createRadialGradient(-5.5, -3, 1, -3.5, 0, 8.4); hg.addColorStop(0, shade(hc, 1.6)); hg.addColorStop(.45, hc); hg.addColorStop(1, shade(hc, .55)); ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(-3.5, 0, 7.8, 0, 7); ctx.fill();
    ctx.strokeStyle = C.hair; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(3.8, 0); ctx.stroke();   // 헬멧 줄 (머리 색)
    ctx.fillStyle = "#0f172a"; rr(-.6, -5, 4.6, 10, 2.3); ctx.fill(); ctx.fillStyle = "rgba(160,220,255,.55)"; ctx.fillRect(.4, -4, 1.4, 4);   // 바이저
    if (C.hat === "wizard") { ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(-6, 0, 1.6, 0, 7); ctx.fill(); }
    if (C.hat === "ninja") { ctx.fillStyle = "#dc2626"; ctx.fillRect(-7.5, -7, 2.4, 14); }
    if (look && look.crown) { ctx.fillStyle = "#f5c542"; ctx.strokeStyle = "#8a6a00"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, rr = i % 2 ? 3.4 : 6.2; ctx.lineTo(-4 + Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#e11d48"; ctx.beginPath(); ctx.arc(-4, 0, 1.5, 0, 7); ctx.fill(); }
    ctx.restore();
  }

  // =====================================================================
  //  화면 (KartBoardView)
  // =====================================================================
  const KEYMAP = { ArrowUp: "F", KeyW: "F", ArrowLeft: "L", KeyA: "L", ArrowRight: "R", KeyD: "R", ArrowDown: "B", KeyS: "B", Space: "D", ShiftLeft: "D", ShiftRight: "D", KeyZ: "D", Enter: "I", NumpadEnter: "I", KeyX: "I", KeyG: "G", KeyE: "G" };   // [추가 12-16] G · E = 🧤 장갑 감정 표현   // [변경] 스페이스 = 드리프트 · 엔터 = 아이템
  const typing = e => { const t = e.target; return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable); };
  class KartBoardView {
    constructor(canvas, opts = {}) {
      this.canvas = canvas; this.ctx = canvas.getContext("2d"); this.opts = opts;
      if (opts.interactive) { this._oldRadius = canvas.style.borderRadius; canvas.style.borderRadius = "28px"; }   // [추가] 화면 모서리를 둥글게
      this.state = { mini: false, map: 0, seats: [], me: -1, driver: false, startAt: 0, remote: {}, fx: {}, fin: {}, over: false, names: [], theme: null };
      this.karts = {}; this.ghost = {}; this.keys = {}; this.touch = {}; this.boxGone = {}; this.parts = []; this.skids = []; this.skLast = {}; this.seenFx = new Set(); this.done = new Set(); this.msgs = [];
      this.lastPub = 0; this.lastT = 0; this.raf = 0; this.camYaw = null;
      this._ro = new ResizeObserver(() => this.draw()); this._ro.observe(canvas);
      if (opts.interactive) {
        window.__kartView = this;   // (점검용)
        this._kd = e => { const k = KEYMAP[e.code]; if (!k || typing(e) || !this.playing()) return; e.preventDefault(); if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) document.activeElement.blur();   // 버튼이 눌리지 않게
         if (e.repeat && (k === "I" || k === "G")) return; if (k === "I" && !this.keys.I) this.useItem(this.myKart()); if (k === "G") { this.emote(); return; } this.keys[k] = true; };
        this._ku = e => { const k = KEYMAP[e.code]; if (!k) return; this.keys[k] = false; if (!typing(e) && this.playing()) e.preventDefault(); };
        window.addEventListener("keydown", this._kd); window.addEventListener("keyup", this._ku);
        this._pd = e => this.onPointer(e, true); this._pu = e => this.onPointer(e, false);
        canvas.addEventListener("pointerdown", this._pd); window.addEventListener("pointerup", this._pu); window.addEventListener("pointercancel", this._pu);
        canvas.style.touchAction = "none";
        // [수정] 다른 창으로 갔다 오면 눌린 키가 그대로 남아 계속 꺾이던 문제
        this._blur = () => { this.keys = {}; this.touch = {}; };
        window.addEventListener("blur", this._blur); document.addEventListener("visibilitychange", this._blur);
      }
      this.draw();
    }
    destroy() {
      this.dead = true; this.looping = false; cancelAnimationFrame(this.raf);
      if (this.opts.interactive) this.canvas.style.borderRadius = this._oldRadius || ""; this._ro && this._ro.disconnect();
      if (this._blur) { window.removeEventListener("blur", this._blur); document.removeEventListener("visibilitychange", this._blur); }
      if (this._kd) { window.removeEventListener("keydown", this._kd); window.removeEventListener("keyup", this._ku); this.canvas.removeEventListener("pointerdown", this._pd); window.removeEventListener("pointerup", this._pu); window.removeEventListener("pointercancel", this._pu); }
    }
    get busy() { return false; }
    get T() { return track(this.state.map || 0); }
    now() { return this.opts.now ? this.opts.now() : Date.now(); }
    // [추가 12-16] 🧤 장갑 감정 표현 — 10초에 한 번 · 골인할 때는 자동으로
    myGlove() { const s = this.state; return s.me >= 0 ? ((s.looks || [])[s.me] || {}).gl || null : null; }
    emoteLeft() { return Math.max(0, 10000 - (performance.now() - (this.emoLast || -1e9))); }
    emote(force) {
      const s = this.state; if (s.me < 0 || !this.myGlove() || s.mini) return;
      if (!force && this.emoteLeft() > 0) { if (!this.emoWarn || performance.now() - this.emoWarn > 900) { this.emoWarn = performance.now(); this.msgs.push({ text: `🧤 ${Math.ceil(this.emoteLeft() / 1000)}초 뒤에 다시 쓸 수 있어요`, t0: performance.now(), small: true }); } return; }
      this.emoLast = performance.now(); (this.emo || (this.emo = {}))[s.me] = performance.now();
      this.opts.onFx && this.opts.onFx({ t: "emo", by: s.me, at: this.now() });
    }
    playing() { const s = this.state; return !s.mini && s.me >= 0 && !s.over && this.karts[s.me] && this.karts[s.me].fin == null; }
    myKart() { return this.karts[this.state.me]; }
    set(next) {
      const s = this.state, oldMap = s.map, oldGid = s.gid; Object.assign(s, next || {});
      // [수정] 새 경기로 바뀌면 지난 경기의 위치 · 아이템 기록을 버려요 — 예전엔 지난 경기에서 완주한 기록(3바퀴 · 완주 시간)으로
      //        새 카트를 만들어서, 출발하자마자 '1등으로 완주'가 되는 학생이 있었어요
      if (s.gid && s.gid !== oldGid) { if (!next || !("remote" in next)) s.remote = {}; if (!next || !("fx" in next)) s.fx = {}; }
      if (s.map !== oldMap || (s.gid && s.gid !== oldGid)) { this.karts = {}; this.ghost = {}; this.boxGone = {}; this.done = new Set(); this.seenFx = new Set(); this.msgs = []; this.parts = []; this.skids = []; this.skLast = {}; this.camYaw = null; }
      if (s.mini) { this.draw(); return; }
      const T = this.T, mine = [];
      if (s.me >= 0) mine.push(s.me);
      if (s.driver) (s.seats || []).forEach((u, i) => { if (String(u).startsWith("ai:")) mine.push(i); });
      // [수정] 출발 전에는 인원이 바뀌어도(대기방에서 친구가 들어옴) 늘 같은 출발선 자리로 다시 세워요
      if (s.startAt && this.now() < s.startAt) for (const i of mine) { const k = this.karts[i]; if (k && !k.lap && Math.abs(k.v) < 1) { const g = gridPos(T, i, (s.seats || []).length), ga = g.a; Object.assign(k, { x: g.x, y: g.y, a: ga, m: ga, i: g.i }); } }
      for (const i of mine) if (!this.karts[i]) {
        const pub = (s.remote || {})[i], k = newKart(T, i, (s.seats || []).length);
        if (pub && pub.x != null && s.startAt && this.now() >= s.startAt && (pub.t || 0) >= s.startAt - 1000)   // 이번 경기에서 올린 위치만 이어받아요 Object.assign(k, { x: pub.x, y: pub.y, a: (pub.a || 0) / 100, m: (pub.a || 0) / 100, v: pub.v || 0, lap: pub.l || 0, i: pub.i != null ? pub.i : k.i, cp: pub.c || 0, fin: pub.f != null ? pub.f : null, item: pub.it || null });
        k.st = kartDef(((s.looks || [])[i] || {}).k).st;
        if (String((s.seats || [])[i]).startsWith("ai:")) { k.ai = String(s.seats[i]).split(":")[1] || "normal"; k.lane = [-40, 30, -10, 45][i % 4]; }
        this.karts[i] = k;
      }
      for (const i of Object.keys(this.karts)) if (!mine.includes(+i)) delete this.karts[i]; else this.karts[i].st = kartDef(((s.looks || [])[i] || {}).k).st;
      for (const [i, p] of Object.entries(s.remote || {})) {
        if (this.karts[i] || !p) continue;
        const gh = this.ghost[i] || (this.ghost[i] = { x: p.x, y: p.y, a: (p.a || 0) / 100 });
        if (gh.tx !== p.x || gh.ty !== p.y || gh.t !== (p.t || 0)) gh.rx = performance.now();   // [추가 12-15] 받은 시각 (앞으로 예측용)
        Object.assign(gh, { tx: p.x, ty: p.y, ta: (p.a || 0) / 100, tm: p.m != null ? p.m / 100 : (p.a || 0) / 100, v: p.v || 0, lap: p.l || 0, i: p.i || 0, fin: p.f, e: p.e || 0, t: p.t || 0 });
      }
      this.handleFx(); this.loop();
    }
    // ---- 입력 ----
    btnRects() {
      const W = this.W || 1, H = this.H || 1, u = Math.min(W, H) / 100;
      // [변경] 둥근 버튼: ◀ ▶ 드리프트 · 아이템은 동그라미, 브레이크는 알약 모양
      return { L: { x: 2 * u, y: H - 21 * u, w: 17 * u, h: 17 * u, o: 1 }, R: { x: 20.5 * u, y: H - 21 * u, w: 17 * u, h: 17 * u, o: 1 }, B: { x: 38.4 * u, y: H - 11.8 * u, w: 14.3 * u, h: 8.8 * u },   /* [변경 12-14] 브레이크 버튼 10% 크게 */
        D: { x: W - 37.5 * u, y: H - 21 * u, w: 17 * u, h: 17 * u, o: 1 }, I: { x: W - 19 * u, y: H - 21 * u, w: 17 * u, h: 17 * u, o: 1 },
        ...(this.myGlove() ? { G: { x: W - 17 * u, y: H - 36.5 * u, w: 13 * u, h: 13 * u, o: 1 } } : {}) };   // [추가 12-16] 🧤 감정 표현 버튼 (속도 옆 · 아이템 위)
    }
    onPointer(e, down) {
      if (!down) { for (const k of Object.keys(this.touch)) if (this.touch[k] === e.pointerId) delete this.touch[k]; return; }
      if (!this.playing()) return;
      const r = this.canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * this.W, y = (e.clientY - r.top) / r.height * this.H;
      for (const [k, b] of Object.entries(this.btnRects())) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { if (k === "G") { this.emote(); e.preventDefault(); return; } this.touch[k] = e.pointerId; if (k === "I") this.useItem(this.myKart()); e.preventDefault(); return; }
    }
    myInput() { const k = this.keys, t = this.touch; return { steer: ((k.R || t.R != null) ? 1 : 0) - ((k.L || t.L != null) ? 1 : 0), brake: !!(k.B || t.B != null), fwd: !!k.F, drift: !!(k.D || t.D != null) }; }
    // ---- 순위 · 아이템 ----
    order() {
      const s = this.state, N = this.T.N, all = [];
      (s.seats || []).forEach((u, i) => { const k = this.karts[i] || this.ghost[i]; if (!k) return; const f = (s.fin || {})[i] != null ? s.fin[i] : k.fin; all.push({ i, p: f != null ? 1e9 - f : (k.lap === 0 ? k.i - N : (k.lap - 1) * N + k.i) }); });
      return all.sort((a, b) => b.p - a.p).map(o => o.i);
    }
    useItem(k) {
      if (!k || !k.item || k.spinT > 0 || this.now() < this.state.startAt) return;
      const it = k.item; k.item = null;
      if (it === "boost") k.boostT = 1.6;
      else if (it === "boost3" || it === "boost2") { k.boostT = 1.3; k.item = it === "boost3" ? "boost2" : "boost"; k.gotItem = performance.now(); }   // 한 번 쓰면 다음 부스터가 남아요
      else if (it === "magnet") { const ord = this.order(), r = ord.indexOf(k.seat); k.magT = 3; k.magTo = r > 0 ? ord[r - 1] : -1; if (k.magTo < 0) k.boostT = 1; }
      else if (it === "shield") k.shieldT = 6;
      else if (it === "ystar") { k.starT = YSTAR_T; k.spinT = 0; k.zapT = 0; }
      else if (it === "banana") this.opts.onFx && this.opts.onFx({ t: "ban", x: Math.round(k.x - Math.cos(k.a) * 44), y: Math.round(k.y - Math.sin(k.a) * 44), by: k.seat, at: this.now() });
      else if (it === "missile") { const ord = this.order(), r = ord.indexOf(k.seat), to = r > 0 ? ord[r - 1] : -1; if (to >= 0) this.opts.onFx && this.opts.onFx({ t: "mis", by: k.seat, to, at: this.now() }); else k.boostT = .8; }
      else if (it === "zap") this.opts.onFx && this.opts.onFx({ t: "zap", by: k.seat, at: this.now() });
      this.toast(k.seat, `${ITEMS[it].icon} ${ITEMS[it].name}!`);
    }
    bombAt(b, t) {   // [추가 12-14] 💣 폭탄 위치 — 모두 같은 시계(경기 시간)로 계산해서 누구 화면에서나 같은 곳에 있어요
      const T = this.T, P = b[2] * 1000, ph = ((t % (2 * P)) + 2 * P) % (2 * P) / P, u = ph < 1 ? ph : 2 - ph;
      const i = T.wrap(Math.round((b[0] + b[1] * u) * T.N)), p = T.PTS[i], tg = T.TAN[i], lat = Math.sin(t / 700 + b[0] * 40) * (T.half || HALF) * .55;
      return { x: p[0] - tg[1] * lat, y: p[1] + tg[0] * lat, roll: (t / 90) * (ph < 1 ? 1 : -1), a: T.ANG[i] };
    }
    bombHit(k) {
      const T = this.T; if (!T.bombs || k.fin != null || k.spinT > 0) return;
      const t = this.now(); if (t < (this.state.startAt || 0)) return;
      for (const b of T.bombs) { const q = this.bombAt(b, t); if ((k.x - q.x) ** 2 + (k.y - q.y) ** 2 < (22 + R_KART) ** 2 && !(k.bombCd > t)) {
        k.bombCd = t + 1600; this.hit(k, "bomb");
        for (let j = 0; j < 14; j++) { const a = j / 14 * 6.28; this.parts.push({ x: q.x, y: q.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, t: performance.now(), c: j % 2 ? "#ffcf3a" : "#ff5a1f", sp: 1 }); }
        break; } }
    }
    hit(k, kind) {
      if (k.fin != null) return;
      if (k.starT > 0) return;   // ⭐ 엽스타: 아무것도 안 맞아요
      if (k.shieldT > 0) { k.shieldT = 0; this.toast(k.seat, "🛡️ 막았어요!"); return; }
      if (kind === "zap") { k.zapT = 2.6; this.toast(k.seat, "⚡ 번개를 맞았어요!"); return; }
      k.spinT = k.spinDur = kind === "mis" || kind === "bomb" ? 1.1 : .85; k.boostT = 0; k.drifting = false;
      this.toast(k.seat, kind === "star" ? "⭐ 엽스타에 부딪혔어요!" : kind === "bomb" ? "💣 굴러온 폭탄에 맞았어요!" : kind === "mis" ? "🚀 미사일에 맞았어요!" : "🍌 미끄덩!");
    }
    toast(seat, text) { if (seat === this.state.me) this.msgs.push({ text, t0: performance.now() }); }
    handleFx() {
      const fx = this.state.fx || {}, now = this.now();
      for (const [key, f] of Object.entries(fx)) if (f && f.t === "emo" && !this.seenFx.has(key)) { this.seenFx.add(key); const ag = now - f.at; if (ag < 2600 && f.by !== this.state.me) (this.emo || (this.emo = {}))[f.by] = performance.now() - Math.max(0, ag); }   // [추가 12-16] 🧤 친구 감정 표현
      for (const [key, f] of Object.entries(fx)) if (f && f.t === "zap" && !this.seenFx.has(key)) { this.seenFx.add(key); if (now - f.at < 4000) for (const k of Object.values(this.karts)) if (k.seat !== f.by) this.hit(k, "zap"); }
    }
    fxTick() {
      const fx = this.state.fx || {}, now = this.now();
      for (const [key, f] of Object.entries(fx)) {
        if (!f || this.done.has(key)) continue;
        if (f.t === "mis" && now >= f.at + 1000) { const k = this.karts[f.to]; this.done.add(key); if (k && now - f.at < 5000) this.hit(k, "mis"); }
        else if (f.t === "ban" && !f.hit) for (const k of Object.values(this.karts)) {
          if (k.fin != null) continue;
          if ((k.x - f.x) ** 2 + (k.y - f.y) ** 2 < 30 * 30 && !(f.by === k.seat && now - f.at < 700)) { this.done.add(key); this.hit(k, "ban"); this.opts.onFxHit && this.opts.onFxHit(key, k.seat); break; }
        }
      }
    }
    starBump() {   // [추가 12-21] ⭐ 엽스타 카트에 닿으면 빙글 (내 컴퓨터의 카트만 검사 — 상대 화면에서도 똑같이 검사해요)
      const all = []; (this.state.seats || []).forEach((u, i) => { const own = this.karts[i], k = own || this.ghost[i]; if (k) all.push({ k, star: own ? k.starT > 0 : !!((k.e || 0) & 64) }); });
      if (!all.some(o => o.star)) return; const t = performance.now();
      for (const k of Object.values(this.karts)) { if (k.fin != null || k.starT > 0 || (k.starCd || 0) > t) continue;
        for (const o of all) if (o.star && o.k !== k && (o.k.x - k.x) ** 2 + (o.k.y - k.y) ** 2 < 46 * 46) { k.starCd = t + 1500; k.shieldT = 0; this.hit(k, "star"); break; } }
    }
    tick(dt) {
      try { this.starBump(); } catch (err) {}
      const s = this.state, T = this.T, N = T.N, now = this.now(), started = s.startAt > 0 && now >= s.startAt, ord = this.order();
      for (const k of Object.values(this.karts)) {
        let inp;
        if (k.fin != null && (k.st || {}).rev) { k.v *= Math.pow(.15, dt); k.x += Math.cos(k.m) * k.v * dt; k.y += Math.sin(k.m) * k.v * dt; continue; }   // 📦 카트라넵은 골인하면 천천히 멈춰요
        if (k.fin != null) inp = aiInput(T, k, "easy");
        else if (k.ai) {
          const lead = ord[0], lk = this.karts[lead] || this.ghost[lead], gap = lk ? (lk.lap * N + lk.i) - (k.lap * N + k.i) : 0;
          inp = aiInput(T, k, k.ai, gap > N * .15 ? 1.06 : gap < -N * .1 ? .95 : 1);
          if (k.item && started) { const [a, b] = (AI_CFG[k.ai] || AI_CFG.normal).item; if (!k.nextItemAt) k.nextItemAt = performance.now() + (a + Math.random() * (b - a)) * 1000; else if (performance.now() > k.nextItemAt) { this.useItem(k); k.nextItemAt = 0; } }
        } else { inp = this.myInput(); k.bonus = 1; if (s.ta) inp = Object.assign({}, inp, { brake: false, fwd: false }); }   // [추가 12-17] ⏱ 타임 어택: 브레이크 없음
        if (!started) {   // [변경 12-16] 🚦 출발 전에는 매 순간 정해진 출발 자리로 되돌려요 → 누구도 앞에서 출발할 수 없어요
          const g = gridPos(T, k.seat, (s.seats || []).length), ga = g.a; Object.assign(k, { x: g.x, y: g.y, a: ga, m: ga, i: g.i, v: 0, lap: 0, cp: 0, gauge: 0, boostT: 0, spinT: 0, driftT: 0, drifting: false, fin: null }); continue; }
        step(T, k, inp, dt);
        if (T.bombs) this.bombHit(k);   // [추가 12-14] 💣
        if (k.magT > 0 && k.magTo >= 0) {   // 🧲 자석: 앞 카트 쪽으로 부드럽게 끌려가요
          const o = this.karts[k.magTo] || this.ghost[k.magTo];
          if (o) { const dx = o.x - k.x, dy = o.y - k.y, d = Math.hypot(dx, dy), da = angDiff(Math.atan2(dy, dx), k.a);
            if (d > 70 && d < 1700 && Math.abs(da) < 1.2) { const pull = Math.min(1, dt * 2.2) * .5; k.a += da * pull; k.m += angDiff(Math.atan2(dy, dx), k.m) * pull; k.v = Math.min(k.v + 260 * dt, MAXV * 1.25); }
            else if (d <= 70) k.magT = 0; }
        }
        this.skid(k, !k.grass && k.v > 150 && (k.drifting || k.spinT > 0 || (inp && inp.brake && k.v > 260)));   // [추가] 타이어 자국
        if (k.boostT > 0 && Math.random() < .5) for (let q = 0; q < 1; q++) this.parts.push({ x: k.x - Math.cos(k.a) * 36 + (Math.random() - .5) * 12, y: k.y - Math.sin(k.a) * 36 + (Math.random() - .5) * 12, vx: -Math.cos(k.a) * (80 + Math.random() * 90) + (Math.random() - .5) * 60, vy: -Math.sin(k.a) * (80 + Math.random() * 90) + (Math.random() - .5) * 60, t: performance.now(), c: Math.random() < .5 ? "#ffcf3a" : "#ff5a1f", sp: 1 });   // [추가 12-14] 🔥 부스터 불티
        if ((k.drifting || k.grass) && k.v > 120 && Math.random() < (k.grass ? .6 : .7)) this.parts.push({ x: k.x - Math.cos(k.a) * 22 + (Math.random() - .5) * 20, y: k.y - Math.sin(k.a) * 22 + (Math.random() - .5) * 20, z: 4, t: performance.now(), c: k.grass ? "#8fbf5a" : k.gauge > 70 ? "#8fdcff" : "#ffffff", g: k.grass });
        if (this.parts.length > 110) this.parts.splice(0, this.parts.length - 110);
        if (!s.noItems) for (const b of T.boxes) {   // [추가 12-17] ⏱ 타임 어택은 아이템 상자 없음
          if (this.boxGone[b.id] && performance.now() - this.boxGone[b.id] < 2500) continue;
          if ((k.x - b.x) ** 2 + (k.y - b.y) ** 2 < 36 * 36) { this.boxGone[b.id] = performance.now(); if (!k.item && k.fin == null) { const r = ord.indexOf(k.seat), n = Math.max(1, ord.length - 1); k.item = rollItem(Math.max(0, r) / n); k.gotItem = performance.now(); if (k.seat === s.me) this.msgs.push({ text: `${ITEMS[k.item].icon} ${ITEMS[k.item].name} 획득!`, t0: performance.now(), small: true }); } }
        }
        for (const o of Object.values(this.karts).concat(Object.values(this.ghost))) {
          if (o === k) continue; const dx = k.x - o.x, dy = k.y - o.y, d = Math.hypot(dx, dy);
          if (d > 0 && d < R_KART * 2) { const push = (R_KART * 2 - d) * .6; k.x += dx / d * push; k.y += dy / d * push; k.v *= .985; }
        }
        if (k.lap > (s.laps || LAPS) && k.fin == null && now - s.startAt < (s.laps || LAPS) * 8000) k.lap = s.laps || LAPS;   // [추가] 말이 안 되게 빠른 완주는 무시
        if (k.lap > (s.laps || LAPS) && k.fin == null) { k.fin = Math.max(1, now - s.startAt); this.opts.onFinish && this.opts.onFinish(k.seat, k.fin); if (k.seat === s.me) { this.msgs.push({ text: "🏁 FINISH!", t0: performance.now(), big: true }); this.emote(true); } }   // [추가 12-16] 🧤 골인하면 장갑이 떠요
        if (k.seat === s.me && k.lap === (s.laps || LAPS) && k.lapAt && !k.lastLapShown) { k.lastLapShown = true; this.msgs.push({ text: "🏁 마지막 바퀴!", t0: performance.now() }); }
      }
      this.fxTick();
      for (const [gi, g] of Object.entries(this.ghost)) if (g.tx != null) this.skid(g, ((g.e || 0) & 1) && (g.v || 0) > 150, 'g' + gi);
      // [변경 12-15] 끊김 줄이기: 다른 친구 카트는 0.1초마다 위치가 와요 → 받은 위치에서 속도 · 방향으로 조금 앞을 예측해서 부드럽게 따라가요 (예전: 받은 곳으로만 끌려가서 툭툭 끊겨 보였어요)
      const gnow = performance.now();
      if (!started) for (const [gi, g] of Object.entries(this.ghost)) { const gp = gridPos(T, +gi, (s.seats || []).length), ga = gp.a; Object.assign(g, { x: gp.x, y: gp.y, a: ga, tx: gp.x, ty: gp.y, ta: ga, tm: ga, v: 0, lap: 0, i: gp.i }); }   // [추가 12-16] 친구 카트도 출발 전엔 출발 자리에 보여요
      for (const g of Object.values(this.ghost)) { if (g.tx == null || !started) continue;
        const age = g.fin != null ? 0 : Math.min(.3, Math.max(0, (gnow - (g.rx || gnow)) / 1000)), px = g.tx + Math.cos(g.tm) * (g.v || 0) * age, py = g.ty + Math.sin(g.tm) * (g.v || 0) * age;
        const f = Math.min(1, dt * 14); g.x += (px - g.x) * f; g.y += (py - g.y) * f; g.a += angDiff(g.ta, g.a) * f; if (Math.hypot(px - g.x, py - g.y) > 400) { g.x = px; g.y = py; } }
      if (this.opts.onPub && performance.now() - this.lastPub > 100 && Object.keys(this.karts).length && s.startAt) {
        this.lastPub = performance.now(); const out = {};
        for (const k of Object.values(this.karts)) out[k.seat] = { x: Math.round(k.x), y: Math.round(k.y), a: Math.round(k.a * 100), m: Math.round(k.m * 100), v: Math.round(k.v), l: k.lap, i: k.i, c: k.cp, f: k.fin, it: k.item || null, e: (k.drifting ? 1 : 0) | (k.boostT > 0 ? 2 : 0) | (k.spinT > 0 ? 4 : 0) | (k.shieldT > 0 ? 8 : 0) | (k.zapT > 0 ? 16 : 0) | (k.magT > 0 ? 32 : 0) | (k.starT > 0 ? 64 : 0), t: now };
        this.opts.onPub(out);
      }
    }
    skid(k, on, key) {   // 뒷바퀴 두 개 자리에 짧은 선을 쌓아요 (최대 700개 · 오래된 것부터 사라져요)
      const c = Math.cos(k.a), sn = Math.sin(k.a), pts = [-17, 17].map(o => [k.x - c * 15 - sn * o, k.y - sn * 15 + c * o]), id = key || k.seat;
      const last = this.skLast[id];
      if (on && last) for (let w = 0; w < 2; w++) { const [x0, y0] = last[w], [x1, y1] = pts[w]; if (Math.hypot(x1 - x0, y1 - y0) < 60) this.skids.push([x0, y0, x1, y1, performance.now()]); }
      this.skLast[id] = on ? pts : null;
      if (this.skids.length > 700) this.skids.splice(0, this.skids.length - 700);
    }
    loop() {   // [수정] 그리기 반복은 항상 딱 하나만 (예전에는 경기 중 업데이트가 올 때마다 반복이 늘어나 점점 끊겼어요)
      if (this.dead || this.state.mini) return;
      if (this.state.stop) { if (!this.looping) this.draw(); return; }
      if (this.looping) return;
      this.looping = true;
      const fr = () => {
        if (this.dead || this.state.mini || this.state.stop) { this.looping = false; this.raf = 0; return; }
        const t = performance.now(), raw = (t - (this.lastT || t)) / 1000, dt = Math.min(.05, raw); this.lastT = t;
        // [추가 12-15] 끊김 줄이기: 느린 컴퓨터면 그림 해상도를 자동으로 낮춰요 (1 → .85 → .7 → .6). 화면 크기는 그대로, 조금 덜 선명해질 뿐이에요
        if (this.qMap !== this.state.map) { this.qMap = this.state.map; this.fN = -90; this.fEma = null; }   // [고침 12-18] 맵을 새로 그리는 동안의 느린 프레임은 세지 않아요 (예전엔 그 때문에 화질이 괜히 계속 낮아졌어요)
        if (raw > 0 && raw < .5 && !document.hidden) { this.fN = (this.fN || 0) + 1; if (this.fN > 0) this.fEma = this.fEma == null ? raw : this.fEma * .95 + raw * .05;
          if (this.fN > 120 && this.fEma > .024 && (this.q || 1) > .6) { this.q = Math.max(.6, Math.round(((this.q || 1) - .15) * 100) / 100); this.fN = 0; this.fEma = null; }
          else if (this.fN > 360 && this.fEma < .0185 && (this.q || 1) < 1) { this.q = Math.min(1, Math.round(((this.q || 1) + .15) * 100) / 100); this.fN = 0; this.fEma = null; } }   // 다시 빨라지면 화질도 되돌려요
        try { this.tick(dt); this.draw(); } catch (err) { console.error(err); }
        this.raf = requestAnimationFrame(fr);
      };
      this.raf = requestAnimationFrame(fr);
    }
    // ---- 그리기 ----
    draw() {
      const { canvas, ctx, state: s } = this, T = this.T;
      const dpr = this.q || 1;   // [변경] 렉 줄이기: 화면 해상도 1배 · [12-15] 느린 컴퓨터는 자동으로 더 낮춰요
      const W = Math.min(900, Math.max(160, Math.round((canvas.clientWidth || 320) * dpr))), H = W;   // 다른 게임처럼 정사각형
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      this.W = W; this.H = H;
      const night = s.theme === "victory", pnow = performance.now();
      if (s.mini) { this.drawMini(ctx, W, H, T); return; }
      let focus = this.myKart();
      if (!focus) { const i = this.order()[0]; focus = this.karts[i] || this.ghost[i]; }
      if (!focus) { const g = gridPos(T, 0); focus = { x: g.x, y: g.y, a: g.a, m: g.a, v: 0 }; }
      const yawT = focus.a;   // [변경] 맞아서 도는 동안에도 화면(맵)은 돌지 않아요
      const cdt = Math.min(.1, (pnow - (this.camT || pnow)) / 1000); this.camT = pnow;
      if (this.camYaw == null) this.camYaw = yawT; else this.camYaw += angDiff(yawT, this.camYaw) * (1 - Math.exp(-cdt * 3.6));   // 시간 기준으로 부드럽게
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.drawTop(ctx, W, H, T, focus, night, pnow); if (T.id === "snowday" || T.id === "snowday_h") snowFall(ctx, W, H, pnow); this.hud(ctx, W, H, T, pnow);   // 하늘에서 보는 2D 화면
    }
    drawMini(ctx, W, H, T) {   // 게임 고르기 카드용 그림 (위에서 본 맵 + 카트)
      const tm = topMap(T), z = W / 700, fx = 3300, fy = 950;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = T.th.ground[0]; ctx.fillRect(0, 0, W, H);
      ctx.setTransform(z, 0, 0, z, W / 2 - fx * z, H / 2 - fy * z);
      blitTM(ctx, tm, 0, 0, tm.width, tm.height);
      [[3400, 820, -1.55], [3330, 980, -1.6], [3010, 760, 1.6], [3400, 1150, -1.55]].forEach(([x, y, a], i) => kartTop(ctx, { x, y, a }, { c: (i * 3 + 1) % CHARS.length, k: KARTS[i % 5].id }));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    drawTop(ctx, W, H, T, focus, night, pnow) {
      const s = this.state, tm = topMap(T), now = this.now();
      // 카메라: 내 카트가 늘 위쪽을 보게 돌려요 · 앞을 더 넓게 · 빠를수록 살짝 멀리
      const span = 760 + Math.min(1, (focus.v || 0) / MAXV) * 120, z = W / span;
      const yaw = this.camYaw, rot = -yaw - Math.PI / 2;
      const cx = W / 2, cy = H * .66;
      let fx = focus.x, fy = focus.y; if (focus.bump && pnow - focus.bump < 200) { fx += (Math.random() - .5) * 8; fy += (Math.random() - .5) * 8; }
      ctx.fillStyle = T.th.ground[0]; ctx.fillRect(0, 0, W, H);
      const cs = Math.cos(rot) * z, sn = Math.sin(rot) * z;
      ctx.setTransform(cs, sn, -sn, cs, cx - (cs * fx - sn * fy), cy - (sn * fx + cs * fy));   // 월드 → 화면
      // 땅: 화면을 덮는 만큼만 잘라서 붙여요
      const R = Math.hypot(W, H) / z * .75 + 40, sx = Math.max(0, (fx - R) * TM_S), sy = Math.max(0, (fy - R) * TM_S), ex = Math.min(tm.width, (fx + R) * TM_S), ey = Math.min(tm.height, (fy + R) * TM_S);
      if (ex > sx && ey > sy) blitTM(ctx, tm, sx, sy, ex, ey);
      const near = (x, y, m = 0) => Math.abs(x - fx) < R + m && Math.abs(y - fy) < R + m;
      if (this.skids.length) {   // 타이어 자국 (점점 옅어져요)
        ctx.lineCap = "round"; ctx.lineWidth = 7;
        const bk = [];   // 옅기별로 묶어서 한 번에 그려요 (빠르게)
        for (const [x0, y0, x1, y1, t] of this.skids) { if (!near(x1, y1)) continue; const q = Math.floor((pnow - t) / 5000); if (q >= 8) continue; (bk[q] || (bk[q] = new Path2D())).moveTo(x0, y0); bk[q].lineTo(x1, y1); }
        bk.forEach((q, j) => { if (q) { ctx.strokeStyle = `rgba(20,20,22,${(.3 - j * .036).toFixed(3)})`; ctx.stroke(q); } });
      }
      // 아이템 상자
      if (!s.noItems) T.boxes.forEach((b, bj) => { if (this.boxGone[b.id] && pnow - this.boxGone[b.id] < 2500) return; if (!near(b.x, b.y)) return;
        const spin = pnow / 600 + bj; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(spin); const h = (pnow / 8 + bj * 40) % 360;
        ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.fillRect(-12, -10, 28, 28); ctx.fillStyle = `hsl(${h},85%,62%)`; ctx.fillRect(-15, -15, 30, 30); ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.strokeRect(-15, -15, 30, 30);
        ctx.rotate(-spin - rot); ctx.fillStyle = "#fff"; ctx.font = `900 20px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("?", 0, 1); ctx.restore(); });
      // 바나나 · 미사일
      for (const [key, f] of Object.entries(s.fx || {})) {
        if (!f) continue;
        if (f.t === "ban" && !f.hit && !this.done.has(key) && now - f.at < 60000 && near(f.x, f.y)) { ctx.save(); ctx.translate(f.x, f.y); ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(3, 4, 13, 8, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#ffd83a"; ctx.strokeStyle = "#a16207"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -6, 13, .25 * Math.PI, .95 * Math.PI); ctx.arc(-1, -12, 15, .9 * Math.PI, .3 * Math.PI, true); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
        if (f.t === "mis") { const u = (now - f.at) / 1000; if (u < 0 || u > 1) continue; const a = this.karts[f.by] || this.ghost[f.by], b = this.karts[f.to] || this.ghost[f.to]; if (!a || !b) continue; const x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u;
          ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x)); ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.ellipse(0, 0, 16, 6, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#fff"; ctx.fillRect(-4, -6, 3, 12); ctx.fillStyle = "#ffb020"; ctx.beginPath(); ctx.moveTo(-15, -4); ctx.lineTo(-28 - Math.random() * 8, 0); ctx.lineTo(-15, 4); ctx.fill(); ctx.restore(); }
      }
      // 연기 · 불꽃
      for (const p of this.parts) { const age = (pnow - p.t) / 500; if (age > 1 || !near(p.x, p.y)) continue; if (p.sp) { ctx.globalAlpha = 1 - age; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x + p.vx * age * .5, p.y + p.vy * age * .5, 5 * (1 - age) + 1.5, 0, 7); ctx.fill(); continue; } ctx.globalAlpha = (1 - age) * .55; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 6 + age * 14, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1; if (this.parts.length && pnow - this.parts[0].t >= 500) this.parts = this.parts.filter(p => pnow - p.t < 500);
      for (const o of T.obstacles || []) { if (!near(o.x, o.y, 120)) continue; ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(o.x + 10, o.y + 12, o.r * 1.3, o.r * 1.1, 0, 0, 7); ctx.fill(); ctx.fillStyle = o.kind === "pillar" ? "#d9d3c4" : o.kind === "rock" ? "rgba(0,0,0,.18)" : "#6b7280"; ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 7); ctx.fill(); }
      if (T.monument && near(T.monument.x, T.monument.y, 200)) { const m = T.monument; ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.arc(m.x + 8, m.y + 10, 96, 0, 7); ctx.fill(); ctx.fillStyle = "#e9e3d5"; ctx.beginPath(); ctx.arc(m.x, m.y, 92, 0, 7); ctx.fill(); ctx.strokeStyle = "#c8bfa9"; ctx.lineWidth = 6; ctx.stroke(); ctx.fillStyle = "#d8d0bd"; ctx.beginPath(); ctx.arc(m.x, m.y, 58, 0, 7); ctx.fill(); }   // [추가 12-14] 우물 가운데 돌섬
      if (T.bombs) { const bt = this.now(); for (const b of T.bombs) { const q = this.bombAt(b, bt); if (near(q.x, q.y, 80)) drawBomb(ctx, q.x, q.y, q.roll, pnow); } }   // [추가 12-14] 💣
      // 카트 (내 카트는 맨 위에)
      const order = (s.seats || []).map((u, i) => i).sort((a, b) => (a === s.me) - (b === s.me));
      for (const i of order) {
        const own = this.karts[i], k = own || this.ghost[i]; if (!k || !near(k.x, k.y, 60)) continue;
        const e = own ? 0 : (k.e || 0);
        const spin = own ? (k.spinT > 0 ? (1 - k.spinT / (k.spinDur || 1)) * Math.PI * 2 : 0) : (e & 4 ? (pnow / 850 % 1) * Math.PI * 2 : 0);
        if (own ? k.magT > 0 : e & 32) {   // 🧲 자석 효과
          const o = own && k.magTo >= 0 ? (this.karts[k.magTo] || this.ghost[k.magTo]) : null;
          ctx.save(); ctx.lineWidth = 5; ctx.setLineDash([12, 10]); ctx.lineDashOffset = -pnow / 20;
          if (o) { ctx.strokeStyle = "rgba(239,68,68,.75)"; ctx.beginPath(); ctx.moveTo(k.x, k.y); ctx.lineTo(o.x, o.y); ctx.stroke(); }
          ctx.setLineDash([]); ctx.strokeStyle = "rgba(59,130,246,.8)"; ctx.lineWidth = 4; const rr = 40 + Math.sin(pnow / 90) * 5; ctx.beginPath(); ctx.arc(k.x, k.y, rr, 0, 7); ctx.stroke(); ctx.restore();
        }
        const starOn = own ? k.starT > 0 : !!(e & 64), starLeft = own ? k.starT : 9;
        if (starOn) starHalo(ctx, k, pnow, starLeft);
        kartTop(ctx, k, (s.looks || [])[i] || { c: (i * 3 + 1) % CHARS.length, k: KARTS[i % 5].id }, { steer: own ? k.sw || 0 : 0, spin, boost: own ? k.boostT > 0 : !!(e & 2), shield: own ? k.shieldT > 0 : !!(e & 8), zapped: own ? k.zapT > 0 : !!(e & 16) });
        if (starOn) starTint(ctx, k, pnow, spin);
      }
      // 이름표 (화면 기준으로 똑바로)
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (const [ox, oy, kind, fl] of T.decor || []) {   // 숲 친구들
        const dx = ox - fx, dy = oy - fy, px = cx + cs * dx - sn * dy, py = cy + sn * dx + cs * dy; if (px < -150 || px > W + 150 || py < -40 || py > H + 200) continue;
        drawCreature(ctx, kind, px, py, z * 3, pnow, fl || 1);
      }
      if (T.monument) { const m = T.monument, dx = m.x - fx, dy = m.y - fy, px = cx + cs * dx - sn * dy, py = cy + sn * dx + cs * dy; if (px > -300 && px < W + 300 && py > -40 && py < H + 400) drawGuardian(ctx, px, py + 30 * z, z * 1.1, pnow, m.name); }   // [추가 12-14] 🤖
      for (const o of T.obstacles || []) {   // 동상은 화면에 똑바로 서 있게
        const dx = o.x - fx, dy = o.y - fy, px = cx + cs * dx - sn * dy, py = cy + sn * dx + cs * dy; if (px < -200 || px > W + 200 || py < -60 || py > H + 300) continue;
        if (o.kind === "pillar") drawPillar(ctx, px, py + o.r * z * .5, z, o.i); else if (o.kind === "rock") drawRock(ctx, px, py + o.r * z * .5, z, o.rk, o.i); else drawStatue(ctx, px, py + o.r * z * .6, o.r * z / 17, pnow);
      } ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `800 ${Math.max(11, W / 52)}px ${FONT}`;
      for (const i of order) {
        if (i === s.me) continue; const k = this.karts[i] || this.ghost[i]; if (!k) continue;
        const dx = k.x - fx, dy = k.y - fy, px = cx + cs * dx - sn * dy, py = cy + sn * dx + cs * dy - 44 * z; if (px < -60 || px > W + 60 || py < -30 || py > H + 30) continue;
        const nm = (s.names || [])[i] || "", w = ctx.measureText(nm).width + 12, hh = Math.max(18, W / 34);
        ctx.fillStyle = "rgba(15,23,42,.7)"; ctx.fillRect(px - w / 2, py - hh / 2, w, hh); ctx.fillStyle = COLORS[i % COLORS.length]; ctx.fillRect(px - w / 2, py + hh / 2 - 3, w, 3); ctx.fillStyle = "#fff"; ctx.fillText(nm, px, py);
      }
      // [추가 12-16] 🧤 카운트다운이 2로 넘어가는 순간, 모든 학생 머리 위에 장갑 감정 표현이 떠요 (약 2.6초)
      const emA = s.startAt && !s.sync ? 2000 - (s.startAt - now) : -1, emo = this.emo || {};
      for (const i of order) {
        const age = emA >= 0 && emA < 2600 ? emA : emo[i] != null && pnow - emo[i] < 2600 ? pnow - emo[i] : -1; if (age < 0) continue;   // 출발 「2」 · 감정 표현 버튼 · 골인
        const emA2 = age, gl = ((s.looks || [])[i] || {}).gl; if (!gl) continue; const k = this.karts[i] || this.ghost[i]; if (!k) continue;
        const dx = k.x - fx, dy = k.y - fy, px = cx + cs * dx - sn * dy, SZ = Math.max(42, 64 * z), py = cy + sn * dx + cs * dy - (i === s.me ? 56 : 88) * z - (i % 2) * SZ * .75; if (px < -80 || px > W + 80 || py < -120 || py > H + 80) continue;   // 옆자리 친구와 겹치지 않게 한 칸씩 높이를 엇갈려요
        gloveEmote(ctx, px, py, SZ, emA2, gl, pnow + i * 300);
      }
      if (focus.boostT > 0) { ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = 2; for (let i = 0; i < 10; i++) { const x = Math.random() * W; ctx.beginPath(); ctx.moveTo(x, Math.random() * H * .4); ctx.lineTo(x, H * .4 + Math.random() * H * .5); ctx.stroke(); } }
      if (night) { ctx.fillStyle = "rgba(10,15,50,.4)"; ctx.fillRect(0, 0, W, H); }
    }
    hud(ctx, W, H, T, pnow) {
      const s = this.state, u = Math.min(W, H) / 100, k = this.myKart() || null, ord = this.order(), now = this.now();
      ctx.textBaseline = "middle";
      const pill = (x, y, w, h, bg) => { ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, h / 2.6) : ctx.rect(x, y, w, h); ctx.fill(); };
      const meRef = k || (s.me >= 0 ? this.ghost[s.me] : null);
      if (meRef) {
        const r = ord.indexOf(s.me) + 1;
        pill(2 * u, 2 * u, 23 * u, 14 * u, "rgba(10,18,40,.72)");
        ctx.textAlign = "left"; ctx.fillStyle = r === 1 ? "#ffd84d" : "#fff"; ctx.font = `900 ${9 * u}px ${FONT}`; ctx.fillText(String(r || "-"), 4 * u, 9.3 * u);
        ctx.font = `800 ${3.6 * u}px ${FONT}`; ctx.fillStyle = "#cbd5e1"; ctx.fillText(`/ ${ord.length} 등`, 11 * u, 11 * u);
        pill(27 * u, 2 * u, 27 * u, 7 * u, "rgba(10,18,40,.72)");
        ctx.fillStyle = "#fff"; ctx.font = `900 ${4 * u}px ${FONT}`; const NL = s.laps || LAPS; ctx.fillText(`LAP ${meRef.fin != null ? NL : Math.max(1, Math.min(NL, meRef.lap || 1))}/${NL}`, 29 * u, 5.6 * u);
        pill(27 * u, 10 * u, 27 * u, 6 * u, "rgba(10,18,40,.55)");
        ctx.fillStyle = "#a5f3fc"; ctx.font = `800 ${3.4 * u}px ${FONT}`; ctx.fillText(`⏱ ${fmtMs(meRef.fin != null ? meRef.fin : Math.max(0, now - s.startAt))}`, 29 * u, 13.1 * u);
      }
      // 맵 이름 · 속도
      if (s.startAt && now < s.startAt + 1500) { ctx.textAlign = "center"; ctx.font = `900 ${5 * u}px ${FONT}`; ctx.fillStyle = "#fff"; ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.lineWidth = 1 * u; const mt = `${T.icon} ${T.name}`; ctx.strokeText(mt, W / 2, H * .22); ctx.fillText(mt, W / 2, H * .22); }
      if (k) {
        const kmh = Math.round(Math.abs(k.v) * .32 / .9);   // 실제 속도는 10% 낮췄지만 보이는 숫자는 그대로
        ctx.fillStyle = "rgba(10,18,40,.55)"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(W - 41 * u, H - 35 * u, 21 * u, 11 * u, 5.5 * u) : ctx.rect(W - 41 * u, H - 35 * u, 21 * u, 11 * u); ctx.fill(); ctx.font = `900 ${6 * u}px ${FONT}`; ctx.textAlign = "right"; ctx.fillStyle = k.boostT > 0 ? "#ffb02e" : "#fff"; ctx.strokeText(`${kmh}`, W - 22 * u, H - 30 * u); ctx.fillText(`${kmh}`, W - 22 * u, H - 30 * u);
        ctx.font = `800 ${2.6 * u}px ${FONT}`; ctx.fillStyle = "#e2e8f0"; ctx.fillText("km/h", W - 22 * u, H - 26 * u);
        if (k.grass) { ctx.textAlign = "center"; ctx.font = `900 ${4.2 * u}px ${FONT}`; ctx.fillStyle = "#bef264"; ctx.strokeText("🌿 잔디! 느려져요", W / 2, H * .2); ctx.fillText("🌿 잔디! 느려져요", W / 2, H * .2); }
        // 아이템 칸
        const bx = W - 18 * u, by = 2 * u, bs = 16 * u, glow = k.item && pnow - (k.gotItem || 0) < 600;
        ctx.fillStyle = "rgba(10,18,40,.75)"; ctx.beginPath(); ctx.arc(bx + bs / 2, by + bs / 2, bs / 2, 0, 7); ctx.fill();   // 둥근 아이템 칸
        ctx.strokeStyle = glow ? "#ffd84d" : "rgba(255,255,255,.5)"; ctx.lineWidth = glow ? u : .5 * u; ctx.stroke();
        ctx.textAlign = "center"; ctx.font = `${10 * u}px ${FONT}`; ctx.fillStyle = "#fff"; if (k.item) { itemIcon(ctx, k.item, bx + bs / 2, by + bs / 2 + .5 * u, bs * .78); const n = ITEMS[k.item].n; if (n) { ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(bx + bs - 2 * u, by + 2.5 * u, 2.6 * u, 0, 7); ctx.fill(); ctx.fillStyle = "#fff"; ctx.font = `900 ${3.4 * u}px ${FONT}`; ctx.fillText("×" + n, bx + bs - 2 * u, by + 2.6 * u); } }
        else { ctx.font = `800 ${2.6 * u}px ${FONT}`; ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.fillText("아이템", bx + bs / 2, by + bs / 2); }
        const gx = W - 41 * u, gy = 4 * u, gw = 21 * u, gh = 3.4 * u;
        const bar = (w, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(gx, gy, Math.max(gh, w), gh, gh / 2) : ctx.rect(gx, gy, w, gh); ctx.fill(); };
        bar(gw, "rgba(10,18,40,.7)");
        const gg = ctx.createLinearGradient(gx, 0, gx + gw, 0); gg.addColorStop(0, "#38bdf8"); gg.addColorStop(1, "#f472b6"); if (k.gauge > 1) bar(gw * k.gauge / 100, gg);
        ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = .3 * u; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(gx, gy, gw, gh, gh / 2) : ctx.rect(gx, gy, gw, gh); ctx.stroke();
        ctx.textAlign = "left"; ctx.font = `800 ${2.4 * u}px ${FONT}`; ctx.fillStyle = "#fff"; ctx.fillText("드리프트 게이지 → 🔥", gx, gy + gh + 2.4 * u);
      }
      // 미니맵
      const mm = minimap(T), mw = 26 * u, mh = mw * mm.height / mm.width, mx = 2 * u, my = 19 * u;
      ctx.save(); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(mx, my, mw, mh, 3 * u) : ctx.rect(mx, my, mw, mh); ctx.clip(); ctx.globalAlpha = .9; ctx.drawImage(mm, mx, my, mw, mh); ctx.restore(); ctx.globalAlpha = 1;   // 둥근 미니맵
      for (const o of T.obstacles || []) { ctx.fillStyle = "#fde047"; ctx.font = `${3 * u}px ${FONT}`; ctx.textAlign = "center"; ctx.fillText(o.kind === "pillar" || o.kind === "rock" ? "▮" : "🗿", mx + o.x / T.W * mw, my + o.y / T.H * mh); }
      (s.seats || []).forEach((uid, i) => { const kk = this.karts[i] || this.ghost[i]; if (!kk) return; ctx.fillStyle = COLORS[i % COLORS.length]; ctx.strokeStyle = i === s.me ? "#fff" : "rgba(0,0,0,.5)"; ctx.lineWidth = (i === s.me ? .5 : .25) * u; ctx.beginPath(); ctx.arc(mx + kk.x / T.W * mw, my + kk.y / T.H * mh, (i === s.me ? 1.4 : 1) * u, 0, 7); ctx.fill(); ctx.stroke(); });
      // 터치 버튼
      if (this.opts.interactive && k && k.fin == null) {
        const B = this.btnRects(), lab = { L: "◀", R: "▶", D: "드리프트", I: k.item ? ITEMS[k.item].icon : "아이템", B: (k.st || {}).rev ? "앞으로" : "브레이크" };   // 📦 카트라넵은 이 버튼이 앞으로
        for (const [key, b] of Object.entries(B)) {
          if (s.ta && key === "B") continue;   // [추가 12-17] ⏱ 타임 어택: 브레이크 버튼만 숨겨요 (아이템 버튼은 드리프트로 모은 부스터를 쓰는 데 필요해요)
          const on = this.touch[key] != null || this.keys[key];
          const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
          ctx.fillStyle = on ? "rgba(255,216,77,.6)" : "rgba(10,18,40,.38)"; ctx.beginPath();
          if (b.o) ctx.arc(cx, cy, b.w / 2, 0, 7); else if (ctx.roundRect) ctx.roundRect(b.x, b.y, b.w, b.h, b.h / 2); else ctx.rect(b.x, b.y, b.w, b.h);
          ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = .45 * u; ctx.stroke();
          ctx.fillStyle = "#fff";
          if (key === "L" || key === "R") {   // 둥근 화살표
            const d = key === "L" ? -1 : 1, a = 3.6 * u; ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.2 * u;
            ctx.beginPath(); ctx.moveTo(cx - d * a * .55, cy - a); ctx.lineTo(cx + d * a * .55, cy); ctx.lineTo(cx - d * a * .55, cy + a); ctx.stroke(); ctx.restore();
          } else if (key === "G") {   // 🧤 내 장갑 · 쿨타임이면 어둡게 + 남은 초
            const gl = this.myGlove(), G0 = window.Glove, gk = gl && gl.join(":"), left = this.emoteLeft();
            if (G0 && gl) { if (!gloveCv[gk]) { const c2 = document.createElement("canvas"); c2.width = c2.height = 128; G0.draw(c2.getContext("2d"), gl[0], gl[1], 128); gloveCv[gk] = c2; } ctx.globalAlpha = left > 0 ? .45 : 1; ctx.drawImage(gloveCv[gk], cx - b.w * .36, cy - b.w * .38, b.w * .72, b.w * .72); ctx.globalAlpha = 1; }
            if (left > 0) { ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, b.w / 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left / 10000); ctx.closePath(); ctx.fill();
              ctx.textAlign = "center"; ctx.font = `900 ${4.2 * u}px ${FONT}`; ctx.lineWidth = .7 * u; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.strokeText(Math.ceil(left / 1000), cx, cy); ctx.fillStyle = "#fff"; ctx.fillText(Math.ceil(left / 1000), cx, cy); }
          } else if (key === "I" && k.item && ITEMS[k.item].img) { itemIcon(ctx, k.item, cx, cy, b.h * .7); } else { ctx.textAlign = "center"; ctx.font = `900 ${key === "I" && k.item ? 8 * u : 2.8 * u}px ${FONT}`; ctx.fillText(lab[key], cx, cy); }
        }
      }
      // 카운트다운
      const cd = s.startAt - now;
      if (s.sync && cd > 0) {   // [추가] 친구 기다리는 중
        ctx.save(); ctx.textAlign = "center"; ctx.font = `900 ${6 * u}px ${FONT}`; ctx.lineWidth = 1.2 * u; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.fillStyle = "#fff";
        const dots = ".".repeat(1 + ((pnow / 400 | 0) % 3)), t1 = (s.sync === "solo" ? "출발 준비 중" : "친구들을 기다려요") + dots; ctx.strokeText(t1, W / 2, H * .38); ctx.fillText(t1, W / 2, H * .38);
        ctx.font = `800 ${3.4 * u}px ${FONT}`; ctx.lineWidth = .8 * u; const t2 = "모두 들어오면 같은 출발선에서 함께 출발해요"; ctx.strokeText(t2, W / 2, H * .46); ctx.fillText(t2, W / 2, H * .46); ctx.restore();
      } else if (s.startAt && cd > -900) {
        // [변경 12-16] 🚦 카운트다운 3 · 2 · 1 · GO! (맨 처음 1초는 「준비!」)
        const n = cd > 0 ? Math.ceil(cd / 1000) : 0, txt = n > 3 ? "준비!" : n > 0 ? String(n) : "GO!", frac = cd > 0 ? (cd % 1000) / 1000 : (cd + 900) / 900;
        ctx.save(); ctx.translate(W / 2, H * .38); ctx.scale(1 + frac * .4, 1 + frac * .4); ctx.textAlign = "center"; ctx.font = `900 ${22 * u}px ${FONT}`;
        ctx.lineWidth = 2.4 * u; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.strokeText(txt, 0, 0); ctx.fillStyle = n > 0 ? "#ffd84d" : "#4ade80"; ctx.fillText(txt, 0, 0); ctx.restore();
        if (cd > 0) { ctx.textAlign = "center"; ctx.font = `800 ${3.4 * u}px ${FONT}`; ctx.fillStyle = "#fff"; ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.lineWidth = .8 * u; const t = s.ta ? "⏱ 타임 어택 · ← → 방향 · 스페이스 드리프트 · 엔터 부스터 · 브레이크 없음" : "← → 방향 · 스페이스 드리프트 · 엔터 아이템 · ↓ 브레이크 · G 감정 표현"; ctx.strokeText(t, W / 2, H * .53); ctx.fillText(t, W / 2, H * .53); }
      }
      if (k && k.wrongT > .8) { ctx.textAlign = "center"; ctx.font = `900 ${7 * u}px ${FONT}`; ctx.fillStyle = (pnow / 250 | 0) % 2 ? "#ff4d4d" : "#fff"; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.lineWidth = 1.2 * u; ctx.strokeText("역주행!", W / 2, H * .3); ctx.fillText("역주행!", W / 2, H * .3); }
      this.msgs = this.msgs.filter(m => pnow - m.t0 < (m.big ? 2500 : 1400));
      const seen = new Set(); let row = 0;
      for (const m of this.msgs) {
        if (seen.has(m.text)) continue; seen.add(m.text);
        const a = 1 - (pnow - m.t0) / (m.big ? 2500 : 1400); ctx.globalAlpha = Math.max(0, Math.min(1, a * 2)); ctx.textAlign = "center"; ctx.font = `900 ${(m.big ? 12 : m.small ? 4 : 5.5) * u}px ${FONT}`;
        const y = m.big ? H * .38 : H * (.27 + row++ * .06); ctx.lineWidth = (m.big ? 1.6 : .9) * u; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.strokeText(m.text, W / 2, y); ctx.fillStyle = m.big ? "#ffd84d" : "#fff"; ctx.fillText(m.text, W / 2, y); ctx.globalAlpha = 1;
      }
      if (k && k.fin != null && !s.over) { ctx.textAlign = "center"; ctx.font = `800 ${4 * u}px ${FONT}`; ctx.fillStyle = "#fff"; ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.lineWidth = .8 * u; const t = s.noItems ? `⏱ 기록 ${fmtMs(k.fin)} · 랭킹에 올리는 중…` : `🏁 ${ord.indexOf(s.me) + 1}등으로 들어왔어요! 다른 친구를 기다려요…`; ctx.strokeText(t, W / 2, H * .9); ctx.fillText(t, W / 2, H * .9); }
    }
  }
  function fmtMs(ms) { const t = Math.max(0, ms | 0), m = Math.floor(t / 60000), s = Math.floor(t / 1000) % 60, c = Math.floor(t / 10) % 100; return `${m}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`; }

  window.KartUI = { liveCard(card, a) { const App = window.App, fin = a.fin || {}; card.querySelector(".vs").innerHTML = (a.players || []).map((u, i) => `<div class="row"><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${COLORS[i % COLORS.length]};margin-right:4px"></i>${App.nameTag(u, "", { level: String(u).split(":")[1] })}${fin[i] != null ? ` <span class="muted">🏁 ${fmtMs(fin[i])}</span>` : ""}</div>`).join(""); const T = track(a.map || 0); card.querySelector(".meta").innerHTML = `<span>${a.mode === "rank" ? "🏆 랭크" : a.mode === "airank" ? "🤖 AI 랭크" : a.mode === "ta" ? "⏱ 타임 어택" : "🎮 일반"} · ${(a.players || []).length}인 카트 · ${T.icon} ${T.name}</span><span>${a.status === "waiting" ? `⏳ 대기 ${(a.players || []).length}/${a.n || 2}` : a.status === "active" ? `🏁 ${Object.keys(fin).length}명 완주` : "종료"}</span>`; } };
  window.Kart = { gloveEmote, SKINS, CHARS, KARTS, topMap, blitTM, preview, kartTop, drawRacer, TRACK_DEFS, track, LAPS, ITEMS, COLORS, newKart, step, aiInput, nearest, rollItem, fmtMs, angDiff, HALF, GRASS, paintGround, AI_CFG };
  window.KartBoardView = KartBoardView;
})();

// =========================================
// ① 준비 (canvas, ctx, 오디오)
// =========================================
const canvas = document.getElementById("game"); // HTML에서 게임 캔버스를 가져옵니다.
const ctx = canvas.getContext("2d"); // 캔버스에 그림을 그릴 도구를 가져옵니다.

// 효과음 오디오 객체 준비 (파일이 없거나 로드에 실패해도 게임이 멈추지 않도록 처리)
function createAudio(src) {
  try {
    const audio = new Audio(src);
    audio.addEventListener("error", () => {});
    return audio;
  } catch (e) {
    return null;
  }
}
const hitSound = createAudio("Hit.wav");
const lifeupSound = createAudio("lifeup.wav");


// =========================================
// ② 상태 변수
// =========================================

// 게임 물체의 크기와 위치, 속도를 모아 둡니다.
const roadHeight = 75; // 화면 아래쪽 회색 바다의 높이입니다.
const roadTop = canvas.height - roadHeight; // 회색 바다가 시작되는 높이입니다.
const playerWidth = 32; // 플레이어 사각형의 가로 크기입니다.
const playerHeight = playerWidth * 1.5; // 플레이어의 세로 크기를 가로의 1.5배로 설정합니다.
const playerPixelSize = 4; // 도트 캐릭터 한 칸의 크기입니다.
const playerSprite = [
  "..HHHH..",
  ".HHHHHH.",
  "HHSSSSS.",
  "HSwESSS.",
  ".HSSMS..",
  "...YY...",
  ".TYYYYT.",
  "TTTTTTTT",
  ".TTppTT.",
  "..DDDD..",
  ".DD..DD.",
  ".FF..FF.",
]; // 3/4뷰 도트 캐릭터: 머리카락이 얼굴을 감싸고, 눈은 흰자(w)+동공(E) 2픽셀, 볼터치, 청록 상의에 주머니 디테일, 노란 목도리, 남색 바지, 갈색 신발입니다.
const playerJumpSprite = [
  "..HHHH..",
  ".HHHHHH.",
  "HHSSSSS.",
  "HSwESSS.",
  ".HSSMS..",
  "T..YY..T",
  "TTYYYYTT",
  ".TTTTTT.",
  "..TppT..",
  "..D..D..",
  ".DD..DD.",
  ".FF..FF.",
]; // 공중에서는 팔을 벌리고 다리를 넓힌 점프 포즈를 사용합니다.
const playerColors = {
  H: "#263238",   // 머리카락 (짙은 회색)
  S: "#f2c08b",   // 피부색
  w: "#ffffff",   // 눈 흰자·하이라이트
  E: "#1a1a2e",   // 눈동자 (짙은 남색)
  M: "#e8887c",   // 볼터치 (연분홍)
  Y: "#f2c744",   // 목도리 (노란색)
  T: "#168c83",   // 상의 기본색 (청록)
  p: "#0d6b63",   // 상의 주머니·음영 (어두운 청록)
  D: "#3b4a6b",   // 바지 (짙은 남색)
  F: "#594236",   // 신발 (갈색)
};
const playerSpeed = 300; // 초당 이동 픽셀입니다.
const gravity = 1800; // 초당 세로 속도에 더하는 중력입니다.
const jumpStrength = 720; // 점프할 때 적용하는 초당 위쪽 속도입니다.
const playerHitFlashDuration = 1; // 적과 충돌한 뒤 깜빡이며 보호되는 시간(초)입니다.
let playerX = (canvas.width - playerWidth) / 2; // 플레이어를 화면 가로 가운데에 둡니다.
let playerY = roadTop - playerHeight; // 플레이어를 회색 바다의 윗면에 올려둡니다.
let playerFacing = 1; // 1은 오른쪽, -1은 왼쪽을 바라보는 방향입니다.
let playerVelocityY = 0; // 플레이어의 세로 이동 속도입니다.
let isOnGround = true; // 플레이어가 바닥에 있는지 저장합니다.
let playerHitFlashFrames = 0; // 충돌 후 깜빡이며 보호되는 시간이 얼마나 남았는지 저장합니다.
const keys = {}; // 눌린 키의 현재 상태를 저장합니다.
const controlKeyMap = {
  ArrowLeft: "ArrowLeft",
  ArrowRight: "ArrowRight",
  ArrowUp: "ArrowUp",
  a: "ArrowLeft",
  d: "ArrowRight",
  w: "ArrowUp",
}; // WASD 입력을 방향키와 같은 조작으로 연결합니다.
const obstacleRadius = 10; // 빨간 장애물 원의 반지름입니다.
const obstacleCount = 10; // 화면에 나타날 기본 장애물의 개수입니다. (초반 템포 강화를 위해 9 -> 10)
const obstacleIncreaseInterval = 7; // 장애물이 하나씩 늘어나는 간격(초)입니다. (2분 내 3분 수준 템포 도달을 위해 10초 -> 7초)
const obstacleSpeedIncreaseInterval = 40; // 장애물 속도가 증가하는 간격(초)입니다. (기존 60초 -> 40초)
const obstacleSpeedIncrease = 30; // 간격마다 더할 초당 낙하 속도입니다.
const fastObstacleUnlockInterval = 20; // 빠른 장애물 출현량이 늘어나는 간격(초)입니다. (기존 30초 -> 20초)
const fastObstacleSpawnInterval = 7; // 빠른 장애물 출현 주기(초)입니다. (기존 10초 -> 7초)
const fastObstacleSpeed = 480; // 빠른 장애물의 초당 낙하 속도입니다.
const obstacleMinSpeed = 105; // 장애물의 최소 초당 낙하 속도입니다. (초반 루즈함 완화를 위해 90 -> 105)
const obstacleMaxSpeed = 250; // 장애물의 최대 초당 낙하 속도입니다. (기존 240 -> 250)
const recoveryItemRadius = 10; // 회복 아이템의 반지름입니다.
const recoveryItemSpawnInterval = 5000; // 회복 아이템 생성 간격(밀리초)입니다.
const recoveryItemSpawnCount = 2; // 한 번에 생성하는 회복 아이템 개수입니다.
const shieldItemRadius = 10; // 보호막 아이템의 반지름입니다.
const shieldItemSpawnCount = 1; // 한 번에 생성하는 보호막 아이템 개수 (회복 아이템의 절반값)입니다.
const shieldItemSpawnInterval = 10000; // 보호막 생성 간격 (출현 빈도를 절반으로 줄인 10초(10000밀리초)마다 1개씩 생성)입니다.

// 40초 이후부터 20초마다 등장하는 지상 학생 장애물 설정입니다. (기존 60초/30초 -> 40초/20초)
const studentWidth = 56; // 학생 무리의 가로 크기입니다.
const studentHeight = 44; // 학생 무리의 세로 크기 (점프해야만 피할 수 있는 높이)입니다.
const studentPixelSize = 4; // 도트 크기입니다.
const studentSpeed = 510; // 지상을 가로질러 달리는 초당 속도입니다.
const studentUnlockTime = 40; // 출현 시작 시각 (40초 이후부터 출현)입니다.
const studentInterval = 20; // 출현 주기 (20초마다)입니다.
const studentWarningDuration = 1.3; // 출현 전 경고 표시 시간(초)입니다.
const studentObstacles = []; // 현재 화면을 달리는 학생 장애물 목록입니다.
let nextStudentSpawnTime = studentUnlockTime + 2 + Math.random() * 14; // 다음 학생 출현 시각(초)입니다.
let pendingStudentDirection = Math.random() < 0.5 ? 1 : -1; // 1: 왼쪽->오른쪽, -1: 오른쪽->왼쪽

// 학생 도트 스프라이트 색상 및 달리기 애니메이션 프레임입니다.
const studentColors = {
  H: "#263238", // 머리카락 (짙은 회색)
  S: "#f2c08b", // 피부색
  E: "#1a1a2e", // 눈
  C: "#ffffff", // 교복 셔츠
  N: "#1e3a5f", // 교복 자켓 (네이비)
  B: "#d35400", // 책가방 (오렌지 브라운)
  D: "#34495e", // 교복 바지 (슬랙스)
  F: "#2c3e50", // 학생 신발
};

const studentSpriteFrame1 = [
  "....HHH........HHH...",
  "...HHHHH......HHHHH..",
  "...HSSES......HSSES..",
  "...SSSS.......SSSS...",
  "..NCBNNN.....NCBNNN..",
  "..NNNNNN.....NNNNNN..",
  "...NNNN.......NNNN...",
  "...DD.DD......D...D..",
  "..DD...DD....DD...DD.",
  "..FF...FF....FF...FF.",
  ".....................",
];

const studentSpriteFrame2 = [
  "....HHH........HHH...",
  "...HHHHH......HHHHH..",
  "...HSSES......HSSES..",
  "...SSSS.......SSSS...",
  "..NCBNNN.....NCBNNN..",
  "..NNNNNN.....NNNNNN..",
  "...NNNN.......NNNN...",
  "..DD...DD.....DD.DD..",
  ".DD.....DD...DD...DD.",
  ".FF.....FF...FF...FF.",
  ".....................",
];
const clouds = [
  { x: canvas.width * 0.15, y: canvas.height * 0.12, size: 0.12, speedX: 13.2 },
  { x: canvas.width * 0.58, y: canvas.height * 0.18, size: 0.1, speedX: 9.6 },
  { x: canvas.width * 0.88, y: canvas.height * 0.1, size: 0.14, speedX: 12 },
]; // 구름의 위치, 크기와 천천히 움직이는 속도입니다.
const explosionParticleCount = 12; // 한 번 터질 때 흩어지는 파편 수입니다.
const explosionDuration = 28 / 60; // 폭발 효과가 유지되는 시간입니다.
const explosionGravity = 432; // 폭발 파편에 적용되는 초당 아래 방향 중력입니다.
const obstacles = Array.from({ length: obstacleCount }, () => ({
  x: obstacleRadius + Math.random() * (canvas.width - obstacleRadius * 2),
  y: Math.random() * canvas.height * 0.55,
  speedY: obstacleMinSpeed + Math.random() * (obstacleMaxSpeed - obstacleMinSpeed),
})); // 장애물마다 위치와 아래로 떨어지는 속도를 저장합니다.
const fastObstacles = []; // 빠르게 떨어지는 빨간 장애물을 저장합니다.
const recoveryItems = []; // 화면에 떨어지는 회복 아이템을 저장합니다.
const shieldItems = []; // 화면에 떨어지는 회색 보호막 아이템을 저장합니다.
let lastRecoveryItemSpawnTime = performance.now(); // 마지막 회복 아이템 생성 시각입니다.
let lastShieldItemSpawnTime = performance.now(); // 마지막 보호막 아이템 생성 시각입니다.
let nextFastObstacleSpawnTime = 0; // 다음 빠른 장애물 출현 시각입니다.
const explosions = []; // 충돌할 때 생기는 폭발 효과를 저장합니다.
const healEffects = []; // 목숨 회복 표시 효과를 저장합니다.
const healEffectDuration = 36 / 60; // 회복 효과가 유지되는 시간입니다.
const shieldEffects = []; // 보호막 획득 표시 효과를 저장합니다.
const shieldEffectDuration = 36 / 60; // 보호막 효과가 유지되는 시간입니다.
let lives = 3; // 남은 목숨 수를 저장합니다.
let shields = 0; // 플레이어가 보유한 보호막 개수입니다.
let showDebug = false; // true로 설정하면 화면에 디버그 정보를 표시합니다. (F 키로 켜고 끌 수 있습니다)
let showHitbox = false; // showDebug와 함께 켜지고 꺼지는 충돌 판정 영역 테두리입니다.
let isMuted = false; // 음소거 상태를 저장합니다. (M 키로 켜고 끌 수 있습니다)
let startTime = 0; // 점수 계산을 시작할 시각입니다.
let elapsedSeconds = 0; // 진행 시간(초)입니다.
let score = 0; // 최소 속도에 비례해 증가하는 게임 점수입니다.
let highScore = 0; // localStorage에서 불러온 최고 점수입니다. 없으면 0으로 시작합니다.
try {
  const savedHighScore = localStorage.getItem("highScore");
  highScore = savedHighScore !== null ? Number(savedHighScore) : 0;
  if (isNaN(highScore)) highScore = 0;
} catch (e) {
  highScore = 0;
}
let isNewRecord = false; // 최고 점수를 새로 경신했는지 여부입니다.
let isMobileMode = false; // 시작 전 선택한 플레이 모드 (true: 모바일 터치패드, false: PC 키보드)
const modeButtons = {
  pc: { x: 180, y: 345, width: 200, height: 68 },
  mobile: { x: 420, y: 345, width: 200, height: 68 },
}; // 시작 화면 모드 선택 버튼 영역입니다.
const touchButtons = {
  up: { x: 665, y: 440, width: 60, height: 58, active: false, label: "▲" },
  left: { x: 600, y: 510, width: 60, height: 58, active: false, label: "◀" },
  right: { x: 730, y: 510, width: 60, height: 58, active: false, label: "▶" },
}; // 모바일 모드 시 화면 오른쪽 밑에 표시되는 불투명 회색 방향키 버튼들입니다.
const muteButton = {
  x: canvas.width - 122,
  y: 12,
  width: 108,
  height: 32,
}; // 화면 오른쪽 위 음소거 터치 버튼 영역입니다.
let gameState = "start"; // 게임 진행 상태("start", "playing", "paused", "gameover")를 저장합니다.
let lastFrameTime = 0; // 이전 프레임의 시간입니다.
let pauseStartTime = 0; // 일시정지 시작 시각입니다.
let pauseStartPerf = 0; // 일시정지 시작 고정밀 시각입니다.
const skyGradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
skyGradient.addColorStop(0, "#4da9e8");
skyGradient.addColorStop(1, "#d8f1ff");


// =========================================
// ③ 이벤트
// =========================================
document.addEventListener("keydown", (event) => {
  // M 키를 누르면 음소거를 켜고 끕니다.
  if (event.key.toLowerCase() === "m" && !event.repeat) {
    isMuted = !isMuted;
    return;
  }

  // 시작 화면에서 아무 키나 누르면 게임을 시작합니다. (키보드로 시작 시 PC 모드)
  if (gameState === "start") {
    isMobileMode = false;
    resetGame();
    gameState = "playing";
    const controlKey = controlKeyMap[event.key] || controlKeyMap[event.key.toLowerCase()];
    if (controlKey) {
      if (controlKey === "ArrowUp") {
        jump();
      }
      keys[controlKey] = true;
    }
    if (event.key === " ") {
      jump();
      keys.Space = true;
    }
    event.preventDefault();
    return;
  }

  // P 키 또는 ESC 키로 일시정지 / 계속하기를 토글합니다.
  if (event.key.toLowerCase() === "p" || event.key === "Escape") {
    if (gameState === "playing") {
      gameState = "paused";
      pauseStartTime = Date.now();
      pauseStartPerf = performance.now();
      Object.keys(keys).forEach((key) => {
        keys[key] = false;
      });
      event.preventDefault();
      return;
    }
    if (gameState === "paused") {
      const pauseDuration = Date.now() - pauseStartTime;
      startTime += pauseDuration;
      nextFastObstacleSpawnTime += pauseDuration;
      const pausePerfDuration = performance.now() - pauseStartPerf;
      lastRecoveryItemSpawnTime += pausePerfDuration;
      lastShieldItemSpawnTime += pausePerfDuration;
      lastFrameTime = 0;
      gameState = "playing";
      event.preventDefault();
      return;
    }
  }

  if (gameState === "paused") {
    if (event.key.startsWith("Arrow") || event.key === " ") {
      event.preventDefault();
    }
    return;
  }
  if (gameState === "gameover") {
    if (event.key.toLowerCase() === "r" && !event.repeat) {
      resetGame();
    }
    if (event.key.startsWith("Arrow") || event.key === " ") {
      event.preventDefault();
    }
    return;
  }

  // F 키를 누르면 디버그 표시와 히트박스가 함께 켜지고 꺼집니다.
  if (event.key.toLowerCase() === "f" && !event.repeat) {
    showDebug = !showDebug;
    showHitbox = showDebug;
  }

  const controlKey = controlKeyMap[event.key] || controlKeyMap[event.key.toLowerCase()];
  if (controlKey) {
    if (controlKey === "ArrowUp" && !keys.ArrowUp) {
      jump();
    }
    keys[controlKey] = true; // 방향키와 WASD의 눌림 상태를 저장합니다.
    event.preventDefault();
  }
  if (event.key === " ") {
    if (!keys.Space) {
      jump();
    }
    keys.Space = true; // 스페이스바를 누른 상태를 저장합니다.
    event.preventDefault(); // 스페이스바의 페이지 스크롤을 막습니다.
  }
});

document.addEventListener("keyup", (event) => {
  const controlKey = controlKeyMap[event.key] || controlKeyMap[event.key.toLowerCase()];
  if (controlKey) {
    keys[controlKey] = false; // 방향키와 WASD에서 손을 뗀 상태를 저장합니다.
  }
  if (event.key === " ") {
    keys.Space = false; // 스페이스바에서 손을 뗀 상태를 저장합니다.
  }
});

// 시작 화면에서 PC 모드(터치패드 없음) 또는 모바일 모드(터치패드 있음)를 선택하고 시작합니다.
function handleStartModeSelect(coords, isTouch) {
  // 모바일 모드 버튼 클릭/터치
  if (
    coords.x >= modeButtons.mobile.x &&
    coords.x <= modeButtons.mobile.x + modeButtons.mobile.width &&
    coords.y >= modeButtons.mobile.y &&
    coords.y <= modeButtons.mobile.y + modeButtons.mobile.height
  ) {
    isMobileMode = true;
    resetGame();
    gameState = "playing";
    return;
  }

  // PC 모드 버튼 클릭/터치
  if (
    coords.x >= modeButtons.pc.x &&
    coords.x <= modeButtons.pc.x + modeButtons.pc.width &&
    coords.y >= modeButtons.pc.y &&
    coords.y <= modeButtons.pc.y + modeButtons.pc.height
  ) {
    isMobileMode = false;
    resetGame();
    gameState = "playing";
    return;
  }

  // 버튼 외 영역 터치/클릭 시: 터치 이벤트면 모바일 모드, 마우스 클릭이면 PC 모드로 시작
  isMobileMode = isTouch;
  resetGame();
  gameState = "playing";
}

// 모바일 터치 입력 처리 (화면 스크롤 및 확대 방지)
function updateTouchControls(event) {
  if (!isMobileMode || gameState !== "playing") return;

  if (event.cancelable) {
    event.preventDefault();
  }

  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  const activeTouches = [];
  for (let i = 0; i < event.touches.length; i++) {
    const t = event.touches[i];
    activeTouches.push({
      x: (t.clientX - rect.left) * scaleX,
      y: (t.clientY - rect.top) * scaleY,
    });
  }

  const wasUp = touchButtons.up.active;
  const hitPadding = 12; // 터치 조작 편의를 위한 히트 영역 확장

  function isHit(btn) {
    return activeTouches.some(
      (pos) =>
        pos.x >= btn.x - hitPadding &&
        pos.x <= btn.x + btn.width + hitPadding &&
        pos.y >= btn.y - hitPadding &&
        pos.y <= btn.y + btn.height + hitPadding,
    );
  }

  touchButtons.left.active = isHit(touchButtons.left);
  touchButtons.right.active = isHit(touchButtons.right);
  touchButtons.up.active = isHit(touchButtons.up);

  keys.ArrowLeft = touchButtons.left.active;
  keys.ArrowRight = touchButtons.right.active;

  if (!wasUp && touchButtons.up.active) {
    jump();
  }
}

// 터치 이벤트 등록 (스크롤/확대 방지를 위해 passive: false 설정)
canvas.addEventListener(
  "touchstart",
  (event) => {
    if (event.cancelable) {
      event.preventDefault();
    }
    const coords = getCanvasCoordinates(event);
    // 소리 버튼 터치 시 음소거 토글
    if (isMuteButtonClicked(coords)) {
      isMuted = !isMuted;
      return;
    }
    if (gameState === "start") {
      handleStartModeSelect(coords, true);
      return;
    }
    if (gameState === "gameover") {
      resetGame();
      return;
    }
    updateTouchControls(event);
  },
  { passive: false },
);

canvas.addEventListener("touchmove", updateTouchControls, { passive: false });
canvas.addEventListener("touchend", updateTouchControls, { passive: false });
canvas.addEventListener("touchcancel", updateTouchControls, { passive: false });

// PC 마우스로도 모바일 터치패드를 클릭 테스트할 수 있도록 지원
let isMousePadDown = false;
canvas.addEventListener("mousedown", (event) => {
  const coords = getCanvasCoordinates(event);

  // 소리 버튼 클릭 시 음소거 토글
  if (isMuteButtonClicked(coords)) {
    isMuted = !isMuted;
    return;
  }
  if (gameState === "start") {
    handleStartModeSelect(coords, false);
    return;
  }
  if (gameState === "gameover") {
    resetGame();
    return;
  }
  if (!isMobileMode || gameState !== "playing") return;

  isMousePadDown = true;
  handleMousePadHit(coords, true);
});

window.addEventListener("mousemove", (event) => {
  if (!isMobileMode || !isMousePadDown || gameState !== "playing") return;
  const coords = getCanvasCoordinates(event);
  handleMousePadHit(coords, true);
});

window.addEventListener("mouseup", () => {
  if (!isMobileMode || !isMousePadDown) return;
  isMousePadDown = false;
  touchButtons.left.active = false;
  touchButtons.right.active = false;
  touchButtons.up.active = false;
  keys.ArrowLeft = false;
  keys.ArrowRight = false;
});

function handleMousePadHit(coords, isDown) {
  const hitPadding = 8;
  function isHit(btn) {
    return (
      coords.x >= btn.x - hitPadding &&
      coords.x <= btn.x + btn.width + hitPadding &&
      coords.y >= btn.y - hitPadding &&
      coords.y <= btn.y + btn.height + hitPadding
    );
  }

  if (isDown) {
    const hitLeft = isHit(touchButtons.left);
    const hitRight = isHit(touchButtons.right);
    const hitUp = isHit(touchButtons.up);

    touchButtons.left.active = hitLeft;
    touchButtons.right.active = hitRight;
    keys.ArrowLeft = hitLeft;
    keys.ArrowRight = hitRight;

    if (hitUp && !touchButtons.up.active) {
      touchButtons.up.active = true;
      jump();
    } else if (!hitUp) {
      touchButtons.up.active = false;
    }
  }
}


// =========================================
// ④ 함수들
// =========================================
function resetGame() {
  // 플레이어와 게임 오브젝트를 처음 상태로 되돌립니다.
  playerX = (canvas.width - playerWidth) / 2;
  playerY = roadTop - playerHeight;
  playerFacing = 1;
  playerVelocityY = 0;
  isOnGround = true;
  playerHitFlashFrames = 0;
  lives = 3;
  shields = 0;
  score = 0;
  isNewRecord = false;
  elapsedSeconds = 0;
  startTime = Date.now(); // 게임을 초기화할 때 점수 시작 시각도 새로 기록합니다.
  nextFastObstacleSpawnTime = startTime + fastObstacleUnlockInterval * 1000;
  lastRecoveryItemSpawnTime = performance.now();
  lastShieldItemSpawnTime = performance.now();
  pauseStartTime = 0;
  pauseStartPerf = 0;
  lastFrameTime = 0;
  obstacles.length = obstacleCount; // 추가된 장애물을 제거해 처음 개수로 되돌립니다.
  fastObstacles.length = 0;
  recoveryItems.length = 0;
  shieldItems.length = 0;
  studentObstacles.length = 0;
  nextStudentSpawnTime = studentUnlockTime + 2 + Math.random() * 14;
  pendingStudentDirection = Math.random() < 0.5 ? 1 : -1;
  explosions.length = 0;
  healEffects.length = 0;
  shieldEffects.length = 0;
  Object.keys(keys).forEach((key) => {
    keys[key] = false;
  });
  touchButtons.up.active = false;
  touchButtons.left.active = false;
  touchButtons.right.active = false;
  obstacles.forEach(resetObstacle);
  clouds[0].x = canvas.width * 0.15;
  clouds[1].x = canvas.width * 0.58;
  clouds[2].x = canvas.width * 0.88;
  gameState = "playing";
}

// 바닥에 있을 때 위쪽으로 도약합니다.
function jump() {
  if (isOnGround) {
    playerVelocityY = -jumpStrength;
    isOnGround = false;
  }
}

function drawCloud(cloud) {
  const cloudWidth = canvas.width * cloud.size;
  const puffRadius = cloudWidth * 0.2;
  const centerY = cloud.y;

  ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
  ctx.beginPath();
  ctx.arc(cloud.x - cloudWidth * 0.25, centerY, puffRadius, 0, Math.PI * 2);
  ctx.arc(cloud.x, centerY - puffRadius * 0.35, puffRadius * 1.3, 0, Math.PI * 2);
  ctx.arc(cloud.x + cloudWidth * 0.25, centerY, puffRadius, 0, Math.PI * 2);
  ctx.arc(cloud.x, centerY + puffRadius * 0.25, puffRadius * 1.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer() {
  if (
    gameState === "playing" &&
    playerHitFlashFrames > 0 &&
    Math.floor((1 - playerHitFlashFrames) * 10) % 2 === 0
  ) {
    return; // 깜빡임 주기에 따라 플레이어를 잠시 그리지 않습니다.
  }

  const sprite = isOnGround ? playerSprite : playerJumpSprite;
  ctx.save();
  ctx.translate(
    Math.round(playerX + (playerFacing === -1 ? playerWidth : 0)),
    Math.round(playerY),
  );
  ctx.scale(playerFacing, 1);

  sprite.forEach((row, y) => {
    [...row].forEach((pixel, x) => {
      if (pixel !== ".") {
        ctx.fillStyle = playerColors[pixel];
        ctx.fillRect(
          x * playerPixelSize,
          y * playerPixelSize,
          playerPixelSize,
          playerPixelSize,
        );
      }
    });
  });
  ctx.restore();
}

function drawStudents() {
  studentObstacles.forEach((student) => {
    const frame =
      Math.floor(student.animTimer * 15) % 2 === 0
        ? studentSpriteFrame1
        : studentSpriteFrame2;
    ctx.save();
    ctx.translate(
      Math.round(student.x + (student.direction === -1 ? student.width : 0)),
      Math.round(student.y),
    );
    ctx.scale(student.direction, 1);

    frame.forEach((row, y) => {
      [...row].forEach((pixel, x) => {
        if (pixel !== "." && studentColors[pixel]) {
          ctx.fillStyle = studentColors[pixel];
          ctx.fillRect(
            x * studentPixelSize,
            y * studentPixelSize,
            studentPixelSize,
            studentPixelSize,
          );
        }
      });
    });
    ctx.restore();
  });
}

function drawStudentWarning() {
  if (gameState !== "playing") return;
  const timeUntilSpawn = nextStudentSpawnTime - elapsedSeconds;
  if (
    elapsedSeconds >= studentUnlockTime - studentWarningDuration &&
    timeUntilSpawn > 0 &&
    timeUntilSpawn <= studentWarningDuration
  ) {
    const flash = Math.floor(timeUntilSpawn * 8) % 2 === 0;
    if (flash) {
      ctx.save();
      const warningY = roadTop - studentHeight - 14;
      ctx.font = "bold 16px sans-serif";
      ctx.textAlign = pendingStudentDirection === 1 ? "left" : "right";
      ctx.fillStyle = "#ffdd33";
      ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
      ctx.shadowBlur = 6;
      if (pendingStudentDirection === 1) {
        ctx.fillText("▶▶ ⚠ 학생들 뛰어오는 중! (점프 준비)", 16, warningY);
      } else {
        ctx.fillText("(점프 준비) ⚠ 학생들 뛰어오는 중! ◀◀", canvas.width - 16, warningY);
      }
      ctx.restore();
    }
  }
}

function drawSchool() {
  const width = canvas.width;
  const height = canvas.height;
  const centerX = width / 2;
  const outline = "#332442";
  const brick = "#a34f50";
  const roof = "#d8dfc4";
  const trim = "#858b79";

  // 학교 전체를 세로로 키워 기단이 회색 바닥 시작점에 닿게 합니다.
  const schoolTop = height * 0.21;
  const schoolBottom = height * 0.703;
  const schoolScaleY = (roadTop - height * 0.015) / (schoolBottom - schoolTop);
  ctx.save();
  ctx.translate(0, height * 0.015 - schoolTop * schoolScaleY);
  ctx.scale(1, schoolScaleY);

  // 굵은 외곽선과 계단형 지붕으로 픽셀풍 학교 실루엣을 만듭니다.
  ctx.fillStyle = outline;
  ctx.fillRect(width * 0.1, height * 0.47, width * 0.8, height * 0.24);
  ctx.fillRect(width * 0.32, height * 0.3, width * 0.36, height * 0.27);
  ctx.fillRect(width * 0.33, height * 0.28, width * 0.34, height * 0.03);
  ctx.fillRect(width * 0.37, height * 0.25, width * 0.26, height * 0.03);
  ctx.fillRect(width * 0.43, height * 0.22, width * 0.14, height * 0.03);
  ctx.fillRect(width * 0.48, height * 0.21, width * 0.04, height * 0.02);

  // 양쪽 날개와 가운데 교실을 붉은 벽돌색으로 채웁니다.
  ctx.fillStyle = brick;
  ctx.fillRect(width * 0.11, height * 0.48, width * 0.78, height * 0.2);
  ctx.fillRect(width * 0.34, height * 0.32, width * 0.32, height * 0.23);

  // 양쪽 지붕과 중앙 현관 위의 차양을 겹친 띠로 그립니다.
  ctx.fillStyle = outline;
  ctx.fillRect(width * 0.08, height * 0.43, width * 0.84, height * 0.055);
  ctx.fillRect(width * 0.33, height * 0.54, width * 0.34, height * 0.035);
  ctx.fillStyle = roof;
  ctx.fillRect(width * 0.09, height * 0.44, width * 0.82, height * 0.022);
  ctx.fillRect(width * 0.11, height * 0.47, width * 0.78, height * 0.018);
  ctx.fillRect(width * 0.34, height * 0.55, width * 0.32, height * 0.012);
  ctx.fillStyle = trim;
  ctx.fillRect(width * 0.09, height * 0.465, width * 0.82, height * 0.012);
  ctx.fillRect(width * 0.34, height * 0.565, width * 0.32, height * 0.012);

  // 중앙 지붕의 밝은 테두리와 시계를 그립니다.
  ctx.fillStyle = outline;
  ctx.beginPath();
  ctx.moveTo(width * 0.3, height * 0.33);
  ctx.lineTo(centerX, height * 0.24);
  ctx.lineTo(width * 0.7, height * 0.33);
  ctx.lineTo(width * 0.7, height * 0.35);
  ctx.lineTo(centerX, height * 0.27);
  ctx.lineTo(width * 0.3, height * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(width * 0.315, height * 0.33);
  ctx.lineTo(centerX, height * 0.255);
  ctx.lineTo(width * 0.685, height * 0.33);
  ctx.lineTo(width * 0.685, height * 0.34);
  ctx.lineTo(centerX, height * 0.27);
  ctx.lineTo(width * 0.315, height * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = outline;
  ctx.beginPath();
  ctx.arc(centerX, height * 0.33, width * 0.025, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.arc(centerX, height * 0.33, width * 0.018, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = outline;
  ctx.fillRect(centerX - width * 0.002, height * 0.318, width * 0.004, height * 0.013);
  ctx.fillRect(centerX, height * 0.329, width * 0.012, height * 0.004);

  // 날개 양쪽에 어두운 격자창을 배치합니다.
  const sideWindowRows = [0.505, 0.61];
  const sideWindowColumns = [0.16, 0.25, 0.71, 0.8];
  sideWindowRows.forEach((row) => {
    sideWindowColumns.forEach((column) => {
      const windowX = width * column;
      const windowY = height * row;
      ctx.fillStyle = outline;
      ctx.fillRect(
        windowX - width * 0.006,
        windowY - height * 0.006,
        width * 0.052,
        height * 0.052,
      );
      ctx.fillStyle = "#455064";
      ctx.fillRect(windowX, windowY, width * 0.04, height * 0.044);
      ctx.fillStyle = "#a87b86";
      ctx.fillRect(windowX, windowY + height * 0.02, width * 0.04, height * 0.006);
      ctx.fillRect(windowX + width * 0.018, windowY, width * 0.007, height * 0.044);
    });
  });

  // 중앙 위층의 세로 창문과 가운데 쌍문 현관을 그립니다.
  for (let column = 0; column < 4; column += 1) {
    const windowX = width * (0.385 + column * 0.06);
    ctx.fillStyle = outline;
    ctx.fillRect(windowX, height * 0.365, width * 0.032, height * 0.065);
    ctx.fillStyle = "#455064";
    ctx.fillRect(windowX + width * 0.007, height * 0.373, width * 0.018, height * 0.05);
  }
  ctx.fillStyle = outline;
  ctx.fillRect(centerX - width * 0.065, height * 0.57, width * 0.13, height * 0.13);
  ctx.fillStyle = "#d5aa68";
  ctx.fillRect(centerX - width * 0.055, height * 0.58, width * 0.11, height * 0.12);
  ctx.fillStyle = "#684a4d";
  ctx.fillRect(centerX - width * 0.004, height * 0.58, width * 0.008, height * 0.12);
  ctx.fillStyle = outline;
  ctx.fillRect(centerX - width * 0.04, height * 0.615, width * 0.012, height * 0.012);
  ctx.fillRect(centerX + width * 0.028, height * 0.615, width * 0.012, height * 0.012);

  // 건물 아래에 계단과 밝은 기단을 덧붙입니다.
  ctx.fillStyle = outline;
  ctx.fillRect(width * 0.09, height * 0.68, width * 0.82, height * 0.035);
  ctx.fillStyle = roof;
  ctx.fillRect(width * 0.105, height * 0.685, width * 0.79, height * 0.018);

  ctx.restore();
}

function resetObstacle(obstacle) {
  obstacle.x = obstacleRadius + Math.random() * (canvas.width - obstacleRadius * 2);
  obstacle.y = -obstacleRadius;
  obstacle.speedY =
    obstacleMinSpeed + Math.random() * (obstacleMaxSpeed - obstacleMinSpeed);
}

function createExplosion(x, y) {
  const particles = Array.from({ length: explosionParticleCount }, () => {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.5 + Math.random() * 3;
    return {
      x,
      y,
      speedX: Math.cos(angle) * speed * 60,
      speedY: Math.sin(angle) * speed * 60,
      size: 2 + Math.random() * 3,
      color: Math.random() < 0.5 ? "#ffd34e" : "#ff7043",
    };
  });
  explosions.push({ x, y, age: 0, particles });
}

function drawExplosions() {
  explosions.forEach((explosion) => {
    const progress = explosion.age / explosionDuration;
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = "#ffd34e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(explosion.x, explosion.y, 5 + progress * 24, 0, Math.PI * 2);
    ctx.stroke();

    explosion.particles.forEach((particle) => {
      ctx.fillStyle = particle.color;
      ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    });
  });
  ctx.globalAlpha = 1;
}

// 링 확장과 함께 위로 떠오르는 텍스트 이펙트를 그립니다.
function drawFloatingTextEffect(effects, duration, ringColor, textColor, text) {
  effects.forEach((effect) => {
    const progress = effect.age / duration;
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, 6 + progress * 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = textColor;
    ctx.font = "bold 18px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(text, effect.x, effect.y - 12 - progress * 20);
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = "start";
}

function drawHealEffects() {
  drawFloatingTextEffect(healEffects, healEffectDuration, "#20c957", "#20c957", "+1");
}

function drawShieldEffects() {
  drawFloatingTextEffect(shieldEffects, shieldEffectDuration, "#90a4ae", "#b0bec5", "+보호막");
}

// 화면 왼쪽 위에 디버그 정보를 작은 글씨로 표시합니다.
function drawDebugInfo() {
  if (!showDebug) return;

  const debugX = 18;
  const debugY = 98;
  const totalEnemies = obstacles.length + fastObstacles.length + studentObstacles.length;

  ctx.save();
  // 반투명 배경 패널
  ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
  ctx.fillRect(debugX - 6, debugY - 14, 180, 72);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
  ctx.lineWidth = 1;
  ctx.strokeRect(debugX - 6, debugY - 14, 180, 72);

  ctx.font = "12px monospace";
  ctx.fillStyle = "#00ffcc";
  ctx.fillText(`Player : (${Math.round(playerX)}, ${Math.round(playerY)})`, debugX, debugY);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`Enemies: ${totalEnemies} (기본:${obstacles.length}, 빠름:${fastObstacles.length})`, debugX, debugY + 16);
  ctx.fillText(`State  : ${gameState}`, debugX, debugY + 32);
  ctx.fillText(`Score  : ${Math.floor(score)}`, debugX, debugY + 48);
  ctx.restore();
}

// 시작 화면(제목, 목표, 환경 선택 버튼, 조작법, 시작 안내)을 그립니다.
function drawStartScreen() {
  ctx.save();
  ctx.fillStyle = "rgba(0, 0, 0, 0.68)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.textAlign = "center";

  // 게임 제목: 과제 피하기 (큰 글씨)
  ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 46px sans-serif";
  ctx.fillText("과제 피하기", canvas.width / 2, canvas.height / 2 - 95);

  // 목표 한 줄: 과제를 피해 살아남으세요!
  ctx.shadowBlur = 4;
  ctx.fillStyle = "#e0e0e0";
  ctx.font = "20px sans-serif";
  ctx.fillText("과제를 피해 살아남으세요!", canvas.width / 2, canvas.height / 2 - 45);

  // 플레이 환경 선택 질문
  ctx.fillStyle = "#ffd34e";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText("플레이 환경을 선택해 주세요", canvas.width / 2, canvas.height / 2 + 10);

  // PC 모드 버튼
  ctx.save();
  ctx.fillStyle = "rgba(33, 43, 54, 0.85)";
  ctx.strokeStyle = "#4da9e8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(modeButtons.pc.x, modeButtons.pc.y, modeButtons.pc.width, modeButtons.pc.height, 10);
  } else {
    ctx.rect(modeButtons.pc.x, modeButtons.pc.y, modeButtons.pc.width, modeButtons.pc.height);
  }
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 19px sans-serif";
  ctx.fillText("💻 PC (키보드)", modeButtons.pc.x + modeButtons.pc.width / 2, modeButtons.pc.y + 28);
  ctx.fillStyle = "#90caf9";
  ctx.font = "13px sans-serif";
  ctx.fillText("방향키 / WASD / Space", modeButtons.pc.x + modeButtons.pc.width / 2, modeButtons.pc.y + 50);

  // 모바일 모드 버튼
  ctx.fillStyle = "rgba(33, 43, 54, 0.85)";
  ctx.strokeStyle = "#48bb78";
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(modeButtons.mobile.x, modeButtons.mobile.y, modeButtons.mobile.width, modeButtons.mobile.height, 10);
  } else {
    ctx.rect(modeButtons.mobile.x, modeButtons.mobile.y, modeButtons.mobile.width, modeButtons.mobile.height);
  }
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 19px sans-serif";
  ctx.fillText("📱 모바일 (터치)", modeButtons.mobile.x + modeButtons.mobile.width / 2, modeButtons.mobile.y + 28);
  ctx.fillStyle = "#a3e635";
  ctx.font = "13px sans-serif";
  ctx.fillText("화면 오른쪽 밑 터치패드", modeButtons.mobile.x + modeButtons.mobile.width / 2, modeButtons.mobile.y + 50);
  ctx.restore();

  // 조작법 한 줄
  ctx.fillStyle = "#e0e0e0";
  ctx.font = "15px sans-serif";
  ctx.fillText("조작법: 방향키, WASD (모바일: 화면 터치 버튼)", canvas.width / 2, canvas.height / 2 + 105);

  // 아래쪽: 깜빡임 안내 문구
  if (Math.floor(Date.now() / 500) % 2 === 0) {
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText("모드를 선택하거나 아무 키나 눌러 시작", canvas.width / 2, canvas.height / 2 + 155);
  }

  ctx.restore();
}

// 화면 오른쪽 밑에 불투명한 회색 오른쪽, 왼쪽, 위방향키 터치패드를 그립니다.
function drawTouchControls() {
  if (!isMobileMode || gameState !== "playing") return;

  ctx.save();
  const buttons = [touchButtons.left, touchButtons.right, touchButtons.up];

  buttons.forEach((btn) => {
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(btn.x, btn.y, btn.width, btn.height, 10);
    } else {
      ctx.rect(btn.x, btn.y, btn.width, btn.height);
    }

    // 불투명한 회색 버튼 (터치 시 밝아지는 피드백)
    ctx.fillStyle = btn.active ? "rgba(160, 160, 160, 0.85)" : "rgba(75, 85, 99, 0.75)";
    ctx.fill();
    ctx.strokeStyle = btn.active ? "#ffffff" : "rgba(255, 255, 255, 0.45)";
    ctx.lineWidth = btn.active ? 3 : 2;
    ctx.stroke();

    // 화살표 표시
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 26px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(btn.label, btn.x + btn.width / 2, btn.y + btn.height / 2);
  });

  ctx.restore();
}

// 효과음을 재생합니다. (연속 재생을 위해 currentTime을 0으로 되감고, 에러 방지 처리)
function playSound(sound) {
  if (isMuted || !sound) return;
  try {
    sound.currentTime = 0;
    const playPromise = sound.play();
    if (playPromise !== undefined && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // 소리 파일이 없거나 브라우저 자동 재생 제한으로 실패해도 무시
      });
    }
  } catch (e) {
    // 에러 발생 시 게임 중단 방지
  }
}

// 좌표가 음소거 버튼 영역 내에 있는지 검사합니다.
function isMuteButtonClicked(coords) {
  const padding = 6;
  return (
    coords.x >= muteButton.x - padding &&
    coords.x <= muteButton.x + muteButton.width + padding &&
    coords.y >= muteButton.y - padding &&
    coords.y <= muteButton.y + muteButton.height + padding
  );
}

// 화면 오른쪽 위에 터치 가능한 음소거 버튼을 표시합니다.
function drawMuteStatus() {
  ctx.save();

  // 음소거 버튼 배경 (터치하기 쉬운 알약 버튼 형태)
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(muteButton.x, muteButton.y, muteButton.width, muteButton.height, 8);
  } else {
    ctx.rect(muteButton.x, muteButton.y, muteButton.width, muteButton.height);
  }

  ctx.fillStyle = isMuted ? "rgba(220, 53, 69, 0.4)" : "rgba(30, 41, 59, 0.55)";
  ctx.fill();
  ctx.strokeStyle = isMuted ? "rgba(239, 68, 68, 0.75)" : "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 13px sans-serif";
  ctx.shadowColor = "rgba(0, 0, 0, 0.7)";
  ctx.shadowBlur = 3;
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = 1;

  const centerX = muteButton.x + muteButton.width / 2;
  const centerY = muteButton.y + muteButton.height / 2;

  if (isMuted) {
    ctx.fillStyle = "#ff7675";
    ctx.fillText("🔇 음소거 [M]", centerX, centerY);
  } else {
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.fillText("🔊 소리 [M]", centerX, centerY);
  }

  ctx.restore();
}

// 회복 아이템의 원형 충돌 판정 영역을 테두리로 그립니다.
function drawCircleHitbox(x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
}

// 두 사각형이 가로와 세로 방향 모두에서 겹치는지 확인합니다.
function checkCollision(rectA, rectB) {
  return (
    rectA.x < rectB.x + rectB.width &&
    rectA.x + rectA.width > rectB.x &&
    rectA.y < rectB.y + rectB.height &&
    rectA.y + rectA.height > rectB.y
  );
}

// 원 중심과 반지름으로 적의 사각형 충돌 영역을 만듭니다.
function getEnemyHitbox(enemy) {
  return {
    x: enemy.x - obstacleRadius,
    y: enemy.y - obstacleRadius,
    width: obstacleRadius * 2,
    height: obstacleRadius * 2,
  };
}

// 게임 오버 처리 및 최고 점수 갱신/저장
function triggerGameOver() {
  gameState = "gameover";
  const finalScore = Math.floor(score);
  if (finalScore > highScore) {
    highScore = finalScore;
    isNewRecord = true;
    try {
      localStorage.setItem("highScore", String(highScore));
    } catch (e) {
      // localStorage 접근 불가 환경(시크릿 모드 등) 예외 방지
    }
  } else {
    isNewRecord = false;
  }
}

// 플레이어가 장애물에 부딪혔을 때 대미지 및 무적 깜빡임을 적용합니다.
function applyDamage(explosionX, explosionY) {
  playSound(hitSound);
  if (shields > 0) {
    shields -= 1; // 장애물에 맞았을 때 생명보다 보호막이 먼저 깎입니다.
  } else {
    lives = Math.max(0, lives - 1);
  }
  playerHitFlashFrames = playerHitFlashDuration;
  createExplosion(explosionX, explosionY);

  if (lives === 0) {
    triggerGameOver();
  }
}

// 원형 아이템과 플레이어 사각형의 충돌 여부를 확인합니다.
function checkCirclePlayerCollision(circleX, circleY, radius) {
  const closestX = Math.max(playerX, Math.min(circleX, playerX + playerWidth));
  const closestY = Math.max(playerY, Math.min(circleY, playerY + playerHeight));
  const distanceX = circleX - closestX;
  const distanceY = circleY - closestY;
  return distanceX * distanceX + distanceY * distanceY <= radius * radius;
}

// 이펙트의 시간을 갱신하고 유지 시간이 지난 이펙트를 정리합니다.
function updateEffects(effects, duration, deltaSeconds) {
  effects.forEach((effect) => {
    effect.age += deltaSeconds;
  });
  for (let index = effects.length - 1; index >= 0; index -= 1) {
    if (effects[index].age >= duration) {
      effects.splice(index, 1);
    }
  }
}

// 마우스나 터치 좌표를 캔버스의 실제 크기(800x600)와 화면 렌더링 크기 비율에 맞춰 보정합니다.
function getCanvasCoordinates(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  let clientX = 0;
  let clientY = 0;

  if (event.touches && event.touches.length > 0) {
    clientX = event.touches[0].clientX;
    clientY = event.touches[0].clientY;
  } else if (event.changedTouches && event.changedTouches.length > 0) {
    clientX = event.changedTouches[0].clientX;
    clientY = event.changedTouches[0].clientY;
  } else {
    clientX = event.clientX || 0;
    clientY = event.clientY || 0;
  }

  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY,
  };
}


// =========================================
// ⑤ 게임 루프
// =========================================
function gameLoop(timestamp) {
  const deltaSeconds =
    lastFrameTime === 0
      ? 1 / 60
      : Math.min((timestamp - lastFrameTime) / 1000, 0.05);
  lastFrameTime = timestamp;

  // 게임 상태와 관계없이 매 프레임 화면을 새로 그립니다.
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (gameState === "playing") {
    elapsedSeconds = Math.max(0, (Date.now() - startTime) / 1000);

    // 최소 속도 증가량 계산 (60초마다 30씩 증가)
    const speedIncrease =
      Math.floor(elapsedSeconds / obstacleSpeedIncreaseInterval) * obstacleSpeedIncrease;
    const currentMinSpeed = obstacleMinSpeed + speedIncrease;
    // 처음에는 초당 1점씩 증가하며, 최소 속도가 늘어날수록 점수 증가율도 비례하여 상승합니다.
    const scoreMultiplier = currentMinSpeed / obstacleMinSpeed;
    score += deltaSeconds * scoreMultiplier;

    const targetObstacleCount =
      obstacleCount + Math.floor(elapsedSeconds / obstacleIncreaseInterval);
    while (obstacles.length < targetObstacleCount) {
      obstacles.push({
        x: obstacleRadius + Math.random() * (canvas.width - obstacleRadius * 2),
        y: -obstacleRadius,
        speedY: obstacleMinSpeed + Math.random() * (obstacleMaxSpeed - obstacleMinSpeed),
      });
    }
    const currentTime = Date.now();
    while (currentTime >= nextFastObstacleSpawnTime) {
      const unlockedFastObstacleCount = Math.floor(
        (nextFastObstacleSpawnTime - startTime) /
          (fastObstacleUnlockInterval * 1000),
      );
      for (let index = 0; index < unlockedFastObstacleCount; index += 1) {
        fastObstacles.push({
          x: obstacleRadius + Math.random() * (canvas.width - obstacleRadius * 2),
          y: -obstacleRadius,
          speedY: fastObstacleSpeed,
        });
      }
      nextFastObstacleSpawnTime += fastObstacleSpawnInterval * 1000;
    }

    const currentPerformanceTime = performance.now();
    if (currentPerformanceTime - lastRecoveryItemSpawnTime >= recoveryItemSpawnInterval) {
      for (let index = 0; index < recoveryItemSpawnCount; index += 1) {
        recoveryItems.push({
          x: recoveryItemRadius + Math.random() * (canvas.width - recoveryItemRadius * 2),
          y: -recoveryItemRadius * (index * 2 + 1),
          speedY: obstacleMinSpeed + Math.random() * (obstacleMaxSpeed - obstacleMinSpeed),
        });
      }
      lastRecoveryItemSpawnTime = currentPerformanceTime;
    }

    // 보호막 아이템은 출현 빈도를 줄여 10초마다 1개씩 생성됩니다.
    if (currentPerformanceTime - lastShieldItemSpawnTime >= shieldItemSpawnInterval) {
      for (let index = 0; index < shieldItemSpawnCount; index += 1) {
        shieldItems.push({
          x: shieldItemRadius + Math.random() * (canvas.width - shieldItemRadius * 2),
          y: -shieldItemRadius * (index * 2 + 1),
          speedY: obstacleMinSpeed + Math.random() * (obstacleMaxSpeed - obstacleMinSpeed),
        });
      }
      lastShieldItemSpawnTime = currentPerformanceTime;
    }

    // 60초 이후부터 30초마다 랜덤한 시점에 지상 학생 장애물이 출현합니다.
    if (elapsedSeconds >= nextStudentSpawnTime) {
      studentObstacles.push({
        x: pendingStudentDirection === 1 ? -studentWidth : canvas.width,
        y: roadTop - studentHeight,
        width: studentWidth,
        height: studentHeight,
        speedX: pendingStudentDirection === 1 ? studentSpeed : -studentSpeed,
        direction: pendingStudentDirection,
        animTimer: 0,
        hit: false,
      });

      // 다음 20초 주기 내의 랜덤 출현 시점 예약
      const periodIndex = Math.floor((elapsedSeconds - studentUnlockTime) / studentInterval);
      const nextPeriodStart = studentUnlockTime + (periodIndex + 1) * studentInterval;
      nextStudentSpawnTime = nextPeriodStart + 2 + Math.random() * 14;
      pendingStudentDirection = Math.random() < 0.5 ? 1 : -1;
    }

    if (playerHitFlashFrames > 0) {
      playerHitFlashFrames = Math.max(0, playerHitFlashFrames - deltaSeconds);
    }

    // 누른 좌우 방향키에 따라 플레이어를 이동합니다.
    const moveX = Number(Boolean(keys.ArrowRight)) - Number(Boolean(keys.ArrowLeft));
    if (moveX !== 0) {
      playerFacing = moveX;
    }
    playerX = Math.max(
      0,
      Math.min(
        canvas.width - playerWidth,
        playerX + moveX * playerSpeed * deltaSeconds,
      ),
    );

    // 중력으로 세로 속도를 바꾸고 플레이어의 높이를 갱신합니다.
    playerVelocityY += gravity * deltaSeconds;
    playerY += playerVelocityY * deltaSeconds;
    if (playerY + playerHeight >= roadTop) {
      playerY = roadTop - playerHeight;
      playerVelocityY = 0;
      isOnGround = true;
    }

    // 일반 장애물을 아래로 이동합니다.
    obstacles.forEach((obstacle) => {
      obstacle.y += (obstacle.speedY + speedIncrease) * deltaSeconds;
    });

    // 빠른 장애물도 이동한 뒤 충돌 여부를 확인합니다.
    fastObstacles.forEach((obstacle) => {
      obstacle.y += obstacle.speedY * deltaSeconds;
    });

    // 일반 적과 빠른 적을 enemies 배열로 모아 사각형 충돌을 확인합니다.
    const enemies = [...obstacles, ...fastObstacles];
    const playerHitbox = {
      x: playerX,
      y: playerY,
      width: playerWidth,
      height: playerHeight,
    };
    enemies.forEach((enemy) => {
      if (
        gameState === "playing" &&
        playerHitFlashFrames === 0 &&
        checkCollision(playerHitbox, getEnemyHitbox(enemy))
      ) {
        applyDamage(enemy.x, enemy.y);

        if (fastObstacles.includes(enemy)) {
          fastObstacles.splice(fastObstacles.indexOf(enemy), 1);
        } else {
          resetObstacle(enemy);
        }
      }
    });

    // 충돌 검사가 끝난 뒤 바닥에 닿은 적을 재배치하거나 제거합니다.
    obstacles.forEach((obstacle) => {
      if (obstacle.y + obstacleRadius >= roadTop) {
        createExplosion(obstacle.x, obstacle.y);
        resetObstacle(obstacle);
      }
    });
    for (let index = fastObstacles.length - 1; index >= 0; index -= 1) {
      const obstacle = fastObstacles[index];
      if (obstacle.y + obstacleRadius >= roadTop) {
        createExplosion(obstacle.x, obstacle.y);
        fastObstacles.splice(index, 1);
      }
    }

    // 회복 아이템을 아래로 내리고, 플레이어가 닿으면 목숨을 회복합니다.
    for (
      let index = recoveryItems.length - 1;
      index >= 0 && gameState === "playing";
      index -= 1
    ) {
      const recoveryItem = recoveryItems[index];
      recoveryItem.y += recoveryItem.speedY * deltaSeconds;

      const touchesPlayer = checkCirclePlayerCollision(
        recoveryItem.x,
        recoveryItem.y,
        recoveryItemRadius,
      );

      if (touchesPlayer) {
        playSound(lifeupSound); // 목숨 증가 아이템 획득 효과음 재생
        if (lives < 3) {
          lives += 1;
          healEffects.push({
            x: playerX + playerWidth / 2,
            y: playerY + playerHeight / 2,
            age: 0,
          });
        }
        recoveryItems.splice(index, 1);
      } else if (recoveryItem.y + recoveryItemRadius >= roadTop) {
        recoveryItems.splice(index, 1);
      }
    }

    // 보호막 아이템을 아래로 내리고, 플레이어가 닿으면 보호막을 충전합니다.
    for (
      let index = shieldItems.length - 1;
      index >= 0 && gameState === "playing";
      index -= 1
    ) {
      const shieldItem = shieldItems[index];
      shieldItem.y += shieldItem.speedY * deltaSeconds;

      const touchesPlayer = checkCirclePlayerCollision(
        shieldItem.x,
        shieldItem.y,
        shieldItemRadius,
      );

      if (touchesPlayer) {
        shields += 1; // 보호막을 먹으면 먹을수록 증가합니다.
        shieldEffects.push({
          x: playerX + playerWidth / 2,
          y: playerY + playerHeight / 2,
          age: 0,
        });
        shieldItems.splice(index, 1);
      } else if (shieldItem.y + shieldItemRadius >= roadTop) {
        shieldItems.splice(index, 1);
      }
    }

    // 학생 장애물을 가로로 이동하고, 점프하지 않은 플레이어와의 충돌을 검사합니다.
    for (let index = studentObstacles.length - 1; index >= 0; index -= 1) {
      const student = studentObstacles[index];
      student.x += student.speedX * deltaSeconds;
      student.animTimer += deltaSeconds;

      // 플레이어와 충돌 검사 (지상에 서 있으면 무조건 닿고, 점프하면 피할 수 있음)
      if (
        gameState === "playing" &&
        playerHitFlashFrames === 0 &&
        !student.hit &&
        checkCollision(playerHitbox, student)
      ) {
        student.hit = true;
        applyDamage(playerX + playerWidth / 2, playerY + playerHeight / 2);
      }

      // 화면 밖으로 완전히 벗어나면 학생 장애물 제거
      if (
        (student.direction === 1 && student.x > canvas.width + 60) ||
        (student.direction === -1 && student.x + student.width < -60)
      ) {
        studentObstacles.splice(index, 1);
      }
    }
  }

  // 계산: 폭발 파편을 퍼뜨리고 시간이 지난 효과를 정리합니다.
  if (gameState === "playing") {
    explosions.forEach((explosion) => {
      explosion.age += deltaSeconds;
      explosion.particles.forEach((particle) => {
        particle.x += particle.speedX * deltaSeconds;
        particle.y += particle.speedY * deltaSeconds;
        particle.speedY += explosionGravity * deltaSeconds;
      });
    });
    for (let index = explosions.length - 1; index >= 0; index -= 1) {
      if (explosions[index].age >= explosionDuration) {
        explosions.splice(index, 1);
      }
    }
    updateEffects(healEffects, healEffectDuration, deltaSeconds);
    updateEffects(shieldEffects, shieldEffectDuration, deltaSeconds);

    // 구름은 플레이 중에만 천천히 움직입니다.
    clouds.forEach((cloud) => {
      const cloudWidth = canvas.width * cloud.size;
      cloud.x += cloud.speedX * deltaSeconds;
      if (cloud.x - cloudWidth / 2 > canvas.width) {
        cloud.x = -cloudWidth / 2;
      }
    });
  }

  // 그리기: 하늘, 회색 바다, 장애물, 플레이어와 상태 표시를 그립니다.
  ctx.fillStyle = skyGradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 학교를 그리기 전에 구름을 그려 배경 뒤에 보이게 합니다.
  clouds.forEach(drawCloud);
  drawSchool();

  ctx.fillStyle = "gray";
  ctx.fillRect(0, roadTop, canvas.width, roadHeight);

  ctx.fillStyle = "red";
  obstacles.forEach((obstacle) => {
    ctx.beginPath();
    ctx.arc(obstacle.x, obstacle.y, obstacleRadius, 0, Math.PI * 2);
    ctx.fill();
  });
  fastObstacles.forEach((obstacle) => {
    ctx.beginPath();
    ctx.arc(obstacle.x, obstacle.y, obstacleRadius, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = "#20c957";
  recoveryItems.forEach((recoveryItem) => {
    ctx.beginPath();
    ctx.arc(recoveryItem.x, recoveryItem.y, recoveryItemRadius, 0, Math.PI * 2);
    ctx.fill();
  });

  // 보호막 아이템 (회색)
  shieldItems.forEach((shieldItem) => {
    ctx.fillStyle = "#90a4ae";
    ctx.beginPath();
    ctx.arc(shieldItem.x, shieldItem.y, shieldItemRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#cfd8dc";
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // 지상 학생 장애물 그리기
  drawStudents();

  drawPlayer();

  // 모바일 모드 시 화면 오른쪽 밑에 불투명 회색 방향키 터치패드 그리기
  drawTouchControls();

  // 충돌 판정에 사용하는 플레이어, 적, 회복 아이템, 보호막 아이템, 학생 장애물의 영역을 표시합니다.
  if (showDebug || showHitbox) {
    ctx.strokeStyle = "red";
    ctx.lineWidth = 1;
    ctx.strokeRect(playerX, playerY, playerWidth, playerHeight);
    [...obstacles, ...fastObstacles].forEach((enemy) => {
      const hitbox = getEnemyHitbox(enemy);
      ctx.strokeRect(hitbox.x, hitbox.y, hitbox.width, hitbox.height);
    });
    recoveryItems.forEach((recoveryItem) => {
      drawCircleHitbox(recoveryItem.x, recoveryItem.y, recoveryItemRadius);
    });
    shieldItems.forEach((shieldItem) => {
      drawCircleHitbox(shieldItem.x, shieldItem.y, shieldItemRadius);
    });
    studentObstacles.forEach((student) => {
      ctx.strokeRect(student.x, student.y, student.width, student.height);
    });
  }

  // 그리기: 충돌 지점에 퍼져 나가는 고리와 불꽃 파편을 그립니다.
  drawExplosions();
  drawHealEffects();
  drawShieldEffects();
  drawStudentWarning();

  // 맨 위 중앙: 진행 시간 표시 (MM:SS)
  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = Math.floor(elapsedSeconds % 60);
  const formattedTime = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  ctx.save();
  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = 1;
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText(`진행 시간: ${formattedTime}`, canvas.width / 2, 35);
  ctx.restore();

  ctx.fillStyle = "red";
  ctx.font = "26px sans-serif";
  ctx.fillText("♥", 18, 36);
  ctx.fillStyle = "white";
  ctx.font = "20px sans-serif";
  ctx.fillText(String(lives), 50, 35);

  // 플레이어가 보호막을 획득했을 때 목숨 숫자 옆에 회색으로 x1, x2... 표시
  if (shields > 0) {
    const livesWidth = ctx.measureText(String(lives)).width;
    ctx.fillStyle = "#b0bec5";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(`x${shields}`, 50 + livesWidth + 8, 35);
  }

  const displayScore = Math.floor(score);
  const scoreText = `점수: ${displayScore}`;
  ctx.fillStyle = "white";
  ctx.font = "20px sans-serif";
  ctx.fillText(scoreText, 18, 68);

  const currentSpeedIncrease =
    Math.floor(elapsedSeconds / obstacleSpeedIncreaseInterval) * obstacleSpeedIncrease;
  const currentMultiplier = (obstacleMinSpeed + currentSpeedIncrease) / obstacleMinSpeed;
  if (currentMultiplier > 1) {
    const textWidth = ctx.measureText(scoreText).width;
    ctx.font = "bold 15px sans-serif";
    ctx.fillStyle = "#ffd34e";
    ctx.fillText(`(x${currentMultiplier.toFixed(1)})`, 24 + textWidth, 68);
  }

  // 화면 오른쪽 위에 최고 점수 작게 표시
  ctx.save();
  ctx.textAlign = "right";
  ctx.font = "bold 14px sans-serif";
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = 1;
  ctx.fillStyle = "#ffd34e";
  ctx.fillText(`👑 최고 점수: ${highScore}`, canvas.width - 18, 58);
  ctx.restore();

  // 화면 왼쪽 위에 디버그 정보 표시
  drawDebugInfo();

  if (gameState === "start") {
    drawStartScreen();
  }

  if (gameState === "paused") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = "center";
    ctx.fillStyle = "white";
    ctx.font = "bold 44px sans-serif";
    ctx.fillText("일시정지", canvas.width / 2, canvas.height / 2 - 15);
    ctx.font = "18px sans-serif";
    ctx.fillStyle = "#e0e0e0";
    ctx.fillText("P 키(또는 ESC)를 눌러 계속하기", canvas.width / 2, canvas.height / 2 + 30);
    ctx.textAlign = "start";
  }

  if (gameState === "gameover") {
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0, 0, 0, 0.7)";
    ctx.shadowBlur = 5;
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 1;

    ctx.fillStyle = "white";
    ctx.font = "bold 48px sans-serif";
    ctx.fillText("GAME OVER", canvas.width / 2, canvas.height / 2 - 50);

    // 최고 점수를 새로 세웠을 때 신기록 표시
    if (isNewRecord) {
      ctx.fillStyle = "#ffeb3b";
      ctx.font = "bold 20px sans-serif";
      ctx.fillText("🎉 신기록 달성! 🎉", canvas.width / 2, canvas.height / 2 - 12);
    }

    ctx.fillStyle = "white";
    ctx.font = "24px sans-serif";
    ctx.fillText(`최종 점수: ${displayScore}`, canvas.width / 2, canvas.height / 2 + 24);

    ctx.font = "20px sans-serif";
    ctx.fillStyle = "#ffd34e";
    ctx.fillText(`최고 점수: ${highScore}`, canvas.width / 2, canvas.height / 2 + 54);

    ctx.font = "18px sans-serif";
    ctx.fillStyle = "#e0e0e0";
    ctx.fillText(`진행 시간: ${formattedTime}`, canvas.width / 2, canvas.height / 2 + 84);

    ctx.font = "18px sans-serif";
    ctx.fillStyle = "white";
    ctx.fillText("R 키를 눌러 다시 시작", canvas.width / 2, canvas.height / 2 + 122);
    ctx.restore();
  }

  // 화면 구석(오른쪽 위)에 음소거 상태를 작게 표시합니다.
  drawMuteStatus();

  requestAnimationFrame(gameLoop);
}


// =========================================
// ⑥ 시동
// =========================================
resetGame();
gameState = "start";
requestAnimationFrame(gameLoop);

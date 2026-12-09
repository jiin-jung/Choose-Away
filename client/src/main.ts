import './style.css';
import { KeyboardInput, type InputAction } from './engine/input.ts';
import { IslandView, sites } from './engine/island.ts';
import { HouseView } from './engine/house.ts';
import {
  BAG_LIMIT, DAY_TICKS, PACK_TICKS, TICKS_PER_SECOND, BRANCH_HITS, WOOD_LIMIT, SurvivalSession, endings, islandSeed,
  items, makeIsland, siteNames, type Ending, type ItemId, type Site,
} from './simulation/session.ts';
import { BrowserStorageAdapter } from './storage/storage.ts';

type Phase = 'title' | 'tutorial' | 'packing' | 'intro' | 'play' | 'ending';
type Panel = 'start' | 'pause' | 'site' | 'bag' | 'journal' | null;

const seed = islandSeed();
const island = makeIsland(seed);
const storage = new BrowserStorageAdapter();
const log: { tutorial?: boolean; endings?: Partial<Record<Ending, true>> } = {};
void storage.get<typeof log>('choose-away.log').then(saved => Object.assign(log, saved)).catch(() => undefined);
const saveLog = () => void storage.set('choose-away.log', log).catch(() => undefined);

const app = document.querySelector<HTMLElement>('#app')!;
app.innerHTML = `
  <div id="viewport"></div>
  <div id="markers" aria-hidden="true"></div>
  <div id="weather" aria-hidden="true"></div>
  <div id="shade"></div>
  <main id="title" class="screen title-screen">
    <header class="masthead"><span class="waypoint" aria-hidden="true">✦</span><span>플레이테스트 빌드</span></header>
    <div class="hero">
      <p class="kicker"><span></span> 선택의 표류기</p>
      <h1>CHOOSE<br>AWAY<span>.</span></h1>
      <p class="hero-description">택시가 오기 전 60초 동안 집 안에서 짐을 챙기세요.<br class="wide-only"> 무인도에 도착하면 그 가방으로 살아남아야 합니다.</p>
      <button id="play-button" class="primary" data-do="start">플레이 시작 <span aria-hidden="true">↗</span></button>
      <p class="desktop-note">키보드와 마우스로 플레이</p>
      <p id="webgl-error" role="alert" hidden></p>
    </div>
    <footer class="hero-footer"><span><i></i>오늘의 섬 <strong>${seed.replaceAll('-', '.')}</strong></span><span>첫 탈출 경로 <strong>수색기 구조</strong></span></footer>
  </main>
  <section id="tutorial" class="screen centered" hidden aria-labelledby="tutorial-heading">
    <div class="paper brief">
      <p class="kicker">출발 전날</p>
      <h2 id="tutorial-heading">내일 아침, 공항으로.</h2>
      <dl class="keys">
        <div><dt><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> / <kbd>Shift</kbd></dt><dd>이동 / 달리기</dd></div>
        <div><dt>마우스 / <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd></dt><dd>둘러보기</dd></div>
        <div><dt><kbd>E</kbd> / 클릭</dt><dd>바라본 물건 집기</dd></div>
        <div><dt><kbd>Q</kbd></dt><dd>마지막 물건 제자리에 두기</dd></div>
        <div><dt><kbd>B</kbd> / <kbd>J</kbd></dt><dd>인벤토리 / 야전 기록</dd></div>
        <div><dt><kbd>ESC</kbd></dt><dd>일시정지</dd></div>
      </dl>
      <p>비행기 출발 두 시간 전. 택시가 오기까지 1분 동안 집 안을 돌아다니며 물건을 챙기세요.</p>
      <button class="primary" data-do="pack">출발 당일로 <span aria-hidden="true">↗</span></button>
    </div>
  </section>
  <section id="packing" class="screen hud packing-hud" hidden aria-labelledby="packing-heading">
    <div class="packing-top">
      <div class="departure-sign">
        <p class="kicker">출발 당일 · 집</p>
        <h2 id="packing-heading">비행기까지 2시간</h2>
      </div>
      <div class="countdown" id="pack-countdown">
        <span>택시 도착까지</span><strong id="pack-time">01:00</strong>
        <div class="pack-meter" aria-hidden="true"><i id="pack-meter-fill"></i></div>
      </div>
    </div>
    <div class="reticle" id="pack-reticle" aria-hidden="true"></div>
    <div class="field-center packing-center">
      <button id="pack-interaction" class="interaction" data-do="pack-interact" hidden></button>
      <p id="pack-notice" class="field-toast" role="status" hidden></p>
    </div>
    <aside id="pack-tv" class="room-tv" hidden>
      <p class="kicker">거실 TV · ${island.hint.program}</p>
      <p>“${island.hint.text}”</p>
    </aside>
    <footer class="pack-hud-footer">
      <div class="pack-bag"><p>기내용 캐리어 <strong id="bag-count" aria-live="polite">0 / ${BAG_LIMIT}칸</strong></p>
      <div id="pack-slots" class="slots">${'<span>–</span>'.repeat(BAG_LIMIT)}</div></div>
      <div class="pack-help"><span id="pack-help-look" hidden>마우스로 둘러보기</span><span><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> 이동 · <kbd>Shift</kbd> 달리기</span><span><kbd>E</kbd> 담기 · <kbd>Q</kbd> 다시 두기</span></div>
    </footer>
  </section>
  <section id="packing-controls" class="centered overlay" hidden role="dialog" aria-modal="true" aria-labelledby="packing-controls-title">
    <div class="paper modal">
      <p class="kicker">비행기 출발 2시간 전</p>
      <h2 id="packing-controls-title">택시가 1분 뒤에 와!</h2>
      <p class="pointer-hint" id="packing-controls-hint">마우스로 둘러보고, 물건을 바라본 채 E를 누르거나 클릭하세요.</p>
      <div class="button-row"><button class="primary" data-do="pack-free">마우스로 계속 <span aria-hidden="true">↗</span></button><button class="ghost" data-do="pack-mouse">마우스 잠그기</button></div>
    </div>
  </section>
  <section id="intro" class="screen centered blackout" hidden aria-labelledby="intro-heading">
    <div class="crash">
      <p class="kicker">제01장 · 불시착</p>
      <h2 id="intro-heading">눈앞에 낯선 해안이 펼쳐진다.</h2>
      <p id="crash-summary"></p>
      <button class="primary" data-do="enter">해변에서 눈뜨기 <span aria-hidden="true">↗</span></button>
    </div>
  </section>
  <section id="play" class="screen hud" hidden aria-label="섬 탐험">
    <div class="hud-top">
      <div class="clock-box"><strong id="field-location"></strong><span id="field-time"></span></div>
      <div class="compass"><span></span><strong id="heading">북</strong><span></span></div>
      <div class="weather-box"><span id="conditions"></span><button class="ghost hud-button" data-do="pause" aria-label="일시정지">Ⅱ</button></div>
    </div>
    <div class="survival" id="survival">
      ${Object.entries({ water: '수분', food: '허기', spirit: '정신', health: '체력' }).map(([id, label]) => `
        <div class="stat"><span>${label}</span><meter aria-label="${label}" id="stat-${id}" min="0" max="100" value="100"></meter></div>
      `).join('')}
    </div>
    <div class="reticle" aria-hidden="true"></div>
    <div class="field-center">
      <p id="field-alert" class="field-alert" hidden></p>
      <p id="tree-action" class="tree-action" hidden></p>
      <button id="interaction" class="interaction" data-do="interact" hidden></button>
      <p id="field-toast" class="field-toast" role="status" hidden></p>
    </div>
    <footer class="hud-footer">
      <p id="objective"></p>
      <div class="field-kit">
        <button id="equip-club" class="kit-slot" data-do="club" aria-label="손에 든 장비" aria-pressed="false"><kbd>1</kbd><span id="club-label">맨손</span></button>
        <button class="kit-slot kit-bag" data-do="bag"><kbd>B</kbd><span>인벤토리</span><strong id="kit-wood">목재 0</strong></button>
      </div>
      <div class="hud-nav"><span class="sprint-hint"><kbd>Shift</kbd> 달리기</span><button class="ghost hud-button" data-do="journal"><kbd>J</kbd> 기록</button></div>
    </footer>
  </section>
  <section id="game-panel" class="centered overlay" hidden role="dialog" aria-modal="true" aria-label="섬 메뉴">
    <div class="paper modal" id="panel-content" tabindex="-1"></div>
  </section>
  <section id="ending" class="screen centered ending-screen" hidden aria-labelledby="ending-heading">
    <div class="paper ending-card">
      <p id="ending-type" class="kicker"></p>
      <h2 id="ending-heading"></h2>
      <p id="ending-detail"></p>
      <div class="ending-result"><span>플레이 기록</span><strong id="ending-time"></strong></div>
      <p id="ending-collection"></p>
      <div class="button-row"><button class="primary" data-do="retry">다시 가방 싸기 <span aria-hidden="true">↗</span></button><button class="ghost" data-do="title">처음 화면</button></div>
    </div>
  </section>
`;

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const sections = Object.fromEntries([...app.querySelectorAll<HTMLElement>('.screen')].map(section => [section.id, section])) as Record<Phase, HTMLElement>;
const viewport = get('viewport');
let view: IslandView | null = null;
let house: HouseView | null = null;
try {
  view = new IslandView(viewport, get('markers'), seed);
  house = new HouseView(island.hint);
} catch (error) {
  console.error('WebGL initialization failed', error);
  get<HTMLButtonElement>('play-button').disabled = true;
  get('webgl-error').textContent = '3D 화면을 열 수 없습니다. WebGL이 활성화된 데스크톱 브라우저에서 다시 열어 주세요.';
  get('webgl-error').hidden = false;
}

let phase: Phase = 'title';
let panel: Panel = null;
let freeLook = true;
let pointer: { x: number; y: number } | undefined;
let lockTimer = 0;
let packStart: number | null = null;
let packingActive = false;
let packNoticeUntil = 0;
let tvUntil = 0;
const PACK_SECONDS = PACK_TICKS / TICKS_PER_SECOND;
const packed = new Set<ItemId>();
let run: SurvivalSession | null = null;
let previousTime = performance.now();
let paintTime = 0;
let remainder = 0;
let toastNotice = '';
let toastUntil = 0;
let panelSignature = '';
let activeSite: Site | null = null;
const clockFormat = (seconds: number) => {
  const minute = Math.floor(seconds / 60).toString().padStart(2, '0');
  return `${minute}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;
};

function changePhase(next: Phase) {
  phase = next;
  app.dataset.phase = phase;
  for (const [id, section] of Object.entries(sections)) section.hidden = id !== phase;
  if (phase !== 'play') get('game-panel').hidden = true;
  if (phase !== 'packing') get('packing-controls').hidden = true;
  if (phase !== 'play' && phase !== 'packing') sections[phase].querySelector('button')?.focus();
}
app.dataset.phase = phase;

function paintBag() {
  get('bag-count').textContent = `${packed.size} / ${BAG_LIMIT}칸`;
  const picked = [...packed];
  [...get('pack-slots').children].forEach((slot, index) => {
    const item = picked[index];
    slot.textContent = item ? items[item].icon : '–';
    slot.setAttribute('aria-label', item ? items[item].name : '빈칸');
    slot.classList.toggle('filled', Boolean(item));
  });
  house?.setPacked(packed);
}

function showPackingControls() {
  packingActive = false;
  pointer = undefined;
  input.clear();
  sections.packing.inert = true;
  get('pack-reticle').hidden = true;
  get('pack-interaction').hidden = true;
  get('packing-controls').hidden = false;
  get('packing-controls-title').textContent = packStart === null ? '택시가 1분 뒤에 와!' : '택시가 오고 있어요.';
  get('packing-controls-hint').textContent = packStart === null
    ? '마우스로 둘러보고, 물건을 바라본 채 E를 누르거나 클릭하세요.'
    : '둘러보기를 다시 시작하세요. 택시 도착까지 시간은 계속 흐릅니다.';
  get('packing-controls').querySelector('button')?.focus();
}

function activatePacking() {
  packStart ??= performance.now();
  packingActive = true;
  pointer = undefined;
  input.clear();
  sections.packing.inert = false;
  get('pack-reticle').hidden = false;
  get('pack-help-look').hidden = !freeLook;
  get('packing-controls').hidden = true;
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function startPacking() {
  if (!view || !house) return;
  log.tutorial = true;
  saveLog();
  packed.clear();
  view.reset();
  house.reset();
  run = null;
  packStart = null;
  packNoticeUntil = 0;
  tvUntil = 0;
  changePhase('packing');
  get('pack-time').textContent = clockFormat(PACK_SECONDS);
  get('pack-meter-fill').style.width = '100%';
  get('pack-countdown').classList.remove('urgent');
  get('pack-tv').hidden = true;
  get('pack-notice').hidden = true;
  paintBag();
  if (freeLook) activatePacking();
  else {
    showPackingControls();
    requestMouseLock();
  }
}

function depart(now: number, expired = false) {
  if (phase !== 'packing' || packStart === null) return;
  run = new SurvivalSession(island, packed, (now - packStart) / 1000 * TICKS_PER_SECOND);
  remainder = 0;
  toastNotice = '';
  toastUntil = 0;
  activeSite = null;
  packingActive = false;
  pointer = undefined;
  input.clear();
  get('crash-summary').textContent = expired
    ? '택시가 도착했다. 공항에서 겨우 비행기에 올랐지만, 비행기는 태풍을 만났다.'
    : '현관을 나서 공항으로 향했다. 비행기는 태풍을 만났고, 눈을 뜨니 가방 하나가 곁에 있었다.';
  changePhase('intro');
  if (document.pointerLockElement) document.exitPointerLock();
}

function packNotice(message: string) {
  get('pack-notice').textContent = message;
  packNoticeUntil = performance.now() + 2100;
}

function canPackAt(now: number) {
  if (!packingActive || packStart === null) return false;
  if (now - packStart < PACK_SECONDS * 1000) return true;
  depart(now, true);
  return false;
}

function packInteract() {
  const now = performance.now();
  if (!canPackAt(now) || !house) return false;
  const target = house.target(packed);
  if (!target) return false;
  if (target === 'door') depart(now);
  else if (target === 'tv') tvUntil = now + 6500;
  else if (packed.size >= BAG_LIMIT) packNotice('캐리어가 가득 찼어요. Q로 마지막 물건을 내려놓을 수 있어요.');
  else {
    packed.add(target);
    paintBag();
    packNotice(`${items[target].name} · 가방에 담았어요.`);
  }
  return true;
}

function returnItem() {
  const last = [...packed].at(-1);
  if (!canPackAt(performance.now()) || !last) return false;
  packed.delete(last);
  paintBag();
  packNotice(`${items[last].name} · 제자리에 두었어요.`);
  return true;
}

function setPanel(next: Panel) {
  panel = next;
  pointer = undefined;
  panelSignature = '';
  input.clear();
  app.dataset.panel = next ?? '';
  get('game-panel').hidden = !next;
  sections.play.inert = Boolean(next);
  if (next && document.pointerLockElement) document.exitPointerLock();
  if (!next) {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    return;
  }
  paintPanel();
  const content = get('panel-content');
  (content.querySelector<HTMLButtonElement>('button:not(:disabled)') ?? content).focus();
}

function resume(withFreeLook = freeLook) {
  if (phase !== 'play' || !view) return;
  freeLook = withFreeLook;
  if (run?.work) {
    setPanel('site');
    return;
  }
  if (withFreeLook) {
    setPanel(null);
    return;
  }
  const canvas = view.renderer.domElement;
  if (document.pointerLockElement === canvas) {
    setPanel(null);
    return;
  }
  setPanel('start');
  requestMouseLock();
}

function requestMouseLock() {
  const canvas = view?.renderer.domElement;
  if (!canvas) return;
  window.clearTimeout(lockTimer);
  const request = window.setTimeout(() => finishMouseLock(false, request), 700);
  lockTimer = request;
  try {
    void Promise.resolve(canvas.requestPointerLock()).catch(() => finishMouseLock(false, request));
  } catch {
    finishMouseLock(false, request);
  }
}

function interact() {
  if (phase !== 'play' || !run || !view) return false;
  if (panel === 'site' || panel === 'bag' || panel === 'journal') {
    if (run.work) return false;
    resume();
    return true;
  }
  if (panel || !view.nearby) return false;
  activeSite = view.nearby;
  run.at = activeSite;
  setPanel('site');
  return true;
}

function toggleClub() {
  if (phase !== 'play' || !run || (panel && panel !== 'bag')) return false;
  if (!run.hasClub) {
    if (!panel) setPanel('bag');
    return true;
  }
  run.clubEquipped = !run.clubEquipped;
  paintField();
  return true;
}

function useHand() {
  if (phase !== 'play' || panel || !run || !view) return false;
  const target = run.clubEquipped ? undefined : view.aimBranch();
  const result = run.useHand(target);
  if (!result) return false;
  view.strike(result === 'swing' ? undefined : target, result === 'gathered');
  paintField();
  return true;
}

const input = new KeyboardInput((action: InputAction) => {
  if (phase === 'packing' && packingActive) {
    if (action === 'INTERACT') return packInteract();
    if (action === 'RETURN_ITEM') return returnItem();
    return true;
  }
  if (phase !== 'play' || !run) return false;
  if (action === 'INTERACT') return interact();
  if (action === 'USE_HAND') return useHand();
  if (action === 'TOGGLE_CLUB') return toggleClub();
  if (action === 'OPEN_BAG' || action === 'OPEN_NOTEBOOK') {
    if (run.work || panel === 'start' || panel === 'pause') return false;
    const next = action === 'OPEN_BAG' ? 'bag' : 'journal';
    if (panel === next) resume();
    else setPanel(next);
    return true;
  }
  return !panel;
});

function finishMouseLock(locked: boolean, request: number) {
  if (!request || lockTimer !== request) return;
  window.clearTimeout(lockTimer);
  lockTimer = 0;
  freeLook = !locked;
  if (phase === 'packing' && !packingActive) activatePacking();
  if (phase === 'play' && panel === 'start') setPanel(null);
}

document.addEventListener('pointerlockerror', () => finishMouseLock(false, lockTimer));
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === view?.renderer.domElement;
  if (locked) {
    if (phase !== 'packing' && phase !== 'play') {
      document.exitPointerLock();
      return;
    }
    if (lockTimer) finishMouseLock(true, lockTimer);
    else if (freeLook) document.exitPointerLock();
    return;
  }
  if (freeLook) return;
  if (phase === 'packing' && packingActive) showPackingControls();
  if (phase === 'play' && !panel) setPanel('pause');
});

function lookTarget() {
  if (phase === 'packing' && packingActive) return house;
  if (phase === 'play' && !panel) return view;
  return null;
}

document.addEventListener('mousemove', event => {
  const target = lookTarget();
  if (!target) return;
  if (document.pointerLockElement === view?.renderer.domElement) {
    target.look(event.movementX * .0028, event.movementY * .0028);
    return;
  }
  if (!freeLook) return;
  if (event.target instanceof Element && event.target.closest('button')) {
    pointer = undefined;
    return;
  }
  const previous = pointer;
  pointer = { x: event.clientX, y: event.clientY };
  if (previous) target.look((pointer.x - previous.x) * .0033, (pointer.y - previous.y) * .0033);
});
document.documentElement.addEventListener('mouseleave', () => { pointer = undefined; });
window.addEventListener('blur', () => { pointer = undefined; });

function lookAtEdge(step: number) {
  if (!freeLook || !pointer) return;
  const edge = Math.min(48, window.innerWidth * .1);
  const turn = (Math.max(0, pointer.x - (window.innerWidth - edge)) - Math.max(0, edge - pointer.x)) / edge;
  if (turn) lookTarget()?.look(turn * step * 1.55, 0);
}

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (phase === 'packing' && freeLook && packingActive) {
    event.preventDefault();
    showPackingControls();
  }
  if (phase !== 'play' || (!freeLook && !panel) || panel === 'pause') return;
  event.preventDefault();
  setPanel('pause');
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && phase === 'play' && (!panel || panel === 'site' || panel === 'bag' || panel === 'journal')) {
    setPanel('pause');
  }
});

const fieldDirections: Record<Site, string> = {
  wreck: '남쪽 · 부서진 기체에 마른 나무가 남아 있다.',
  palms: '잔해에서 북서쪽 · 코코넛과 젖은 야자 잎.',
  stream: '야자수 숲에서 북쪽 · 바위 사이에 샘이 솟는다.',
  wood: '잔해에서 서쪽 · 해안에서 유목을 모을 수 있다.',
  beach: '유목 해안에서 북서쪽 · 밀물선 위에서 구조 신호를 보낸다.',
};
const siteDetails: Record<Site, string> = {
  wreck: '바다 쪽으로 밀린 동체 아래에 기름막이 떠 있는 웅덩이가 보입니다.',
  palms: '야자수 아래에 떨어진 코코넛과 젖은 잎이 있습니다.',
  stream: '바위틈에서 맑은 샘이 솟아납니다.',
  wood: '파도에 밀린 나뭇가지가 해안에 쌓여 있습니다.',
  beach: '밀물선 위에 시야가 트인 모래밭이 있습니다.',
};

function paintPanel() {
  if (!run || !panel) return;
  const content = get('panel-content');
  const title = (label: string, heading: string) => `<p class="kicker">${label}</p><h2>${heading}</h2>`;
  const close = `<button class="ghost" data-do="resume">섬으로 돌아가기 <span aria-hidden="true">↗</span></button>`;
  let html = '';
  if (panel === 'start' || panel === 'pause') {
    html = `${title('섬 탐험', panel === 'pause' ? '일시정지' : '해변에 도착했습니다.')}
      <p class="pointer-hint">마우스를 움직여 둘러보세요. <kbd>Shift</kbd>를 눌러 달리고, 나무를 바라보고 클릭하면 맨손으로 칠 수 있습니다.</p>
      <div class="button-row"><button class="primary" data-do="resume-free">마우스로 계속 <span aria-hidden="true">↗</span></button><button class="ghost" data-do="resume-mouse">마우스 잠그기</button></div>`;
  }
  if (panel === 'site' && activeSite) {
    if (run.work) {
      html = `${title(siteNames[activeSite], run.work.option.label)}<p>작업 중 <strong id="work-time"></strong></p>
        <progress aria-label="작업 진행률" id="work-progress" max="${run.work.option.seconds * TICKS_PER_SECOND}" value="0"></progress>`;
    } else {
      html = `${title(`장소 ${sites[activeSite].marker}`, siteNames[activeSite])}<p>${siteDetails[activeSite]}</p>
        <div class="actions">${run.options(activeSite).map(option => `
          <button data-do="action" data-id="${option.id}" ${option.enabled ? '' : 'disabled'}>
            <span><strong>${option.label}</strong><small>${option.detail}</small></span><span>${option.seconds}초</span>
          </button>`).join('')}</div>${close}`;
    }
  }
  if (panel === 'bag') {
    const supplies = [...run.packed];
    const slots = Array.from({ length: BAG_LIMIT }, (_, index) => {
      const id = supplies[index];
      return id
        ? `<li><span aria-hidden="true">${items[id].icon}</span><div><strong>${items[id].name}</strong><small>${items[id].detail}</small></div></li>`
        : '<li class="empty-bag-slot" aria-label="빈칸">–</li>';
    }).join('');
    html = `${title(`캐리어 ${run.packed.size} / ${BAG_LIMIT}칸`, '인벤토리')}
      <dl class="field-supplies">
        <div><dt>목재</dt><dd>${run.wood} / ${WOOD_LIMIT}</dd></div>
        <div><dt>야자 잎</dt><dd>${run.leaves}</dd></div>
        <div><dt>물</dt><dd>${run.canteen ? '1회분' : '없음'}</dd></div>
        ${run.rod ? `<div><dt>낚시</dt><dd>${run.rawFish ? '생선 1마리' : '낚싯대'}</dd></div>` : ''}
      </dl>
      <div class="bag-actions">
        ${run.hasClub
          ? `<button class="ghost" data-do="club" data-id="club" aria-pressed="${run.clubEquipped}">몽둥이 ${run.clubEquipped ? '넣기' : '들기'}</button>`
          : `<button class="ghost" data-do="craft-club" data-id="club" ${run.wood >= 2 ? '' : 'disabled'}>몽둥이 만들기 · 목재 2</button>`}
        <button class="ghost" data-do="supply" data-id="water" ${run.canteen ? '' : 'disabled'}>남겨 둔 물 마시기</button>
        <button class="ghost" data-do="supply" data-id="keyring" ${run.keyringUsed ? 'disabled' : ''}>인형 키링 쥐기</button>
        ${run.packed.has('bag') || run.packed.has('umbrella') ? `<button class="ghost" data-do="supply" data-id="rain" ${run.weather === 'rain' && !run.canteen ? '' : 'disabled'}>빗물 받기</button>` : ''}
      </div>
      <ul class="bag-list">${slots}</ul>${close}`;
  }
  if (panel === 'journal') {
    const recorded = run.packed.has('notebook');
    html = `${title(recorded ? '수첩과 볼펜' : '섬에서 기억할 것', '야전 기록')}
      <p>2일차부터 수색기가 낮에 한 번씩 지나갑니다. 넓은 백사장에서 신호 4 이상을 맞추세요. SOS 2 + 흰 연기 2로 구조를 요청할 수 있습니다.</p>
      <ol class="landmarks">${(Object.keys(sites) as Site[]).map(id => `<li><span>${sites[id].marker}</span><div><strong>${siteNames[id]}${recorded && run?.visited.has(id) ? ' ✓' : ''}</strong><small>${fieldDirections[id]}</small></div></li>`).join('')}</ol>
      ${recorded ? `<p class="recorded">TV에서 들은 말 · ${island.hint.text}</p>` : ''}${close}`;
  }
  if (html !== panelSignature) {
    const focused = content.contains(document.activeElement);
    const previous = focused && document.activeElement instanceof HTMLButtonElement ? document.activeElement.dataset.id : undefined;
    const scrollTop = content.scrollTop;
    content.innerHTML = html;
    content.scrollTop = scrollTop;
    panelSignature = html;
    if (focused) {
      const buttons = [...content.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
      (buttons.find(button => previous && button.dataset.id === previous) ?? buttons[0] ?? content).focus({ preventScroll: true });
    }
  }
  if (panel === 'site' && run.work) {
    const left = run.work.finish - run.tick;
    get('work-time').textContent = `${Math.ceil(left / TICKS_PER_SECOND)}초`;
    const progress = get<HTMLProgressElement>('work-progress');
    progress.value = progress.max - left;
  }
}

function paintField() {
  if (!run || !view) return;
  const hour = Math.floor(run.hour);
  const minute = Math.floor((run.hour - hour) * 60);
  const exact = run.packed.has('watch');
  const time = exact ? clockFormat(hour * 60 + minute) : `${hour}시 무렵`;
  get('field-time').textContent = `${run.day}일차 · ${time}`;
  get('field-location').textContent = view.nearby ? siteNames[view.nearby] : view.isExposed ? '해안' : '정글';
  get('heading').textContent = view.heading;
  get('conditions').textContent = `${{ clear: '맑음', cloud: '흐림', rain: '스콜' }[run.weather]} · ${run.tide}`;
  get('weather').classList.toggle('raining', run.weather === 'rain');
  const interaction = get('interaction');
  interaction.hidden = Boolean(panel) || !view.nearby;
  if (view.nearby) interaction.innerHTML = `<kbd>E</kbd> ${siteNames[view.nearby]}`;
  const tree = !panel && !run.clubEquipped ? view.aimBranch() : undefined;
  const treeAction = get('tree-action');
  treeAction.hidden = tree === undefined;
  if (tree !== undefined) {
    const label = `${run.branchHits(tree)} / ${BRANCH_HITS}`;
    if (treeAction.dataset.hits !== label) {
      treeAction.innerHTML = `<kbd>클릭</kbd> 나무 치기 <strong>${label}</strong>`;
      treeAction.dataset.hits = label;
    }
  }
  sections.play.classList.toggle('aiming-tree', tree !== undefined);
  get('kit-wood').textContent = `목재 ${run.wood}`;
  get('equip-club').setAttribute('aria-pressed', String(run.clubEquipped));
  get('equip-club').setAttribute('aria-label', run.hasClub ? '몽둥이 장착 전환' : '맨손 · 인벤토리 열기');
  get('club-label').textContent = run.clubEquipped ? '몽둥이' : '맨손';

  for (const [id, value] of Object.entries(run.stats)) {
    get<HTMLMeterElement>(`stat-${id}`).value = Math.max(0, value);
  }
  app.classList.toggle('hurt', run.stats.health < 35);
  app.classList.toggle('parched', run.stats.water < 20);

  const alert = get('field-alert');
  const searchIn = run.searchAt === undefined ? Infinity : run.searchAt - run.clock;
  const warning = run.plane ? '수색기가 서쪽 해안을 지나갑니다!' : searchIn < 300 ? '멀리서 비행기 소리가 들립니다.' : run.day === 4 ? '기압이 떨어집니다. 대형 태풍이 다가옵니다.' : run.stats.water < 20 ? '입이 바싹 마릅니다. 물을 찾으세요.' : '';
  alert.textContent = warning;
  alert.hidden = !warning;
  if (run.notice) {
    toastNotice = run.notice;
    run.notice = '';
    toastUntil = run.tick + 55;
  }
  get('field-toast').textContent = toastNotice;
  get('field-toast').hidden = toastUntil <= run.tick;
  const next = exact && run.searchAt !== undefined ? ` · 다음 수색 ${Math.floor(run.searchAt / DAY_TICKS) + 1}일차 ${clockFormat((run.searchAt % DAY_TICKS) * 1440 / DAY_TICKS)}` : '';
  get('objective').textContent = `백사장 신호 ${run.signal} / 4${next}`;
  paintPanel();
}

function finishRun(result: Ending) {
  if (!run) return;
  const [title, detail] = endings[result];
  setPanel(null);
  changePhase('ending');
  if (document.pointerLockElement) document.exitPointerLock();
  get('ending-type').textContent = result === 'rescue' ? '생환 · 수색기 구조' : '표류 종료';
  get('ending-heading').textContent = title;
  get('ending-detail').textContent = detail;
  get('ending-time').textContent = clockFormat(run.totalTicks / TICKS_PER_SECOND);
  log.endings = { ...log.endings, [result]: true };
  get('ending-collection').textContent = `발견한 결말 ${Object.keys(log.endings).length} / ${Object.keys(endings).length}`;
  saveLog();
}

app.addEventListener('click', event => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLButtonElement>('button[data-do]');
  if (!button) {
    if (phase === 'packing' && packingActive) packInteract();
    if (phase === 'play' && !panel) useHand();
    return;
  }
  if (button.disabled) return;
  const { do: action, id } = button.dataset;
  if (action === 'start') {
    if (log.tutorial) startPacking();
    else changePhase('tutorial');
  }
  if (action === 'pack' || action === 'retry') startPacking();
  if (action === 'title') {
    run = null;
    view?.reset();
    changePhase('title');
  }
  if (action === 'pack-interact') packInteract();
  if (action === 'pack-mouse') {
    freeLook = false;
    requestMouseLock();
  }
  if (action === 'pack-free') {
    freeLook = true;
    activatePacking();
  }
  if (action === 'enter') {
    changePhase('play');
    paintField();
    resume();
  }
  if (action === 'resume') resume();
  if (action === 'resume-mouse') resume(false);
  if (action === 'resume-free') resume(true);
  if (action === 'pause') setPanel('pause');
  if (action === 'interact') interact();
  if (action === 'club') toggleClub();
  if (action === 'craft-club' && run?.makeClub()) paintField();
  if (action === 'bag' || action === 'journal') {
    if (!run?.work) setPanel(action);
  }
  if (action === 'action' && run && activeSite && id && run.begin(activeSite, id)) paintPanel();
  if (action === 'supply' && (id === 'water' || id === 'keyring' || id === 'rain')) run?.useItem(id);
});

function packFrame(now: number, step: number) {
  const left = packStart === null ? PACK_SECONDS : Math.max(0, PACK_SECONDS - (now - packStart) / 1000);
  get('pack-time').textContent = clockFormat(Math.ceil(left));
  get('pack-meter-fill').style.width = `${left / PACK_SECONDS * 100}%`;
  get('pack-countdown').classList.toggle('urgent', left <= 10);
  if (!left) {
    depart(now, true);
    return;
  }
  if (!house || document.hidden) return;
  if (packingActive) house.move(input, step);
  const target = packingActive ? house.target(packed) : undefined;
  const prompt = get('pack-interaction');
  const label = target === 'door' ? '현관으로 나가기' : target === 'tv' ? 'TV 보기'
    : target ? `${items[target].name} 담기` : '';
  prompt.hidden = !label;
  if (label && prompt.dataset.label !== label) {
    prompt.innerHTML = `<kbd>E</kbd> ${label}`;
    prompt.dataset.label = label;
  }
  get('pack-notice').hidden = now >= packNoticeUntil;
  get('pack-tv').hidden = now >= tvUntil;
}

function frame(now: number) {
  const seconds = Math.max(0, (now - previousTime) / 1000);
  previousTime = now;
  const step = Math.min(.08, seconds);
  lookAtEdge(step);
  if (phase === 'packing') packFrame(now, step);
  if (phase === 'play' && view && run && !document.hidden) {
    if (!panel) view.move(input, step);
    if (panel !== 'pause' && panel !== 'start') {
      run.at = view.nearby;
      run.exposed = view.isExposed;
      if (run.at) run.visited.add(run.at);
      remainder += seconds * TICKS_PER_SECOND;
      const ticks = Math.floor(remainder);
      remainder -= ticks;
      run.step(ticks);
    }
    if (run.ending) finishRun(run.ending);
    else if (now - paintTime >= 100) {
      paintField();
      paintTime = now;
    }
  }
  if (view && phase !== 'intro' && !document.hidden) {
    if (phase === 'packing') house?.render(view.renderer);
    else view.render(step, phase === 'play' || phase === 'ending' ? run : null, phase === 'play' && !panel);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

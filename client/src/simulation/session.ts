export const TICKS_PER_SECOND = 10;
export const DAY_TICKS = 600 * TICKS_PER_SECOND;
export const PACK_TICKS = 60 * TICKS_PER_SECOND;
export const BAG_LIMIT = 6;
export const WOOD_LIMIT = 8;
export const BRANCH_HITS = 2;
export const START_TICK = DAY_TICKS * 10 / 24;
const SEARCH_WINDOW = 36 * TICKS_PER_SECOND;

export const items = {
  watch: { name: '손목시계', icon: '⌚', detail: '현재 시각과 수색 예상 시간을 분 단위로 확인' },
  mirror: { name: '손거울', icon: '🪞', detail: '맑은 날 수색기에 햇빛 반사' },
  knife: { name: '다용도 칼', icon: '🔪', detail: '코코넛을 열고 유목을 손질하는 시간을 단축' },
  glasses: { name: '안경', icon: '👓', detail: '맑은 날 햇빛을 모아 불씨를 만듦' },
  bottle: { name: '생수병', icon: '💧', detail: '어디서든 한 모금. 개울에서 다시 채울 수 있음' },
  bag: { name: '지퍼백', icon: '🫙', detail: '스콜 때 빗물을 받아 어디서든 마실 수 있음' },
  scarf: { name: '손수건', icon: '🧣', detail: '물의 침전물을 거르고, 밤의 체온 손실을 완화' },
  sewing: { name: '바느질 세트', icon: '🪡', detail: '실과 바늘로 빠르게 낚싯대를 만듦' },
  floss: { name: '치실', icon: '🧵', detail: '낚싯줄과 SOS 표식 고정에 사용' },
  balm: { name: '립밤과 화장솜', icon: '◉', detail: '불쏘시개가 되어 마찰로 불을 피우는 시간을 단축' },
  umbrella: { name: '접이식 우산', icon: '☂️', detail: '이동 중 햇볕을 가리고 스콜 때 빗물을 받음' },
  repellent: { name: '모기 기피제', icon: '🧴', detail: '정글에서 벌레로 인한 정신력 소모를 줄임' },
  phone: { name: '휴대폰과 보조배터리', icon: '🔦', detail: '밤에는 조명, 수색 시간에는 백사장에서 점멸 신호' },
  notebook: { name: '수첩과 볼펜', icon: '📓', detail: '방문한 장소와 출발 전 TV 힌트를 기록' },
  lighter: { name: '라이터', icon: '🔥', detail: '한 번 빠르게 불을 피움' },
} as const;

export type ItemId = keyof typeof items;
export type Site = 'wreck' | 'palms' | 'stream' | 'wood' | 'beach';
export type Weather = 'clear' | 'cloud' | 'rain';
export type Ending = 'rescue' | 'thirst' | 'illness' | 'despair' | 'storm';
export const siteNames: Record<Site, string> = {
  wreck: '불시착 해변', palms: '야자수 숲', stream: '정글 개울', wood: '유목 해안', beach: '넓은 백사장',
};

export const endings = {
  rescue: ['하늘에서 온 구조', '수색기가 해안에 낮게 선회합니다. 얼마 뒤 해안으로 구조정이 접근합니다.'],
  thirst: ['마지막 한 모금', '갈증이 체력을 모두 앗아갔습니다. 출발 지점 북쪽 개울에서 물을 확보할 수 있습니다.'],
  illness: ['고인 물의 대가', '오염된 물을 마신 뒤 몸 상태가 악화됐습니다. 고인 웅덩이에는 냄새가 났습니다.'],
  despair: ['동료에게 작별을', '오래 이어진 밤과 고립을 견디지 못했습니다. 키링을 쥐거나 모닥불 곁에서 쉬면 마음을 가라앉힐 수 있습니다.'],
  storm: ['섬의 마지막 밤', '5일차 대형 태풍이 해안에 도달했습니다. 밝을 때 표식을 준비하고 다음 수색 시간에 백사장으로 가세요.'],
} as const;

export function islandSeed(date = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function seededRandom(seed: string): () => number {
  let state = 2166136261;
  for (const letter of seed) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export interface Island {
  seed: string;
  searches: number[];
  skies: Weather[];
  sosWood: number;
  hint: { program: string; text: string };
}

export function makeIsland(seed: string): Island {
  const random = seededRandom(seed);
  const searches = [1, 2, 3].map(day => day * DAY_TICKS + Math.round((8 + random() * 9) * DAY_TICKS / 24));
  const skies: Weather[] = Array.from({ length: 8 }, () => {
    const chance = random();
    return chance < .60 ? 'clear' : chance < .83 ? 'cloud' : 'rain';
  });
  const sosWood = 2 + Math.floor(random() * 2);
  const hints = [
    { program: '해안 다큐멘터리', text: '밀물 자국 너머에 남긴 큰 표식은 비행기에서도 읽을 수 있습니다.' },
    { program: '수색 뉴스', text: '수색기는 사고 다음 날부터 서쪽 해안을 훑습니다. 하늘에서 볼 수 있는 신호를 준비하세요.' },
    { program: '섬 기상대', text: '해안이 갠다면 빛을 반사할 물건을 챙기세요. 백사장에선 나무에 시야가 가리지 않습니다.' },
  ];
  return { seed, searches, skies, sosWood, hint: hints[Math.floor(random() * hints.length)] };
}

export interface GameSessionMeta {
  seed: string;
  tick: number;
}
export interface GameSimulation {
  getMeta(): GameSessionMeta;
  step(deltaTicks: number): void;
}

interface Option {
  id: string;
  label: string;
  seconds: number;
  enabled: boolean;
  detail: string;
}

export class SurvivalSession implements GameSimulation {
  readonly island: Island;
  readonly packed: ReadonlySet<ItemId>;
  readonly packTicks: number;
  readonly visited = new Set<Site>(['wreck']);
  readonly stats = { water: 100, food: 100, spirit: 100, health: 100 };
  tick = 0;
  ending: Ending | null = null;
  notice = '';
  wood = 0;
  hasClub = false;
  clubEquipped = false;
  private readonly branches = new Map<number, number>();
  private nextHandAction = 0;
  leaves = 0;
  canteen = 0;
  rod = false;
  rawFish = false;
  fire = false;
  sos = false;
  smokeUntil = 0;
  keyringUsed = false;
  lighterUsed = false;
  sickAt = Infinity;
  exposed = true;
  at: Site | null = null;
  work: { site: Site; option: Option; finish: number } | null = null;

  constructor(island: Island, packed: Iterable<ItemId>, packTicks: number) {
    this.island = island;
    this.packed = new Set([...new Set(packed)].slice(0, BAG_LIMIT));
    this.packTicks = Math.max(0, Math.min(PACK_TICKS, Math.floor(packTicks)));
    this.canteen = this.packed.has('bottle') ? 1 : 0;
  }

  getMeta() { return { seed: this.island.seed, tick: this.tick }; }
  get clock() { return START_TICK + this.tick; }
  get day() { return 1 + Math.floor(this.clock / DAY_TICKS); }
  get hour() { return (this.clock % DAY_TICKS) / DAY_TICKS * 24; }
  get night() { return this.hour < 5 || this.hour >= 21.8; }
  get weather(): Weather {
    const sky = this.island.skies[Math.min(7, Math.floor(this.clock / (DAY_TICKS / 2)))];
    return sky === 'rain' && this.clock % (DAY_TICKS / 2) >= 45 * TICKS_PER_SECOND ? 'cloud' : sky;
  }
  get tide() { return this.clock % (DAY_TICKS / 2) < DAY_TICKS / 4 ? '밀물' : '썰물'; }
  get searchAt() { return this.island.searches.find(time => this.clock < time + SEARCH_WINDOW); }
  get plane() { return this.searchAt !== undefined && this.clock >= this.searchAt; }
  get planeProgress() { return this.plane ? (this.clock - this.searchAt!) / SEARCH_WINDOW : -1; }
  get smoking() { return this.clock < this.smokeUntil; }
  get signal() { return (this.sos ? 2 : 0) + (this.smoking ? 2 : 0); }
  get totalTicks() { return this.tick + this.packTicks; }

  step(deltaTicks: number) {
    for (let i = 0; i < deltaTicks && !this.ending; i++) {
      this.tick++;
      const sun = !this.night && this.weather === 'clear' && this.exposed && !this.packed.has('umbrella');
      this.stats.water = Math.max(0, this.stats.water - 100 / DAY_TICKS * (sun ? 1.5 : .5));
      this.stats.food = Math.max(0, this.stats.food - 100 / (DAY_TICKS * 2.5));
      const cold = this.night && !this.packed.has('scarf') && !this.packed.has('phone');
      const bugs = !this.exposed && !this.packed.has('repellent');
      const camp = this.at === 'beach' && this.fire;
      this.stats.spirit = Math.min(100, this.stats.spirit + (camp ? .012 : -100 / (DAY_TICKS * 3) * (cold || bugs ? 1.65 : 1)));
      if (this.stats.water <= 0) this.stats.health -= .11;
      if (this.tick === this.sickAt) this.notice = '배가 뒤틀립니다. 아까 마신 고인 물에서 악취가 났습니다.';
      if (this.tick >= this.sickAt) this.stats.health -= .095;
      if (camp && this.stats.food > 0 && this.stats.water > 0) {
        this.stats.health = Math.min(100, this.stats.health + .035);
      }

      if (this.work && this.tick >= this.work.finish) {
        const { site, option } = this.work;
        this.work = null;
        this.finish(site, option.id);
      }

      if (this.ending) continue;
      if (this.stats.health <= 0) this.ending = this.stats.water > 0 ? 'illness' : 'thirst';
      else if (this.stats.spirit <= 0) this.ending = 'despair';
      else if (this.day >= 5) this.ending = 'storm';
      else if (this.plane && this.at === 'beach' && this.signal >= 4) this.ending = 'rescue';
    }
  }

  branchHits(tree: number) { return this.branches.get(tree) ?? 0; }

  useHand(tree: number | undefined): 'swing' | 'hit' | 'gathered' | null {
    if (this.work || this.ending || this.tick < this.nextHandAction) return null;
    this.nextHandAction = this.tick + Math.ceil(.38 * TICKS_PER_SECOND);
    if (this.clubEquipped || tree === undefined || !Number.isInteger(tree) || tree < 0) return 'swing';
    const hits = this.branchHits(tree);
    if (hits >= BRANCH_HITS) return 'swing';
    if (this.wood >= WOOD_LIMIT) {
      this.notice = '목재를 더 들 수 없습니다.';
      return 'swing';
    }
    this.branches.set(tree, hits + 1);
    if (hits + 1 < BRANCH_HITS) return 'hit';
    const gain = Math.min(2, WOOD_LIMIT - this.wood);
    this.wood += gain;
    this.notice = `마른 가지가 떨어져 목재 ${gain}개를 얻었습니다.`;
    return 'gathered';
  }

  makeClub() {
    if (this.hasClub || this.wood < 2 || this.ending || this.work) return false;
    this.wood -= 2;
    this.hasClub = true;
    this.clubEquipped = true;
    this.notice = '나뭇가지 몽둥이를 만들었습니다.';
    return true;
  }

  options(site: Site): Option[] {
    const option = (id: string, label: string, seconds: number, enabled = true, detail = '') => ({
      id, label, seconds: Math.ceil(seconds * (this.stats.food <= 0 ? 1.5 : 1)), enabled, detail,
    });
    const has = (item: ItemId) => this.packed.has(item);
    const wood = this.wood > 0;
    switch (site) {
      case 'wreck':
        return [
          option('salvage', '잔해에서 나무 줍기', 3, this.wood < WOOD_LIMIT, '목재 +1'),
          option('puddle', '고인 물 마시기', 2, this.sickAt === Infinity, '경고 · 기름막과 악취가 납니다'),
        ];
      case 'palms':
        return [
          option('coconut', '코코넛 열어 먹기', has('knife') ? 2 : 6, true, '수분과 허기 회복'),
          option('leaves', '젖은 야자 잎 모으기', 3, this.leaves < 4, '흰 연기 재료 +1'),
          option('rod', '낚싯대 만들기', has('sewing') || has('floss') ? 3 : 8, !this.rod, '나뭇가지에 실 또는 덩굴을 묶음'),
        ];
      case 'stream':
        return [
          option('spring', '샘에서 물 마시기', has('scarf') ? 2 : 4, true, '지면에서 솟는 맑은 샘 · 수분 회복'),
          ...(has('bottle') ? [option('fill', '생수병 채우기', 3, !this.canteen, '가방에 물 1회분 저장')] : []),
        ];
      case 'wood':
        return [
          option('driftwood', '유목 모으기', has('knife') ? 2 : 4, this.wood < WOOD_LIMIT, '목재 +2'),
          option('fish', '낚시하기', this.tide === '썰물' ? 6 : 9, this.rod && !this.rawFish, '낚싯대 필요 · 생선은 모닥불에서 익혀 먹을 수 있음'),
        ];
      case 'beach': {
        const clear = this.weather === 'clear' && !this.night;
        const fireTime = has('lighter') && !this.lighterUsed ? 2 : has('glasses') && clear ? 4 : has('balm') ? 8 : 13;
        return [
          option('sos', '밀물선 위에 SOS 만들기', has('floss') ? 5 : 8, !this.sos && this.wood >= this.island.sosWood, `목재 ${this.island.sosWood}개 · 신호 2`),
          option('fire', '모닥불 피우기', fireTime, !this.fire && wood, '목재 1개 · 정신력 회복'),
          option('cook', '생선을 구워 먹기', 5, this.fire && this.rawFish, '모닥불 + 생선 · 허기 회복'),
          option('smoke', '흰 연기 올리기', 3, this.fire && this.leaves > 0, '모닥불 + 야자 잎 1개 · 신호 2, 60초 지속'),
          ...(has('mirror') ? [option('mirror', '거울로 햇빛 반사하기', 2, clear && this.plane && this.signal >= 2, '맑은 날 수색 중 · 기존 신호 2 필요')] : []),
          ...(has('phone') ? [option('phone', '휴대폰으로 점멸 신호 보내기', 3, this.plane && this.signal >= 2, '수색 중 · 기존 신호 2 필요')] : []),
        ];
      }
    }
  }

  begin(site: Site, id: string): boolean {
    const option = this.options(site).find(candidate => candidate.id === id && candidate.enabled);
    if (!option || this.ending || this.at !== site || this.work) return false;
    this.work = { site, option, finish: this.tick + option.seconds * TICKS_PER_SECOND };
    return true;
  }

  useItem(id: 'water' | 'keyring' | 'rain') {
    if (this.ending || this.work) return;
    if (id === 'keyring' && !this.keyringUsed) {
      this.keyringUsed = true;
      this.recover('spirit', 25);
      this.notice = '인형 키링을 손에 쥐자 조금 진정됩니다.';
    }
    if (id === 'water' && this.canteen) {
      this.canteen = 0;
      this.recover('water', 46);
      this.notice = '남겨 둔 물을 마셨습니다.';
    }
    if (id === 'rain' && !this.canteen && this.weather === 'rain' && (this.packed.has('bag') || this.packed.has('umbrella'))) {
      this.canteen = 1;
      this.notice = '빗물을 받아 가방에 보관했습니다.';
    }
  }

  private recover(stat: keyof SurvivalSession['stats'], amount: number) {
    this.stats[stat] = Math.min(100, this.stats[stat] + amount);
  }

  private finish(site: Site, id: string) {
    if (!this.options(site).some(option => option.id === id && option.enabled)) {
      this.notice = '조건이 바뀌어 작업을 마치지 못했습니다.';
      return;
    }
    switch (id) {
      case 'salvage': this.wood++; this.notice = '잔해에서 마른 나무를 골랐습니다.'; break;
      case 'driftwood': this.wood = Math.min(WOOD_LIMIT, this.wood + 2); this.notice = '해안의 유목을 가방 옆에 묶었습니다.'; break;
      case 'puddle':
        this.recover('water', 28);
        this.sickAt = this.tick + 45 * TICKS_PER_SECOND;
        this.notice = '갈증은 가셨지만 물에서 불쾌한 맛이 납니다.';
        break;
      case 'coconut':
        this.recover('water', 23);
        this.recover('food', 17);
        this.notice = '코코넛 물과 과육을 먹었습니다.';
        break;
      case 'leaves': this.leaves++; this.notice = '젖은 야자 잎을 챙겼습니다.'; break;
      case 'rod': this.rod = true; this.notice = '낚싯대를 완성했습니다.'; break;
      case 'fish': this.rawFish = true; this.notice = '생선을 잡았습니다. 모닥불에서 익힐 수 있습니다.'; break;
      case 'cook': this.rawFish = false; this.recover('food', 30); this.notice = '갓 잡은 생선을 구워 먹었습니다.'; break;
      case 'spring': this.recover('water', 58); this.notice = '샘물을 마셨습니다.'; break;
      case 'fill': this.canteen = 1; this.notice = '생수병에 샘물을 담았습니다.'; break;
      case 'sos':
        this.wood -= this.island.sosWood;
        this.sos = true;
        this.notice = '밀물선 위에 SOS 표식이 완성됐습니다.';
        break;
      case 'fire':
        this.wood--;
        this.fire = true;
        this.lighterUsed = this.packed.has('lighter');
        this.notice = '모닥불이 붙었습니다. 젖은 잎을 얹으면 흰 연기가 납니다.';
        break;
      case 'smoke':
        this.leaves--;
        this.smokeUntil = this.clock + 60 * TICKS_PER_SECOND;
        this.notice = '흰 연기가 해안 위로 올라갑니다.';
        break;
      case 'mirror':
      case 'phone':
        this.ending = 'rescue';
        break;
    }
  }
}

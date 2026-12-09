/** 동작 단위 입력 추상화. */
export type InputAction =
  | 'MOVE_FORWARD' | 'MOVE_BACKWARD' | 'MOVE_LEFT' | 'MOVE_RIGHT'
  | 'LOOK_LEFT' | 'LOOK_RIGHT' | 'LOOK_UP' | 'LOOK_DOWN'
  | 'INTERACT' | 'RETURN_ITEM' | 'OPEN_BAG' | 'OPEN_NOTEBOOK' | 'SPRINT' | 'USE_HAND' | 'TOGGLE_CLUB';

export interface InputSource {
  isActive(action: InputAction): boolean;
}

const bindings: Record<string, InputAction> = {
  KeyW: 'MOVE_FORWARD', KeyS: 'MOVE_BACKWARD', KeyA: 'MOVE_LEFT', KeyD: 'MOVE_RIGHT',
  ArrowLeft: 'LOOK_LEFT', ArrowRight: 'LOOK_RIGHT', ArrowUp: 'LOOK_UP', ArrowDown: 'LOOK_DOWN',
  KeyE: 'INTERACT', KeyQ: 'RETURN_ITEM', KeyB: 'OPEN_BAG', KeyJ: 'OPEN_NOTEBOOK',
  ShiftLeft: 'SPRINT', ShiftRight: 'SPRINT', KeyF: 'USE_HAND', Digit1: 'TOGGLE_CLUB',
};

export class KeyboardInput implements InputSource {
  private readonly held = new Set<string>();

  constructor(onPress: (action: InputAction) => boolean) {
    window.addEventListener('keydown', event => {
      const action = bindings[event.code];
      if (!action || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target instanceof HTMLButtonElement && action.startsWith('LOOK_')) return;
      if (!event.repeat && onPress(action)) event.preventDefault();
      if (action.startsWith('MOVE_') || action.startsWith('LOOK_') || action === 'SPRINT') this.held.add(event.code);
    });
    window.addEventListener('keyup', event => this.held.delete(event.code));
    window.addEventListener('blur', () => this.clear());
  }

  isActive(action: InputAction) {
    for (const code of this.held) if (bindings[code] === action) return true;
    return false;
  }
  clear() { this.held.clear(); }
}

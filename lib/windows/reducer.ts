import type { WindowId } from "@/types/content";

/** Where a window launched from (icon / dock / menu rect), used for the zoom-in animation. */
export interface LaunchOrigin {
  rect: DOMRect | null;
}

export interface WindowManagerState {
  open: Partial<Record<WindowId, boolean>>;
  z: Partial<Record<WindowId, number>>;
  top: number;
  /** Set when a closed window is opened at runtime; absent for windows open at boot. */
  launches: Partial<Record<WindowId, LaunchOrigin>>;
  /** Bumped when an already-open window is re-launched, to play a "nudge". */
  pulses: Partial<Record<WindowId, number>>;
}

export type WindowAction =
  | { type: "open"; id: WindowId; rect: DOMRect | null }
  | { type: "focus"; id: WindowId }
  | { type: "close"; id: WindowId };

/** `stack` is bottom-to-top: the last id starts focused. */
export function createInitialState(stack: WindowId[]): WindowManagerState {
  const open: WindowManagerState["open"] = {};
  const z: WindowManagerState["z"] = {};
  stack.forEach((id, i) => {
    open[id] = true;
    z[id] = i + 2;
  });
  return { open, z, top: stack.length + 1, launches: {}, pulses: {} };
}

function focus(state: WindowManagerState, id: WindowId): WindowManagerState {
  if (state.z[id] === state.top) return state;
  const top = state.top + 1;
  return { ...state, z: { ...state.z, [id]: top }, top };
}

export function windowReducer(state: WindowManagerState, action: WindowAction): WindowManagerState {
  switch (action.type) {
    case "open": {
      const { id, rect } = action;
      if (state.open[id]) {
        const next = focus(state, id);
        return { ...next, pulses: { ...next.pulses, [id]: (next.pulses[id] ?? 0) + 1 } };
      }
      const top = state.top + 1;
      return {
        ...state,
        open: { ...state.open, [id]: true },
        z: { ...state.z, [id]: top },
        top,
        launches: { ...state.launches, [id]: { rect } },
      };
    }
    case "focus":
      return focus(state, action.id);
    case "close":
      return { ...state, open: { ...state.open, [action.id]: false } };
  }
}

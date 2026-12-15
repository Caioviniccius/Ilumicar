/**
 * Estado observável mínimo: get / set / subscribe.
 * set recebe um objeto novo ou uma função (estadoAtual) => estadoNovo.
 */
export function createStore(initialState) {
  let state = initialState;
  const listeners = new Set();

  return {
    get: () => state,
    set(next, meta = {}) {
      const value = typeof next === 'function' ? next(state) : next;
      if (Object.is(value, state)) return;
      const prev = state;
      state = value;
      listeners.forEach((listener) => listener(state, prev, meta));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

// Tiny synchronous event bus. on() returns an unsubscribe function.
export function createEvents() {
  const map = new Map()
  return {
    on(name, fn) {
      if (!map.has(name)) map.set(name, new Set())
      map.get(name).add(fn)
      return () => map.get(name).delete(fn)
    },
    emit(name, data = {}) {
      const set = map.get(name)
      if (!set) return
      for (const fn of [...set]) {
        try { fn(data) } catch (e) { console.error(`[event ${name}]`, e) }
      }
    },
  }
}

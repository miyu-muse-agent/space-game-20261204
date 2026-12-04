// The discovery log: every find the survey writes down, newest last. The renderer
// shows the tail of it in the log panel, and the title of the game is about filling it.
export function createLog() {
  const entries = [];
  return {
    entries,
    /** Add a line stamped with the mission clock. */
    add(clock, text) {
      const minutes = Math.floor(clock / 60);
      const seconds = Math.floor(clock % 60);
      const stamp = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
      entries.push({ stamp, text });
      if (entries.length > 60) entries.shift();
    },
    /** The last `count` entries, for the log panel. */
    tail(count) {
      return entries.slice(-count);
    },
  };
}

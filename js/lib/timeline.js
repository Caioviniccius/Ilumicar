/**
 * Linha do tempo de animação baseada em requestAnimationFrame.
 *
 * Cada trilha recebe o progresso (0 a 1) já com easing aplicado.
 * Uma trilha só é desenhada a partir do seu início, então trilhas que
 * mexem na mesma propriedade em momentos diferentes não brigam.
 * finish() leva tudo ao estado final na mesma hora (usado quando a pessoa aperta Esc ou rola a página).
 */
export const ease = {
  linear: (t) => t,
  outCubic: (t) => 1 - (1 - t) ** 3,
  inOutCubic: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  outExpo: (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t)),
};

/**
 * Interpola entre pontos [progresso, valor]. Útil para "piscadas":
 * keyframes([[0, 0], [0.1, 1], [0.2, 0.2], [1, 1]])
 */
export function keyframes(points) {
  return (t) => {
    if (t <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i += 1) {
      const [t1, v1] = points[i];
      if (t <= t1) {
        const [t0, v0] = points[i - 1];
        return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0 || 1);
      }
    }
    return points[points.length - 1][1];
  };
}

export const lerp = (from, to, t) => from + (to - from) * t;

export function createTimeline() {
  const tracks = [];
  let frame = 0;
  let startedAt = 0;
  let finished = false;
  let resolveDone = () => {};
  const done = new Promise((resolve) => { resolveDone = resolve; });

  function render(elapsed) {
    for (const track of tracks) {
      if (elapsed < track.at) continue;
      const raw = track.duration > 0 ? Math.min(1, (elapsed - track.at) / track.duration) : 1;
      if (raw === track.last) continue;
      track.last = raw;
      track.update(track.easing(raw));
    }
  }

  const end = () => tracks.reduce((max, t) => Math.max(max, t.at + t.duration), 0);

  function tick(now) {
    if (finished) return;
    const elapsed = now - startedAt;
    render(elapsed);
    if (elapsed >= end()) {
      finished = true;
      resolveDone();
    } else {
      frame = requestAnimationFrame(tick);
    }
  }

  const api = {
    /** Anima de `at` até `at + duration` (ms). */
    add(at, duration, update, easing = ease.linear) {
      tracks.push({ at, duration, update, easing, last: -1 });
      return api;
    },
    /** Executa uma função uma vez, no instante `at`. */
    call(at, fn) {
      return api.add(at, 0, fn);
    },
    play() {
      startedAt = performance.now();
      frame = requestAnimationFrame(tick);
      return done;
    },
    finish() {
      if (finished) return done;
      finished = true;
      cancelAnimationFrame(frame);
      render(Number.POSITIVE_INFINITY);
      resolveDone();
      return done;
    },
    get finished() { return finished; },
  };
  return api;
}

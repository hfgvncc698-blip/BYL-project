// Temporary visual layers only. Never copy forms, user notes, IDs or drag handles.
const reduced = () => !document.body.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const rowSelector = "[data-builder-row]";
const ease = "cubic-bezier(.27,.1,.22,1)";
const shrinkMs = 620;
const settleMs = 580;
const arrivalDelay = () => window.matchMedia("(max-width: 61.99em)").matches ? 180 : 0;

export function describe(card) {
  if (!card || reduced()) return null;
  const rect = card.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const { backgroundColor, color } = getComputedStyle(card);
  return { rect, backgroundColor, color, title: card.querySelector("[data-motion-title]")?.textContent };
}

export function captureBankCard(button) {
  const card = button?.closest("[data-lift]");
  const source = describe(card);
  if (!source) return null;
  // Reuse the decoded frame, including cross-origin media, without fetching or reading pixels.
  const media = card.querySelector("img, video");
  const w = media?.naturalWidth || media?.videoWidth;
  const h = media?.naturalHeight || media?.videoHeight;
  if (w && h) {
    const canvas = document.createElement("canvas");
    canvas.width = 360;
    canvas.height = Math.min(540, Math.round(360 * h / w));
    try {
      canvas.getContext("2d").drawImage(media, 0, 0, canvas.width, canvas.height);
      source.preview = canvas;
    } catch { /* A still-loading video can fall back to the title. */ }
  }
  return source;
}

export function captureOutgoing(list, index, removing = false) {
  if (!list || reduced()) return null;
  const rows = [...list.querySelectorAll(rowSelector)];
  const outgoing = describe(rows[index]?.firstElementChild);
  if (outgoing && removing) {
    // At the bottom the scroll container clamps its position on removal,
    // so even rows above the deleted card can move.
    outgoing.neighbors = rows.filter(row => row !== rows[index])
      .map(row => [row, row.firstElementChild.getBoundingClientRect().top]);
    const viewport = list.closest("[data-builder-scroll-container]");
    if (viewport && index > 0) {
      const gap = rows[index + 1]
        ? rows[index + 1].getBoundingClientRect().top - rows[index].getBoundingClientRect().top
        : outgoing.rect.height;
      const available = Math.max(0, viewport.getBoundingClientRect().top - list.getBoundingClientRect().top);
      // Share the gap without pulling the program header back into view.
      const shift = Math.min(available, rows[index + 1] ? gap / 2 : gap);
      outgoing.scrollTop = viewport.scrollTop - shift;
    }
  }
  return outgoing;
}

function layer(snapshot, rect) {
  const node = document.createElement("div");
  node.className = "builder-card-flight";
  node.inert = true;
  node.setAttribute("aria-hidden", "true");
  Object.assign(node.style, {
    left: rect.left + "px", top: rect.top + "px", width: rect.width + "px", height: rect.height + "px",
    backgroundColor: snapshot.backgroundColor, color: snapshot.color,
  });
  const title = document.createElement("strong");
  title.textContent = snapshot.title || "";
  if (snapshot.preview) node.append(snapshot.preview);
  node.append(title);
  if (!snapshot.preview) node.append(document.createElement("i"));
  document.body.append(node);
  return node;
}

function compact(rect) {
  const width = Math.min(310, rect.width);
  const height = Math.min(192, rect.height);
  return {
    left: rect.left + (rect.width - width) / 2,
    top: Math.max(8, Math.min(innerHeight - height - 8, rect.top + (Math.min(rect.height, 340) - height) / 2)),
    width, height,
  };
}

export function createCardMotion() {
  const running = new Set();
  let stopWaiting;
  function cancel() {
    stopWaiting?.();
    for (const animation of running) animation.cancel();
    running.clear();
  }
  function play(node, frames, duration, delay = 0, temporary = false) {
    const animation = node.animate(frames, { duration, delay, easing: ease, fill: "backwards" });
    running.add(animation);
    const cleanup = () => {
      running.delete(animation);
      if (temporary) node.remove();
    };
    animation.finished.then(cleanup, cleanup);
  }

  function fly(snapshot, from, to, outgoing, delay) {
    const start = compact(from);
    const end = compact(to);
    const dx = end.left - start.left;
    const dy = end.top - start.top;
    // In a mobile drawer the two centres can be almost vertically aligned.
    const vertical = Math.abs(dx) < 140;
    const bend = outgoing ? 1 : -1;
    const midX = dx / 2 + (vertical ? bend * Math.min(innerWidth * .22, 100) : 0);
    const midY = dy / 2 + (vertical ? 0 : bend * 78);
    play(layer(snapshot, start), [
      { opacity: 0, transform: "scale(.92)" },
      { opacity: 1, offset: .12 },
      { transform: `translate(${midX}px,${midY}px) rotate(${-bend * 4}deg) scale(${vertical ? .72 : .9})`, offset: .52 },
      { opacity: .98, offset: .78 },
      { opacity: 0, transform: `translate(${dx}px,${dy}px) scale(.84)` },
    ], 720, delay, true);
  }

  function show(list, event) {
    if (!list || !event) return;
    cancel();
    const { outgoing, source, ids } = event;
    if (!ids) {
      if (!outgoing || reduced()) return;
      const { left, top, bottom, width } = outgoing.rect;
      const visibleTop = Math.max(0, top);
      const height = Math.min(innerHeight, bottom) - visibleTop;
      if (height > 0) play(layer(outgoing, { left, top: visibleTop, width, height }), [
        { opacity: 1, transform: "scale(1)" },
        { opacity: .9, transform: "scale(.68)", offset: .55 },
        { opacity: 0, transform: "scale(.08)" },
      ], shrinkMs, 0, true);
      const viewport = list.closest("[data-builder-scroll-container]");
      if (viewport && outgoing.scrollTop != null) {
        viewport.scrollTo({ top: outgoing.scrollTop, behavior: "instant" });
      }
      // Backwards fill holds the original positions until the shrink ends.
      for (const [row, top] of outgoing.neighbors) {
        if (!row.isConnected || !row.firstElementChild) continue;
        const delta = top - row.getBoundingClientRect().top;
        if (delta) play(row.firstElementChild, [
          { transform: `translateY(${delta}px)` }, { transform: "none" },
        ], settleMs, shrinkMs);
      }
      return;
    }
    const viewport = list.closest("[data-builder-scroll-container]");
    ids.forEach((id, index) => {
      const row = list.querySelector(`[data-builder-row="${id}"]`);
      const card = row?.firstElementChild;
      if (!card) return;
      if (index === 0 && viewport) {
        const bounds = viewport.getBoundingClientRect();
        const top = row.getBoundingClientRect().top;
        if (top < bounds.top || top > bounds.bottom - 110) {
          viewport.scrollBy({ top: top - bounds.top - 20, behavior: "instant" });
        }
      }
      if (reduced()) return;
      const delay = arrivalDelay();
      const transfer = source && index === 0;
      arrive(card, row.getBoundingClientRect(), transfer ? source : null, outgoing, delay, index);
    });
  }

  function exchange(card, source, outgoing, waitForMedia = false) {
    cancel();
    if (!card?.isConnected || !source || !outgoing || reduced()) return;
    const delay = arrivalDelay();
    arrive(card, card.getBoundingClientRect(), source, outgoing, delay, 0);
    if (!waitForMedia) return;

    // Keep the two cards apart until the incoming demonstration can be painted.
    const animations = [...running];
    const pulses = [];
    const hold = setTimeout(() => {
      for (const animation of animations) {
        if (!running.has(animation)) continue;
        animation.pause();
        const node = animation.effect?.target;
        if (node && node !== card) {
          pulses.push(node.animate([{ scale: "1" }, { scale: ".94" }], {
            duration: 540, iterations: Infinity, direction: "alternate", easing: "ease-in-out",
          }));
        }
      }
    }, delay + 340);
    const release = () => {
      if (stopWaiting !== release) return;
      clearTimeout(hold);
      clearTimeout(limit);
      stopWaiting = null;
      pulses.forEach(pulse => pulse.cancel());
      animations.forEach(animation => {
        if (running.has(animation) && animation.playState === "paused") animation.play();
      });
    };
    const limit = setTimeout(release, 8000);
    stopWaiting = release;
    return release;
  }

  function arrive(card, target, transfer, outgoing, delay, index) {
    if (transfer) {
      if (outgoing) fly(outgoing, target, transfer.rect, true, delay);
      fly(transfer, transfer.rect, target, false, delay);
    }
    play(card, [
      { opacity: .12, transform: outgoing ? "scale(.94)" : "translateY(18px)" },
      { opacity: 1, transform: "none", boxShadow: "0 0 0 3px rgba(49,130,246,.38)", offset: .68 },
      { opacity: 1, transform: "none" },
    ], 430, delay + (transfer ? 445 : Math.min(index, 4) * 65));
  }
  return { cancel, show, exchange };
}

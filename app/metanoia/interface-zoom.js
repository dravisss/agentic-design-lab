function mountInterfaceZoom(host, camera) {
  const frames = [...host.querySelectorAll("[data-zoom-frame]")];
  if (!frames.length) return;
  const meter = host.querySelector("[data-zoom-level]");
  const pointers = new Map();
  let start = null;
  function dimensions(frame) {
    const img = frame.querySelector("img");
    const ratio = img.naturalWidth > 0 ? img.naturalWidth / img.naturalHeight : 1120 / 680;
    const w = Math.min(frame.clientWidth, frame.clientHeight * ratio);
    return { w, h: w / ratio, img };
  }
  function bounded() {
    const axis = (key, size, visible) => {
      const gap = Math.min(.5, visible / (2 * size * camera.z));
      camera[key] = Math.min(1 - gap, Math.max(gap, camera[key]));
    };
    // Use the same stage as the reference so both images keep the same focal point.
    const first = frames[0], { w, h } = dimensions(first);
    if (w && h) {
      axis("x", w, first.clientWidth);
      axis("y", h, first.clientHeight);
    }
  }
  function paint() {
    bounded();
    for (const frame of frames) {
      const { w, h, img } = dimensions(frame);
      const width = w * camera.z, height = h * camera.z;
      img.style.width = w + "px";
      img.style.height = h + "px";
      img.style.transform = `translate(${frame.clientWidth / 2 - width * camera.x}px,${frame.clientHeight / 2 - height * camera.y}px) scale(${camera.z})`;
      frame.classList.toggle("wsZoomed", camera.z > 1);
      frame.dataset.zoom = String(camera.z);
      img.dataset.zoomX = String(camera.x);
      img.dataset.zoomY = String(camera.y);
    }
    if (meter) meter.value = Math.round(camera.z * 100) + "%";
    const minus = host.querySelector('[data-ws-zoom="out"]'), plus = host.querySelector('[data-ws-zoom="in"]');
    minus.disabled = camera.z <= 1;
    plus.disabled = camera.z >= 5;
  }
  function fit() {
    Object.assign(camera, { x: .5, y: .5, z: 1 });
    paint();
  }
  function zoom(target, frame, point, prior = point) {
    const z = Math.min(5, Math.max(1, target));
    if (z <= 1) return fit();
    if (frame && point) {
      const { w, h } = dimensions(frame);
      const rect = frame.getBoundingClientRect();
      const middleX = rect.left + rect.width / 2, middleY = rect.top + rect.height / 2;
      camera.x += (prior.x - middleX) / (w * camera.z) - (point.x - middleX) / (w * z);
      camera.y += (prior.y - middleY) / (h * camera.z) - (point.y - middleY) / (h * z);
    }
    camera.z = z;
    paint();
  }
  function pan(dx, dy, frame) {
    if (camera.z <= 1) return;
    const { w, h } = dimensions(frame);
    if (!w || !h) return;
    camera.x -= dx / (w * camera.z);
    camera.y -= dy / (h * camera.z);
    paint();
  }
  function gesture() {
    const points = [...pointers.values()];
    if (points.length < 2) return { ...points[0], distance: 0 };
    const [a, b] = points;
    return { frame: a.frame, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  }
  function stop(frame, event) {
    pointers.delete(event.pointerId);
    frame.classList.remove("wsPanning");
    start = pointers.size ? gesture() : null;
  }
  const observer = new ResizeObserver(paint);
  for (const frame of frames) {
    observer.observe(frame);
    frame.querySelector("img").addEventListener("load", paint);
    frame.onpointerdown = (event) => {
      if (event.button !== 0) return;
      frame.setPointerCapture(event.pointerId);
      frame.focus({ preventScroll: true });
      pointers.set(event.pointerId, { frame, x: event.clientX, y: event.clientY });
      start = gesture();
    };
    frame.onpointermove = (event) => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { frame, x: event.clientX, y: event.clientY });
      const now = gesture();
      if (now.distance && start.distance) zoom(camera.z * now.distance / start.distance, now.frame, now, start);
      else if (camera.z > 1) {
        frame.classList.add("wsPanning");
        pan(now.x - start.x, now.y - start.y, now.frame);
      }
      start = now;
    };
    frame.onpointerup = frame.onpointercancel = frame.onlostpointercapture = (event) => stop(frame, event);
    frame.addEventListener("wheel", (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoom(camera.z * Math.exp(-event.deltaY * .012), frame, { x: event.clientX, y: event.clientY });
    }, { passive: false });
    frame.onkeydown = (event) => {
      const moves = { ArrowLeft: [55,0], ArrowRight: [-55,0], ArrowUp: [0,55], ArrowDown: [0,-55] };
      if (event.key === "=" || event.key === "+") zoom(camera.z * 1.25);
      else if (event.key === "-") zoom(camera.z / 1.25);
      else if (event.key === "0") fit();
      else if (moves[event.key]) pan(...moves[event.key], frame);
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
  }
  host.querySelector("[data-ws-tools]").addEventListener("click", (event) => {
    const command = event.target.closest("[data-ws-zoom]")?.dataset.wsZoom;
    if (command === "fit") fit();
    if (command === "in" || command === "out") zoom(camera.z * (command === "in" ? 1.25 : .8));
  });
  paint();
  return () => observer.disconnect();
}

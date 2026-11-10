type Placed = { element: HTMLElement; center: number; row: number };

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

const rowsOf = (letters: HTMLElement[]) => {
  const rows = new Map<number, Placed[]>();
  letters.forEach((element) => {
    const placed = { element, center: element.offsetLeft + element.offsetWidth / 2, row: element.offsetTop };
    const row = rows.get(placed.row);
    if (row) row.push(placed);
    else rows.set(placed.row, [placed]);
  });
  return [...rows.values()];
};

const bendRow = (row: Placed[], tilt: number) => {
  const left = Math.min(...row.map(({ element }) => element.offsetLeft));
  const right = Math.max(...row.map(({ element }) => element.offsetLeft + element.offsetWidth));
  const middle = (left + right) / 2;
  const reach = Math.max(...row.map(({ center }) => Math.abs(center - middle)));
  if (reach === 0 || tilt === 0) return 0;
  const radius = reach / tilt;
  const rise = radius * (1 - Math.cos(tilt));
  row.forEach(({ element, center }) => {
    const angle = (center - middle) / radius;
    element.style.setProperty("--arc-y", `${(radius * (1 - Math.cos(angle)) - rise).toFixed(2)}px`);
    element.style.setProperty("--arc-angle", `${((angle * 180) / Math.PI).toFixed(2)}deg`);
  });
  return rise;
};

export const bendIntoArc = (title: HTMLElement, letters: HTMLElement[]) => {
  const tilt = toRadians(parseFloat(getComputedStyle(title).getPropertyValue("--arc-tilt")) || 0);
  const rises = rowsOf(letters).map((row) => bendRow(row, tilt));
  title.style.setProperty("--arc-rise", `${Math.max(0, ...rises).toFixed(2)}px`);
};

export const keepArced = (title: HTMLElement, letters: HTMLElement[]) => {
  let frame = 0;
  const bend = () => {
    frame = 0;
    bendIntoArc(title, letters);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(bend);
  };
  const observer = new ResizeObserver(schedule);
  observer.observe(title);
  document.fonts?.ready.then(schedule);
  bend();
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
};

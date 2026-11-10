export type Box = { left: number; top: number; right: number; bottom: number };

export const boxAround = (x: number, y: number, width: number, height = width): Box => ({
  left: x - width / 2,
  top: y - height / 2,
  right: x + width / 2,
  bottom: y + height / 2,
});

export const overlaps = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const ROW = 160;

const rowsOf = (box: Box) => {
  const rows: number[] = [];
  for (let row = Math.floor(box.top / ROW); row <= Math.floor(box.bottom / ROW); row += 1) rows.push(row);
  return rows;
};

export const createSpace = (blocked: readonly Box[] = []) => {
  const rows = new Map<number, Box[]>();
  const add = (box: Box) =>
    rowsOf(box).forEach((row) => {
      const list = rows.get(row);
      if (list) list.push(box);
      else rows.set(row, [box]);
    });
  const fits = (box: Box) => rowsOf(box).every((row) => !(rows.get(row) ?? []).some((other) => overlaps(box, other)));
  const claim = (box: Box) => {
    if (!fits(box)) return false;
    add(box);
    return true;
  };
  blocked.forEach(add);
  return { fits, claim, occupy: add };
};

export type Space = ReturnType<typeof createSpace>;

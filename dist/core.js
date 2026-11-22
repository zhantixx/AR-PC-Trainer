export const PARTS = Object.freeze({
  cpu: { name: 'Процессор', title: 'Установи процессор', socket: 'сокет процессора', hint: 'Квадратный сокет CPU расположен в верхней части платы, левее длинных слотов памяти.', description: 'Найди квадратный сокет в верхней части платы и нажми на него.', position: [-0.22, 0.62, 0.16], size: [0.78, 0.78, 0.10] },
  ram: { name: 'Оперативная память', title: 'Установи память', socket: 'слот оперативной памяти DDR4', hint: 'Найди длинный вертикальный слот DDR4 справа от процессорного сокета.', description: 'Найди длинный слот DDR4 справа от процессора и нажми на него.', position: [0.94, 0.62, 0.17], size: [0.23, 1.52, 0.14] },
  ssd: { name: 'Накопитель', title: 'Установи SSD', socket: 'разъём M.2', hint: 'Разъём M.2 — узкая горизонтальная область под процессором, над длинным слотом PCIe.', description: 'Найди горизонтальный разъём M.2 под процессором и нажми на него.', position: [-0.18, -0.44, 0.17], size: [1.14, 0.32, 0.10] }
});

export function createTraining(now = () => Date.now()) {
  const installed = new Set();
  let selected = 'cpu', errors = 0, startedAt = now(), finishedAt = null;
  return {
    get selected() { return selected; },
    get installed() { return new Set(installed); },
    get count() { return installed.size; },
    get errors() { return errors; },
    get complete() { return installed.size === 3; },
    get elapsed() { return Math.max(0, Math.floor(((finishedAt ?? now()) - startedAt) / 1000)); },
    select(id) {
      if (!Object.hasOwn(PARTS, id) || installed.has(id)) return false;
      selected = id;
      return true;
    },
    install(socket) {
      if (!Object.hasOwn(PARTS, socket)) return { type: 'invalid' };
      if (installed.has(socket)) return { type: 'duplicate', part: socket };
      if (installed.size === 3) return { type: 'complete' };
      if (socket !== selected) { errors++; return { type: 'wrong', part: selected }; }
      const part = selected;
      installed.add(part);
      if (installed.size === 3) finishedAt = now();
      else selected = Object.keys(PARTS).find(id => !installed.has(id));
      return { type: 'installed', part, complete: installed.size === 3 };
    },
    reset() { installed.clear(); selected = 'cpu'; errors = 0; startedAt = now(); finishedAt = null; }
  };
}

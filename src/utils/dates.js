// Datas são strings 'AAAA-MM-DD' no fuso local do usuário.
const pad = (n) => String(n).padStart(2, '0');

export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hoje = () => toISO(new Date());

export function parseISO(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d, 12);
}

export function isDataValida(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  return toISO(parseISO(iso)) === iso && iso >= '2000-01-01';
}

export function addDias(iso, n) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export const diffDias = (de, ate) => Math.round((parseISO(ate) - parseISO(de)) / 86400000);

// Segunda-feira da semana.
export const inicioSemana = (iso) => addDias(iso, -((parseISO(iso).getDay() + 6) % 7));
export const inicioMes = (iso) => `${iso.slice(0, 7)}-01`;

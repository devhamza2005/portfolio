import type { Change } from "./portfolio-v2.data";

type EducationRow = { id: string; school: string; order: number };

export function planEducationOrder(
  rows: EducationRow[],
  schools: readonly string[],
  order: Change<number>,
) {
  const [row] = rows;
  if (!row) return { kind: "CONFLIT", detail: "diplôme introuvable" } as const;
  if (rows.length !== 1) return { kind: "CONFLIT", detail: "diplôme dupliqué" } as const;
  if (!schools.includes(row.school)) return { kind: "CONFLIT", detail: "établissement inattendu" } as const;
  if (row.order === order.to) return { kind: "DÉJÀ À JOUR", detail: "order" } as const;
  if (row.order !== order.from) return { kind: "CONFLIT", detail: "ordre inattendu" } as const;
  return { kind: "MODIF", detail: `order : ${row.order} → ${order.to}`, id: row.id, order: order.to } as const;
}

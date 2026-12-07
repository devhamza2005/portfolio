import { describe, expect, it } from "vitest";
import { planEducationOrder } from "../../../prisma/content/education-order";
import { EDUCATION_ORDER_SHIFT } from "../../../prisma/content/portfolio-v2.data";

const shift = EDUCATION_ORDER_SHIFT[1]!;
const renamed = { id: "education", school: "SUP2I / SUPEMIR", order: shift.order.from };
const plan = (rows: (typeof renamed)[]) => planEducationOrder(rows, shift.schools, shift.order);

describe("education order synchronization", () => {
  it("updates only the order for a known renamed school and is idempotent", () => {
    const first = plan([renamed]);
    expect(first).toEqual({ kind: "MODIF", detail: expect.any(String), id: renamed.id, order: shift.order.to });
    expect(plan([{ ...renamed, order: shift.order.to }]).kind).toBe("DÉJÀ À JOUR");
  });

  it.each([
    ["missing degree", []],
    ["duplicate degree", [renamed, { ...renamed, id: "duplicate" }]],
    ["unexpected school", [{ ...renamed, school: "Autre établissement" }]],
    ["unexpected order", [{ ...renamed, order: 99 }]],
  ] as const)("rejects %s", (_, rows) => {
    expect(plan([...rows]).kind).toBe("CONFLIT");
  });
});

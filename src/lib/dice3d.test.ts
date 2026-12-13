import { expect, test } from "vitest";
import { DICE, SOLIDS, neighbor, render3d, restM, rollM, tipM, type Mat } from "@/lib/dice3d";

const close = (A: Mat, B: Mat) => A.every((r, i) => r.every((x, j) => Math.abs(x - B[i][j]) < 1e-6));
const finite = (M: Mat) => M.flat().every(Number.isFinite);

test("chaque dé a le bon nombre de faces", () => {
  expect(DICE.map((d) => SOLIDS[d].faces.length)).toEqual([4, 6, 8, 10, 12, 20]);
});

test("la face voisine partage une arête, pour chaque face de chaque dé", () => {
  for (const d of DICE)
    SOLIDS[d].faces.forEach((f, i) => {
      const j = neighbor(d, i);
      expect(j).not.toBe(i);
      expect(SOLIDS[d].faces[j].filter((v) => f.includes(v)).length).toBeGreaterThanOrEqual(2);
    });
});

test("la bascule ne produit jamais de NaN, même en demi-tour, et finit sur la face visée", () => {
  for (const d of DICE)
    for (let a = 0; a < d; a++)
      for (let b = 0; b < d; b++)
        for (const u of [0, 0.3, 0.7, 1]) expect(finite(tipM(d, a, b, u))).toBe(true);
  for (const d of DICE) expect(close(tipM(d, 0, neighbor(d, 0), 1), restM(d, neighbor(d, 0)))).toBe(true);
});

test("le roulé finit posé sur la face tirée", () => {
  expect(close(rollM(20, 7, 1, 11, -9), restM(20, 7))).toBe(true);
});

test("le jet brut est lisible au repos, et le total (même impossible) en doré", () => {
  for (const d of DICE) {
    const face = render3d(d, restM(d, 0), { 0: 3 }).faces.find((f) => f.label === "3");
    expect(face?.fs).toBeGreaterThan(0);
  }
  const top2 = neighbor(20, 0);
  const f = render3d(20, restM(20, top2), { 0: 20, [top2]: 23 }, top2).faces.find((x) => x.gold);
  expect(f?.label).toBe("23");
});

test("au repos, la face du résultat est la plus grande pour chaque face de chaque dé", () => {
  for (const d of DICE)
    for (let i = 0; i < d; i++) {
      const faces = render3d(d, restM(d, i), { [i]: 99 }).faces;
      const best = faces.reduce((a, b) => (b.fs > a.fs ? b : a));
      expect(best.label).toBe("99");
    }
});

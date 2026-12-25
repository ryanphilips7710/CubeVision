import test from "node:test";
import assert from "node:assert/strict";
import { applyMoves, faceletsFromState, invertMoves, isSolved, parseMoves, stateFromFacelets } from "./cube.js";

const solvedText = "U".repeat(9) + "R".repeat(9) + "F".repeat(9) + "D".repeat(9) + "L".repeat(9) + "B".repeat(9);
test("facelet state round trips in row-major URFDLB order", () => assert.equal(faceletsFromState(stateFromFacelets(solvedText)), solvedText));
test("four quarter turns and a move with its inverse restore state", () => {
  for (const move of "URFDLB") assert.equal(faceletsFromState(applyMoves(stateFromFacelets(solvedText), [move, move, move, move])), solvedText);
  assert.equal(faceletsFromState(applyMoves(stateFromFacelets(solvedText), ["R", "R'"])), solvedText);
});
test("double moves and scramble inverse restore solved cube", () => {
  const base = stateFromFacelets(solvedText);
  assert.equal(faceletsFromState(applyMoves(base, ["F2", "F2"])), solvedText);
  const scramble = parseMoves("R U F2 L' D B2");
  const scrambled = applyMoves(base, scramble);
  assert.equal(isSolved(applyMoves(scrambled, invertMoves(scramble))), true);
});

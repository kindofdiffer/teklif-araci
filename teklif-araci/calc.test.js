const test = require("node:test");
const assert = require("node:assert");
const { suggestedCosts, calculate } = require("./calc.js");
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
const item = { name: "A", unit: "kg", qty: 1000, price: 3 };
const amount = value => ({ value, type: "amount" });

test("depot example: 3600 cost, 3.60 per kg, 4.32 price", () => {
  const { lines, totals } = calculate({ items: [item], costs: [amount(300), amount(100), amount(200)], markup: 20, rate: 1 });
  close(totals.cost, 3600); close(lines[0].unitCost, 3.6); close(lines[0].unitPrice, 4.32); close(totals.profit, 720);
});
test("percent cost, exchange rate and per-product markup", () => {
  const { totals, lines } = calculate({ items: [{ ...item, markup: "10" }], costs: [{ value: 5, type: "percent" }], markup: 20, rate: 2 });
  close(totals.cost, 6300); close(lines[0].unitPrice, 6.93);
});
test("costs are fully shared between products", () => {
  const { lines } = calculate({ items: [item, { ...item, qty: 500 }], costs: [amount(450)], markup: 0, rate: 1 });
  close(lines[0].unitCost * 1000 + lines[1].unitCost * 500, 4950);
});
test("EXW to depot, sold DAP", () => {
  assert.deepStrictEqual(suggestedCosts("depot", "EXW", "DAP"),
    ["loading", "export", "transport", "insurance", "handling", "storage", "delivery", "commission", "other"]);
});
test("supplier delivers duty paid: only my own costs remain", () => {
  assert.deepStrictEqual(suggestedCosts("direct", "DDP", "DDP"), ["commission", "other"]);
});

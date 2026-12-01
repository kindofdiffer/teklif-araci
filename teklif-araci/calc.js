// Business logic only (no page access), shared by the browser and the tests.
(function (root) {
  // Which cost lines are probably mine? These are suggestions, the user decides the amounts.
  function suggestedCosts(route, buyTerm, sellTerm) {
    const depot = route === "depot";
    const iArrangeTransport = depot || sellTerm === "DAP" || sellTerm === "DDP";
    const supplierCovers = {
      EXW: [], FCA: ["loading", "export"],
      DAP: ["loading", "export", "transport", "insurance"],
      DDP: ["loading", "export", "transport", "insurance", "duty", "customs"]
    }[buyTerm];
    const keys = [];
    if (buyTerm === "EXW") keys.push("loading", "export");
    if (iArrangeTransport) keys.push("transport", "insurance");
    if (sellTerm === "DDP") keys.push("duty", "customs");
    if (depot) keys.push("handling", "storage");
    const mine = keys.filter(k => !supplierCovers.includes(k));
    // delivery from the depot to the customer is a separate leg
    if (depot && (sellTerm === "DAP" || sellTerm === "DDP")) mine.push("delivery");
    mine.push("commission", "other");
    return mine;
  }

  // costs: [{ value, type: "amount" | "percent" }], percent is of the goods value
  function calculate({ items, costs, markup, rate }) {
    const goods = items.reduce((s, i) => s + i.qty * i.price, 0);
    const extra = costs.reduce((s, c) => s + (c.type === "percent" ? goods * c.value / 100 : c.value), 0);
    const lines = items.map(i => {
      const value = i.qty * i.price;
      const cost = (value + (goods ? extra * value / goods : 0)) * rate;   // shared by value
      const unitCost = i.qty ? cost / i.qty : 0;
      const margin = i.markup === "" || i.markup === undefined ? markup : Number(i.markup);
      const unitPrice = Math.round(unitCost * (1 + margin / 100) * 100) / 100;   // cents
      return { name: i.name, unit: i.unit, qty: i.qty, unitCost, unitPrice, total: Math.round(unitPrice * i.qty * 100) / 100 };
    });
    const cost = (goods + extra) * rate;
    const revenue = lines.reduce((s, l) => s + l.total, 0);
    return { lines, totals: { goods: goods * rate, extra: extra * rate, cost, revenue, profit: revenue - cost } };
  }

  const api = { suggestedCosts, calculate };
  if (typeof module !== "undefined") module.exports = api;
  else Object.assign(root, api);
})(this);

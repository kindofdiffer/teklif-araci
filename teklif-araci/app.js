const $ = id => document.getElementById(id);
const KEY = "teklif-araci-v1";
const FIELDS = ["route", "buyTerm", "sellTerm", "place", "from", "to", "rate", "markup", "company", "customer", "number", "valid", "payment"];
const TERMS = { EXW: "EXW (fabrika teslim)", FCA: "FCA (taşıyıcıya teslim)", DAP: "DAP (adrese teslim)", DDP: "DDP (her şey dahil)" };
const COSTS = {
  loading: "Yükleme", export: "İhracat gümrük işlemi", transport: "Ana nakliye", insurance: "Sigorta",
  duty: "Gümrük vergisi", customs: "İthalat gümrük müşaviri", handling: "Depo giriş / çıkış", storage: "Depolama ücreti",
  delivery: "Müşteriye dağıtım", commission: "Ödediğim komisyon", other: "Diğer"
};
const PERCENT_BY_DEFAULT = ["duty", "commission"];
const blankItem = () => ({ name: "", qty: "", unit: "kg", price: "", markup: "" });
let items, costs, custom;

const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
const num = v => Math.max(0, Number(v) || 0);
const money = n => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const values = () => Object.fromEntries(FIELDS.map(id => [id, $(id).value]));

function input(value, label, type, onInput) {
  const i = el("input");
  i.type = type; i.value = value; i.setAttribute("aria-label", label);
  if (type === "number") { i.min = 0; i.step = "any"; }
  i.oninput = () => onInput(i.value);
  return i;
}
function select(value, label, options, onInput) {
  const s = el("select");
  options.forEach(([v, text]) => s.add(new Option(text, v)));
  s.value = value; s.setAttribute("aria-label", label);
  s.onchange = () => onInput(s.value);
  return s;
}

function renderItems() {
  $("items").replaceChildren(...items.map((item, index) => {
    const set = key => v => { item[key] = v; update(); };
    const del = el("button", "Sil");
    del.onclick = () => { items.splice(index, 1); if (!items.length) items.push(blankItem()); renderItems(); update(); };
    const row = el("tr");
    [input(item.name, "Ürün", "text", set("name")), input(item.qty, "Miktar", "number", set("qty")),
     select(item.unit, "Birim", ["kg", "adet", "kutu", "kasa", "palet"].map(u => [u, u]), set("unit")),
     input(item.price, "Birim alış fiyatı", "number", set("price")), input(item.markup, "Özel kâr %", "number", set("markup")), del
    ].forEach(node => { const td = el("td"); td.append(node); row.append(td); });
    return row;
  }));
}

const activeKeys = () => suggestedCosts($("route").value, $("buyTerm").value, $("sellTerm").value);

function renderCosts() {
  const line = (name, entry, remove) => {
    const set = key => v => { entry[key] = v; update(); };
    const row = el("div", undefined, "cost");
    row.append(name, input(entry.value, "Masraf tutarı", "number", set("value")),
      select(entry.type, "Masraf tipi", [["amount", "tutar"], ["percent", "%"]], set("type")));
    if (remove) { const b = el("button", "Sil"); b.onclick = remove; row.append(b); }
    return row;
  };
  const suggested = activeKeys().map(key => {
    costs[key] ||= { value: "", type: PERCENT_BY_DEFAULT.includes(key) ? "percent" : "amount" };
    return line(el("span", COSTS[key]), costs[key]);
  });
  const own = custom.map((entry, index) => {
    const wrap = el("div");
    wrap.append(input(entry.name, "Masraf adı", "text", v => { entry.name = v; save(); }));
    const row = line(wrap, entry);
    const b = el("button", "Bu masrafı sil");
    b.onclick = () => { custom.splice(index, 1); renderCosts(); update(); };
    const box = el("div"); box.append(row, b);
    return box;
  });
  $("costs").replaceChildren(...suggested, ...own);
}

// only the lines visible for the chosen route count
const activeCosts = () => [...activeKeys().map(k => costs[k]), ...custom]
  .filter(Boolean).map(c => ({ value: num(c.value), type: c.type }));

function update() {
  const v = values();
  $("rate").disabled = v.from === v.to;
  const filled = items.filter(i => i.name || i.qty || i.price);
  let error = "";
  if (!filled.length) error = "Başlamak için ürün gir ya da \"Örnek yükle\"ye bas.";
  else if (filled.some(i => !i.name || !num(i.qty) || !num(i.price))) error = "Her üründe ad, miktar ve alış fiyatı olmalı.";
  else if (v.from !== v.to && !num(v.rate)) error = "Kur gir.";
  $("error").textContent = error;
  $("print").disabled = !!error;
  for (const id of ["summary", "costTable"]) $(id).hidden = !!error;
  $("quote").replaceChildren();
  save();
  if (error) return;

  const { lines, totals } = calculate({
    items: filled.map(i => ({ ...i, qty: num(i.qty), price: num(i.price) })),
    costs: activeCosts(), markup: num(v.markup), rate: v.from === v.to ? 1 : num(v.rate)
  });
  $("summary").replaceChildren(...[["Mal bedeli", totals.goods], ["Masraflar", totals.extra],
    ["Toplam maliyet", totals.cost], ["Tahmini kâr", totals.profit]].map(([label, value]) => {
    const box = el("div", label);
    box.append(el("strong", `${money(value)} ${v.to}`));
    return box;
  }));
  const row = (cells, tag = "td") => { const r = el("tr"); cells.forEach((c, i) => r.append(el(tag, c, i ? "num" : ""))); return r; };
  $("internal").replaceChildren(...lines.map(l => row([l.name, `${money(l.unitCost)} / ${l.unit}`, `${money(l.unitPrice)} / ${l.unit}`])));
  renderQuote(v, lines, totals, row);
}

// the customer document never contains purchase prices, costs or profit
function renderQuote(v, lines, totals, row) {
  const head = el("div", undefined, "quote-head"), left = el("div"), right = el("div");
  left.append(el("h2", v.company || "Firma adı"), el("div", `Sayın: ${v.customer || "—"}`));
  right.append(el("h2", "FİYAT TEKLİFİ"), el("div", `No: ${v.number || "—"}`), el("div", `Tarih: ${new Date().toLocaleDateString("tr-TR")}`));
  head.append(left, right);
  const table = el("table"), thead = el("thead"), tbody = el("tbody");
  thead.append(row(["Ürün", "Miktar", "Birim fiyat", "Tutar"], "th"));
  tbody.append(...lines.map(l => row([l.name, `${l.qty.toLocaleString("tr-TR")} ${l.unit}`, money(l.unitPrice), money(l.total)])));
  table.append(thead, tbody);
  const scroll = el("div", undefined, "scroll");
  scroll.append(table);
  const valid = v.valid ? new Date(`${v.valid}T00:00`).toLocaleDateString("tr-TR") : "—";
  $("quote").replaceChildren(head, scroll,
    el("p", `Genel toplam: ${money(totals.revenue)} ${v.to}`, "quote-total"),
    el("p", `Teslim şekli: ${v.sellTerm} ${v.place} (Incoterms 2020)`),
    el("p", `Ödeme: ${v.payment || "—"} · Geçerlilik: ${valid}`),
    el("p", "Fiyatlara KDV dahil değildir.", "hint"));
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ items, costs, custom, fields: values() })); } catch {}
}
function load(data) {
  items = data?.items?.length ? data.items : [blankItem()];
  costs = data?.costs || {};
  custom = data?.custom || [];
  const defaults = { route: "direct", buyTerm: "EXW", sellTerm: "DAP", from: "EUR", to: "EUR", markup: "20" };
  FIELDS.forEach(id => $(id).value = data?.fields?.[id] ?? defaults[id] ?? "");
  renderItems(); renderCosts(); update();
}

for (const [code, text] of Object.entries(TERMS)) { $("buyTerm").add(new Option(text, code)); $("sellTerm").add(new Option(text, code)); }
for (const c of ["EUR", "USD", "TRY", "CZK", "SEK"]) { $("from").add(new Option(c)); $("to").add(new Option(c)); }

FIELDS.forEach(id => $(id).addEventListener("input", () => {
  if (id === "from" || id === "to") $("rate").value = "";       // a rate belongs to one currency pair
  if (["route", "buyTerm", "sellTerm"].includes(id)) renderCosts();
  update();
}));
$("add").onclick = () => { items.push(blankItem()); renderItems(); update(); };
$("addCost").onclick = () => { custom.push({ name: "", value: "", type: "amount" }); renderCosts(); update(); };
$("print").onclick = () => window.print();
$("clear").onclick = () => { if (confirm("Mevcut teklif silinsin mi?")) load(null); };
$("example").onclick = () => {
  if (items.some(i => i.name) && !confirm("Mevcut teklifin yerine örnek yüklensin mi?")) return;
  load({
    items: [{ name: "Ceviz", qty: "1000", unit: "kg", price: "3", markup: "" }],
    costs: { transport: { value: "300", type: "amount" }, storage: { value: "100", type: "amount" }, delivery: { value: "200", type: "amount" } },
    fields: { route: "depot", buyTerm: "EXW", sellTerm: "DAP", place: "Prag", from: "EUR", to: "EUR", markup: "20",
      company: "Örnek Ticaret", customer: "Müşteri A", number: "T-001", payment: "14 gün vadeli" }
  });
};

let saved = null;
try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
load(saved);

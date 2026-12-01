# Teklif Aracı (Import/Export Quotation Tool)

A browser tool for traders: enter products, pick the route (direct or third-party warehouse) and the
Incoterms on both sides, fill in the suggested cost lines and get a customer quotation.

## Features
- Cost line suggestions based on route and Incoterms (EXW, FCA, DAP, DDP)
- Fixed or percentage costs, shared between products by value
- Global or per-product markup, currency conversion with a manual rate
- Printable quotation without internal costs; data kept in the browser

## Run
Open `index.html`. No installation.

## Test
`node --test`

## Files
`calc.js` logic · `app.js` interface · `style.css` design · `calc.test.js` tests

## Limitations
Cost suggestions are a simplified guide, not a full statement of Incoterms 2020 obligations.
Duty is calculated on goods value only. VAT is not included.

## Planned (version 2)
Invoice draft, warehouse and stock tracking, payments, deposit containers, user accounts.

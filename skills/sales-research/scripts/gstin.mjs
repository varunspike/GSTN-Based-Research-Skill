#!/usr/bin/env node
// Checks a GSTIN (format + check digit) and decodes what it reveals offline.
// Usage: node gstin.mjs <GSTIN>   -> prints JSON, exit 1 if invalid.
import { basename } from "node:path";

const CH = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const STATES = { "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand", "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur", "15": "Mizoram", "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal", "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat", "26": "Dadra and Nagar Haveli and Daman and Diu", "27": "Maharashtra", "29": "Karnataka", "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry", "35": "Andaman and Nicobar Islands", "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh", "97": "Other Territory" };
const PAN_TYPE = { P: "Individual / proprietor", C: "Company", F: "Firm / LLP", H: "Hindu Undivided Family", A: "Association of persons", T: "Trust", B: "Body of individuals", L: "Local authority", J: "Artificial juridical person", G: "Government" };

export function checkDigit(first14) {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const p = CH.indexOf(first14[i]) * (i % 2 ? 2 : 1);
    sum += Math.floor(p / 36) + (p % 36);
  }
  return CH[(36 - (sum % 36)) % 36];
}

export function parseGstin(raw) {
  const g = String(raw || "").trim().toUpperCase();
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g)) return { valid: false, gstin: g, error: "Format is wrong. A GSTIN has 15 characters, for example 29ABCDE1234F1Z5." };
  if (checkDigit(g.slice(0, 14)) !== g[14]) return { valid: false, gstin: g, error: "Check digit is wrong. Look for a typing error." };
  const pan = g.slice(2, 12);
  return { valid: true, gstin: g, state: STATES[g.slice(0, 2)] || "Unknown state code", pan, entity_type: PAN_TYPE[pan[3]] || "Unknown", registration_no: g[12] };
}

if (process.argv[1] && basename(process.argv[1]) === "gstin.mjs") {
  const r = parseGstin(process.argv[2]);
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.valid ? 0 : 1);
}

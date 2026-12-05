import assert from "node:assert/strict";
import { test } from "node:test";
import { receiptFileName, receiptText, whatsappNumber, type Receipt } from "./receipt";

test("phone numbers become WhatsApp numbers with the country code", () => {
  assert.equal(whatsappNumber("0300 1234567"), "923001234567");
  assert.equal(whatsappNumber("+92 300-1234567"), "923001234567");
  assert.equal(whatsappNumber("0092 300 1234567"), "923001234567");
  assert.equal(whatsappNumber("3001234567"), "923001234567");
  assert.equal(whatsappNumber("+44 7700 900123"), "447700900123");
  assert.equal(whatsappNumber(""), null);
  assert.equal(whatsappNumber(null), null);
  assert.equal(whatsappNumber("12"), null);
});

const receipt: Receipt = {
  farmName: "Green Acres",
  title: "Milk bill",
  monthLabel: "November 2026",
  days: 30,
  customerName: "Ali Khan",
  issued: "05 Dec 2026",
  lines: [{ product: "Milk", detail: "60 litre in the month", rate: "Rs 190/litre", total: "Rs 11,400" }],
  total: "Rs 11,400",
};

test("the WhatsApp message carries the buyer, each line and the total", () => {
  const text = receiptText(receipt);
  assert.match(text, /Green Acres/);
  assert.match(text, /Billed to: Ali Khan/);
  assert.match(text, /Milk: 60 litre in the month × Rs 190\/litre = Rs 11,400/);
  assert.match(text, /Total payable: Rs 11,400/);
});

test("the picture gets a readable file name", () => {
  assert.equal(receiptFileName(receipt), "bill-ali-khan-november-2026.png");
});

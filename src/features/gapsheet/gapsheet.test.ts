import { describe, expect, it } from "vitest";
import { newWorkbook } from "./lib/workbook/sample";
import { buildContext } from "./lib/ai/context";
import { parseIntent } from "./lib/ai/intent";
import { executeActions } from "./lib/actions/executor";
import { explainActions } from "./lib/ai/explain";

function ask(msg: string, lang: "en" | "he") {
  const state = newWorkbook();
  const r = parseIntent(msg, buildContext(state, null), state, lang);
  if (r.kind !== "action") return { r, state };
  const res = executeActions(r.actions, state, { source: "ai", lang });
  return { r, res, state };
}

describe("GapSheet inside InvestED", () => {
  it("adds up Sales and explains the Excel formula (en)", () => {
    const { r, res } = ask("Add up Sales", "en");
    expect(r.kind).toBe("action");
    expect(res?.status).toBe("success");
    if (r.kind === "action" && res?.status === "success") expect(explainActions(r.actions, r.focus, res.after, "en").excelEquivalent).toMatch(/SUM\(/);
  });
  it("understands Hebrew requests", () => {
    const { r, res } = ask("חשב סך מכירות", "he");
    expect(r.kind).toBe("action");
    expect(res?.status).toBe("success");
  });
  it("asks to clarify instead of guessing", () => {
    expect(ask("asdf qwer", "en").r.kind).toBe("clarification");
  });
});

describe("GapSheet create a new table", () => {
  it("builds a table from a free Hebrew request with named headers", () => {
    const { r, res, state } = ask("בנה טבלה עם כותרות: שם, מחיר, כמות", "he");
    expect(r.kind).toBe("action");
    expect(res?.status).toBe("success");
    if (r.kind !== "action" || res?.status !== "success") return;
    const after = res.after;
    expect(after.sheets.length).toBe(state.sheets.length + 1);
    const sheet = after.sheets.find((s) => s.id === after.activeSheetId)!;
    expect(sheet.cells["A1"].value).toBe("שם");
    expect(sheet.cells["B1"].value).toBe("מחיר");
    expect(sheet.cells["C1"].value).toBe("כמות");
    expect(sheet.cells["A1"].format?.bold).toBe(true);
    // the original sheet is untouched
    expect(after.sheets[0].cells).toEqual(state.sheets[0].cells);
    // Undo path: the record is stored for history
    expect(res.record.actions[0].type).toBe("CREATE_SHEET");
    expect(explainActions(r.actions, r.focus, after, "he").summary).toContain("טבלה חדשה");
  });
  it("builds a table from an English request with named headers", () => {
    const { r, res } = ask("Build a table with headers: Name, Price, Qty", "en");
    expect(r.kind).toBe("action");
    expect(res?.status).toBe("success");
    if (r.kind !== "action" || res?.status !== "success") return;
    const sheet = res.after.sheets.find((s) => s.id === res.after.activeSheetId)!;
    expect([sheet.cells["A1"].value, sheet.cells["B1"].value, sheet.cells["C1"].value]).toEqual(["Name", "Price", "Qty"]);
    expect(explainActions(r.actions, r.focus, res.after, "en").summary).toContain("new table");
  });
  it("creates generic headers when only a column count is given", () => {
    const { r, res } = ask("בנה טבלה עם 4 עמודות", "he");
    expect(r.kind).toBe("action");
    expect(res?.status).toBe("success");
    if (res?.status !== "success") return;
    const sheet = res.after.sheets.find((s) => s.id === res.after.activeSheetId)!;
    expect(sheet.cells["A1"].value).toBe("עמודה 1");
    expect(sheet.cells["D1"].value).toBe("עמודה 4");
  });
  it("uses the topic as the sheet name and quoted names as headers", () => {
    const { r, res } = ask('create a table for Expenses with columns "Item", "Amount"', "en");
    expect(r.kind).toBe("action");
    expect(res?.status).toBe("success");
    if (res?.status !== "success") return;
    const sheet = res.after.sheets.find((s) => s.id === res.after.activeSheetId)!;
    expect(sheet.name).toBe("Expenses");
    expect([sheet.cells["A1"].value, sheet.cells["B1"].value]).toEqual(["Item", "Amount"]);
  });
  it("fills fictitious data rows when the request asks for them (he)", () => {
    const { r, res } = ask("בנה טבלה עם כותרות: שם, מחיר, כמות ועם 3 שורות של נתונים פיקטיביים", "he");
    expect(r.kind).toBe("action");
    expect(res?.status).toBe("success");
    if (r.kind !== "action" || res?.status !== "success") return;
    const sheet = res.after.sheets.find((s) => s.id === res.after.activeSheetId)!;
    // headers stay clean: the rows clause must not leak into them
    expect([sheet.cells["A1"].value, sheet.cells["B1"].value, sheet.cells["C1"].value]).toEqual(["שם", "מחיר", "כמות"]);
    expect(sheet.cells["D1"]).toBeUndefined();
    // 3 data rows, rows 2-4; row 5 stays empty
    expect(sheet.cells["A2"].value).toBeTruthy();
    expect(typeof sheet.cells["B2"].value).toBe("number");
    expect(sheet.cells["A4"].value).toBeTruthy();
    expect(sheet.cells["A5"]).toBeUndefined();
    // no invented formulas
    expect(Object.values(sheet.cells).every((c) => c.formula === null)).toBe(true);
    expect(explainActions(r.actions, r.focus, res.after, "he").summary).toContain("3 שורות נתונים");
  });
  it("fills sample data rows in English and keeps them inside the column count", () => {
    const { r, res } = ask("Build a table with headers: Name, Price, Qty with 2 rows of sample data", "en");
    expect(r.kind).toBe("action");
    expect(res?.status).toBe("success");
    if (res?.status !== "success") return;
    const sheet = res.after.sheets.find((s) => s.id === res.after.activeSheetId)!;
    expect([sheet.cells["A1"].value, sheet.cells["B1"].value, sheet.cells["C1"].value]).toEqual(["Name", "Price", "Qty"]);
    expect(sheet.cells["A2"].value).toBeTruthy();
    expect(sheet.cells["C3"].value).toBeTruthy();
    expect(sheet.cells["D2"]).toBeUndefined();
    expect(sheet.cells["A4"]).toBeUndefined();
  });
  it("creates headers only when no data is requested", () => {
    const { res } = ask("בנה טבלה עם כותרות: שם, מחיר, כמות", "he");
    expect(res?.status).toBe("success");
    if (res?.status !== "success") return;
    const sheet = res.after.sheets.find((s) => s.id === res.after.activeSheetId)!;
    expect(sheet.cells["A2"]).toBeUndefined();
  });
  it("adds a computed column from a Hebrew request (price x qty)", () => {
    const first = ask("בנה טבלה עם כותרות: שם, מחיר, כמות ועם 3 שורות של נתונים פיקטיביים", "he");
    if (first.res?.status !== "success") throw new Error("setup failed");
    const state = first.res.after;
    const r = parseIntent("הוסף עמודה בשם סה״כ לתשלום שמחשבת מחיר כפול כמות", buildContext(state, null), state, "he");
    expect(r.kind).toBe("action");
    if (r.kind !== "action") return;
    const res = executeActions(r.actions, state, { source: "ai", lang: "he" });
    expect(res.status).toBe("success");
    if (res.status !== "success") return;
    const sheet = res.after.sheets.find((s) => s.id === res.after.activeSheetId)!;
    expect(sheet.cells["D1"].value).toBe("סה״כ לתשלום");
    expect(sheet.cells["D2"].formula).toBe("=B2*C2");
    expect(sheet.cells["D2"].computedValue).toBe(Number(sheet.cells["B2"].computedValue ?? sheet.cells["B2"].value) * Number(sheet.cells["C2"].computedValue ?? sheet.cells["C2"].value));
    expect(sheet.cells["D3"].formula).toBe("=B3*C3");
    expect(explainActions(r.actions, r.focus, res.after, "he").summary).toContain("סה״כ לתשלום");
  });
  it("adds a computed column in English", () => {
    const first = ask("Build a table with headers: Name, Price, Qty with 2 rows of sample data", "en");
    if (first.res?.status !== "success") throw new Error("setup failed");
    const state = first.res.after;
    const r = parseIntent("Add a column Total = Price * Qty", buildContext(state, null), state, "en");
    expect(r.kind).toBe("action");
    if (r.kind !== "action") return;
    const res = executeActions(r.actions, state, { source: "ai", lang: "en" });
    expect(res.status).toBe("success");
    if (res.status !== "success") return;
    const sheet = res.after.sheets.find((s) => s.id === res.after.activeSheetId)!;
    expect(sheet.cells["D1"].value).toBe("Total");
    expect(sheet.cells["D2"].formula).toBe("=B2*C2");
  });
  it("asks which columns when the computed-column request names none", () => {
    const r = parseIntent("הוסף עמודה שמחשבת כפל", buildContext(newWorkbook(), null), newWorkbook(), "he");
    expect(r.kind).toBe("clarification");
  });
  it("asks what to create when the request has no headers and no count", () => {
    const { r } = ask("new table", "en");
    expect(r.kind).toBe("clarification");
    if (r.kind === "clarification") expect(r.options.length).toBeGreaterThan(0);
  });
});

import { csvToWorkbook, sheetToCsv } from "./lib/io";
describe("GapSheet CSV", () => {
  it("round-trips and never turns imported text into a formula", () => {
    const wb = csvToWorkbook("Name,Sales\r\nDan,10\r\nEve,=1+1\r\n", "t.csv");
    const sheet = wb.sheets[0];
    expect(sheet.cells["B2"].value).toBe(10);
    expect(sheet.cells["B3"].formula).toBeNull();
    expect(sheetToCsv(sheet)).toContain("Dan,10");
  });
});

import { parseInput, setCell } from "./lib/workbook/engine";
import { generatePractice } from "./lib/practice/generator";
import { validatePractice } from "./lib/practice/validator";
import { newEntry, verifiedLevel } from "./lib/learning/ledger";
describe("GapSheet practice and mastery", () => {
  it("rejects a wrong answer and accepts the right formula", () => {
    const task = generatePractice("sum", 0, "en");
    expect(validatePractice(task, { state: task.workbook }).correct).toBe(false);
    const wb = setCell(task.workbook, "p1", task.targetCell, parseInput(`=SUM(${task.dataRange})`));
    expect(validatePractice(task, { state: wb }).correct).toBe(true);
  });
  it("only independent first attempts make a skill proficient; help and reveal do not", () => {
    const base = { skill: "sum", kind: "attempt" as const, source: "practice" as const, contextId: "c", hints: 0, revealed: false, correct: true };
    expect(verifiedLevel([newEntry({ ...base, taskId: "practice_sum_0", hints: 1 })], "sum")).not.toBe("PROFICIENT");
    expect(verifiedLevel([newEntry({ ...base, taskId: "practice_sum_0", correct: false, revealed: true })], "sum")).not.toBe("PROFICIENT");
    expect(verifiedLevel([newEntry({ ...base, taskId: "practice_sum_0" })], "sum")).toBe("PROFICIENT");
  });
});

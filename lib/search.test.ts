import { describe, expect, it } from "vitest";

import { matchesQuery, normalizeVi } from "@/lib/search";

describe("normalizeVi", () => {
  it("strips tone marks from accented text", () => {
    expect(normalizeVi("Nguyễn")).toBe("nguyen");
    expect(normalizeVi("Trần Thị Bích Hạnh")).toBe("tran thi bich hanh");
  });

  it("folds đ and Đ, which NFD cannot decompose", () => {
    expect(normalizeVi("Đà Nẵng")).toBe("da nang");
    expect(normalizeVi("đường")).toBe("duong");
    expect(normalizeVi("ĐỖ ĐÌNH ĐẠT")).toBe("do dinh dat");
  });

  it("leaves plain ASCII untouched apart from casing", () => {
    expect(normalizeVi("Hanoi")).toBe("hanoi");
    expect(normalizeVi("NV-01")).toBe("nv-01");
  });

  it("lowercases and trims surrounding whitespace", () => {
    expect(normalizeVi("  KHÓA HỌC  ")).toBe("khoa hoc");
  });

  it("returns an empty string for empty or whitespace-only input", () => {
    expect(normalizeVi("")).toBe("");
    expect(normalizeVi("   ")).toBe("");
  });
});

describe("matchesQuery", () => {
  const fields = ["Nguyễn Văn An", "HV-001", "an.nguyen@sasuco.vn"];

  it("matches an unaccented query against accented data", () => {
    expect(matchesQuery(fields, "nguyen van")).toBe(true);
    expect(matchesQuery(fields, "NGUYEN")).toBe(true);
  });

  it("matches an accented query against accented data", () => {
    expect(matchesQuery(fields, "Văn An")).toBe(true);
  });

  it("matches any field, not only the first", () => {
    expect(matchesQuery(fields, "hv-001")).toBe(true);
    expect(matchesQuery(fields, "sasuco.vn")).toBe(true);
  });

  it("returns false when no field contains the query", () => {
    expect(matchesQuery(fields, "khong ton tai")).toBe(false);
  });

  it("treats an empty or whitespace-only query as a match-all", () => {
    expect(matchesQuery(fields, "")).toBe(true);
    expect(matchesQuery(fields, "   ")).toBe(true);
  });

  it("returns false when there is nothing to search", () => {
    expect(matchesQuery([], "an")).toBe(false);
  });
});

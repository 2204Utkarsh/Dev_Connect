import { createHash, randomBytes } from "node:crypto";
export const str = (v, n = 5000) =>
  typeof v === "string" ? v.trim().slice(0, n) : "";
export const same = (a, b) => String(a?._id ?? a) === String(b?._id ?? b);
export const has = (a, b) => (a || []).some((x) => same(x, b));
export const regex = (s) =>
  new RegExp(str(s, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
export const digest = (s) => createHash("sha256").update(s).digest("hex");
export const random = () => randomBytes(32).toString("hex");
export const validPassword = (p) =>
  typeof p === "string" && p.length >= 8 && Buffer.byteLength(p) <= 72;
export const validEmail = (e) =>
  typeof e === "string" && e.length <= 254 && /^\S+@\S+\.\S+$/.test(e);
export const httpUrl = (v, n = 1000) => {
  if (!v) return "";
  try {
    const u = new URL(str(v, n));
    return ["https:", "http:"].includes(u.protocol) ? u.href : "";
  } catch {
    return "";
  }
};
export const tags = (v) =>
  Array.isArray(v)
    ? [
        ...new Set(
          v
            .slice(0, 20)
            .map((t) => str(t, 50))
            .filter(Boolean),
        ),
      ]
    : [];
export const pageNumber = (v) =>
  Math.max(0, Math.min(100, Math.floor(Number(v) || 0)));

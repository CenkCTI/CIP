import { z } from "zod";
export const text = (min: number, max: number) => z.string().trim().min(min).max(max);
export const referenceIds = z.array(z.uuid()).max(100).refine(ids => new Set(ids).size === ids.length);

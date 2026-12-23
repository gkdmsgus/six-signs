import type { Plan } from "./plan.ts";
export function init(plan: Plan): Promise<void>;
export function frame(t: number): string;
export function overflowed(): string[];
export function portrait(i: number, look?: [number, number], mood?: string, shut?: boolean): string;

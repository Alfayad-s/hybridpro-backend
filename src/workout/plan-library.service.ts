import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, ilike, type SQL } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { DB } from '../db/db.module.js';
import { coachPlanLibrary } from '../db/schema.js';

type Db = PostgresJsDatabase<typeof import('../db/schema.js')>;

const KINDS = ['workout', 'meal'] as const;
type PlanKind = (typeof KINDS)[number];

export type PlanLibraryDto = {
  id: string;
  kind: PlanKind;
  name: string;
  description: string;
  days: unknown[];
  createdAt: string;
  updatedAt: string;
};

export type PlanLibraryInput = {
  kind?: string;
  name?: string;
  description?: string;
  days?: unknown;
};

@Injectable()
export class PlanLibraryService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async list(kind?: string, q?: string) {
    const filters: SQL[] = [];
    const parsedKind = parseKind(kind);
    if (parsedKind) filters.push(eq(coachPlanLibrary.kind, parsedKind));
    const query = q?.trim();
    if (query) filters.push(ilike(coachPlanLibrary.name, `%${query}%`));
    const rows = await this.db
      .select()
      .from(coachPlanLibrary)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(asc(coachPlanLibrary.kind), asc(coachPlanLibrary.name));
    return { plans: rows.map(toDto) };
  }

  async create(input: PlanLibraryInput) {
    const [row] = await this.db
      .insert(coachPlanLibrary)
      .values(toRow(input, true))
      .returning();
    return { plan: toDto(row) };
  }

  async update(id: string, input: PlanLibraryInput) {
    const current = await this.findRow(id);
    if (!current) throw new Error('Plan not found');
    const merged: PlanLibraryInput = {
      kind: current.kind,
      name: current.name,
      description: current.description ?? '',
      days: parseDays(current.days),
      ...input,
    };
    const [row] = await this.db
      .update(coachPlanLibrary)
      .set({ ...toRow(merged, true), updatedAt: new Date() })
      .where(eq(coachPlanLibrary.id, current.id))
      .returning();
    return { plan: toDto(row) };
  }

  async remove(id: string) {
    const current = await this.findRow(id);
    if (!current) throw new Error('Plan not found');
    await this.db.delete(coachPlanLibrary).where(eq(coachPlanLibrary.id, current.id));
    return { ok: true };
  }

  private async findRow(id: string) {
    const key = id.trim();
    if (!/^[0-9a-f-]{36}$/i.test(key)) return null;
    const [row] = await this.db
      .select()
      .from(coachPlanLibrary)
      .where(eq(coachPlanLibrary.id, key))
      .limit(1);
    return row ?? null;
  }
}

function parseKind(raw: unknown): PlanKind | null {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return (KINDS as readonly string[]).includes(value) ? (value as PlanKind) : null;
}

function parseDays(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function toRow(input: PlanLibraryInput, requireName: boolean) {
  const name = input.name?.trim().slice(0, 120) ?? '';
  if (requireName && !name) throw new Error('Name is required');
  const kind = parseKind(input.kind) ?? 'workout';
  return {
    kind,
    name,
    description: input.description?.trim().slice(0, 2000) || null,
    days: JSON.stringify(parseDays(input.days)),
  };
}

function toDto(row: typeof coachPlanLibrary.$inferSelect): PlanLibraryDto {
  return {
    id: row.id,
    kind: parseKind(row.kind) ?? 'workout',
    name: row.name,
    description: row.description ?? '',
    days: parseDays(row.days),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

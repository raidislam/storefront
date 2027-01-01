// Position of the last row sent. It is only a position: the query stays scoped to
// the store, so an edited cursor cannot reach another tenant's rows.
export interface LogPosition {
  createdAt: Date;
  id: string;
}

export function encodeCursor({ createdAt, id }: LogPosition): string {
  return Buffer.from(`${createdAt.toISOString()}|${id}`).toString('base64url');
}

export function decodeCursor(cursor: string): LogPosition | null {
  const [time, id] = Buffer.from(cursor, 'base64url').toString().split('|');
  const createdAt = new Date(time);
  return id && !Number.isNaN(createdAt.getTime()) ? { createdAt, id } : null;
}

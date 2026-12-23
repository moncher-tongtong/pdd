import type { Confirmation, Idea, IdeaSummary, Opinion } from '../../features/idea/entities/idea.entity.js';
import { IdeaRepository } from '../../features/idea/interfaces/idea-repository.interface.js';
import type { SqliteDatabase } from './sqlite-database.js';

export class SqliteIdeaRepository extends IdeaRepository {
  constructor(private readonly database: SqliteDatabase) {
    super();
  }

  add({ id, author, createdAt, label, body, figma, place }: Omit<Idea, 'opinions' | 'participants'>): void {
    this.database.run(
      'INSERT INTO idea (id, created_at, author, label, body, figma, place) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id,
      createdAt,
      author,
      label,
      body,
      figma ?? null,
      place ? JSON.stringify(place) : null,
    );
  }

  findAll(): Idea[] {
    const opinions = this.database.all('SELECT * FROM idea_opinion ORDER BY id');
    const participants = this.database.all('SELECT * FROM idea_participant ORDER BY created_at');
    return this.database.all('SELECT * FROM idea ORDER BY created_at').map((row) => ({
      id: row.id as string,
      createdAt: row.created_at as number,
      author: row.author as string,
      label: row.label as string,
      body: row.body as string,
      ...(row.figma !== null && { figma: row.figma as string }),
      ...(row.place !== null && { place: JSON.parse(row.place as string) as Idea['place'] }),
      opinions: opinions
        .filter(({ idea_id }) => idea_id === row.id)
        .map(({ author, text, created_at }) => ({
          author: author as string,
          text: text as string,
          createdAt: created_at as number,
        })),
      participants: participants
        .filter(({ idea_id }) => idea_id === row.id)
        .map(({ member }) => member as string),
      ...(row.confirmed_by !== null && {
        confirmation: { member: row.confirmed_by as string, createdAt: row.confirmed_at as number },
      }),
    }));
  }

  addOpinion(id: string, { author, text, createdAt }: Opinion): void {
    this.database.run(
      'INSERT INTO idea_opinion (idea_id, created_at, author, text) VALUES (?, ?, ?, ?)',
      id,
      createdAt,
      author,
      text,
    );
  }

  join(id: string, member: string): void {
    this.database.run(
      'INSERT OR IGNORE INTO idea_participant (idea_id, member, created_at) VALUES (?, ?, ?)',
      id,
      member,
      Date.now() / 1000,
    );
  }

  leave(id: string, member: string): void {
    this.database.run('DELETE FROM idea_participant WHERE idea_id = ? AND member = ?', id, member);
  }

  confirm(id: string, { member, createdAt }: Confirmation): void {
    this.database.run(
      'UPDATE idea SET confirmed_by = ?, confirmed_at = ? WHERE id = ?',
      member,
      createdAt,
      id,
    );
  }

  addSummary(id: string, opinions: number, summary: IdeaSummary): void {
    this.database.run(
      'INSERT INTO idea_summary (idea_id, created_at, opinions, body) VALUES (?, ?, ?, ?)',
      id,
      Date.now() / 1000,
      opinions,
      JSON.stringify(summary),
    );
  }

  latestSummary(id: string): { opinions: number; summary: IdeaSummary } | undefined {
    const [row] = this.database.all(
      'SELECT opinions, body FROM idea_summary WHERE idea_id = ? ORDER BY id DESC LIMIT 1',
      id,
    );
    return (
      row && { opinions: row.opinions as number, summary: JSON.parse(row.body as string) as IdeaSummary }
    );
  }
}

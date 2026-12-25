import type {
  Confirmation,
  Idea,
  IdeaProposal,
  IdeaSummary,
  Opinion,
} from '../../features/idea/entities/idea.entity.js';
import { IdeaRepository } from '../../features/idea/interfaces/idea-repository.interface.js';
import type { ProjectDatabase } from './project-database.js';

export class SqliteIdeaRepository extends IdeaRepository {
  constructor(private readonly database: ProjectDatabase) {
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

  edit(id: string, { label, body, figma }: Omit<IdeaProposal, 'place'>): void {
    this.database.atomically(() => {
      this.database.run(
        'UPDATE idea SET label = ?, body = ?, figma = ? WHERE id = ?',
        label,
        body,
        figma ?? null,
        id,
      );
      this.database.run('DELETE FROM idea_summary WHERE idea_id = ?', id);
    });
  }

  remove(id: string): void {
    this.database.atomically(() => {
      for (const table of ['idea_opinion', 'idea_participant', 'idea_summary'])
        this.database.run(`DELETE FROM ${table} WHERE idea_id = ?`, id);
      this.database.run('DELETE FROM idea WHERE id = ?', id);
    });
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
        .map(({ id, author, text, created_at, dropped }) => ({
          id: id as number,
          author: author as string,
          text: text as string,
          createdAt: created_at as number,
          dropped: dropped === 1,
        })),
      participants: participants
        .filter(({ idea_id }) => idea_id === row.id)
        .map(({ member }) => member as string),
      ...(row.confirmed_by !== null && {
        confirmation: {
          member: row.confirmed_by as string,
          roles: JSON.parse(row.confirmed_roles as string) as string[],
          createdAt: row.confirmed_at as number,
        },
      }),
    }));
  }

  addOpinion(id: string, { author, text, createdAt }: Omit<Opinion, 'id' | 'dropped'>): void {
    this.database.run(
      'INSERT INTO idea_opinion (idea_id, created_at, author, text) VALUES (?, ?, ?, ?)',
      id,
      createdAt,
      author,
      text,
    );
  }

  dropOpinion(opinion: number, dropped: boolean): void {
    this.database.run('UPDATE idea_opinion SET dropped = ? WHERE id = ?', Number(dropped), opinion);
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

  confirm(id: string, { member, roles, createdAt }: Confirmation): void {
    this.database.run(
      'UPDATE idea SET confirmed_by = ?, confirmed_roles = ?, confirmed_at = ? WHERE id = ?',
      member,
      JSON.stringify(roles),
      createdAt,
      id,
    );
  }

  unconfirm(id: string): void {
    this.database.run('UPDATE idea SET confirmed_by = NULL, confirmed_at = NULL WHERE id = ?', id);
  }

  addSummary(id: string, summary: IdeaSummary): void {
    this.database.run(
      'INSERT INTO idea_summary (idea_id, created_at, body) VALUES (?, ?, ?)',
      id,
      Date.now() / 1000,
      JSON.stringify(summary),
    );
  }

  latestSummary(id: string): IdeaSummary | undefined {
    const [row] = this.database.all(
      'SELECT body FROM idea_summary WHERE idea_id = ? ORDER BY id DESC LIMIT 1',
      id,
    );
    return row && (JSON.parse(row.body as string) as IdeaSummary);
  }
}

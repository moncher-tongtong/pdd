import type { Confirmation, Idea, IdeaProposal, IdeaSummary, Opinion } from '../entities/idea.entity.js';

export abstract class IdeaRepository {
  abstract add(idea: Omit<Idea, 'opinions' | 'participants' | 'confirmation'>): void;
  /** 고치기 전의 글을 정리한 것은 지워요. */
  abstract edit(id: string, idea: Omit<IdeaProposal, 'place'>): void;
  /** 의견과 참여자, 정리까지 함께 지워요. */
  abstract remove(id: string): void;
  /** 먼저 올린 것부터 돌려줘요. */
  abstract findAll(): Idea[];
  abstract addOpinion(id: string, opinion: Omit<Opinion, 'id' | 'dropped'>): void;
  abstract dropOpinion(opinion: number, dropped: boolean): void;
  abstract join(id: string, member: string): void;
  abstract leave(id: string, member: string): void;
  abstract confirm(id: string, confirmation: Confirmation): void;
  abstract unconfirm(id: string): void;
  /** 앞의 것을 지우지 않고 쌓아요. */
  abstract addSummary(id: string, summary: IdeaSummary): void;
  abstract latestSummary(id: string): IdeaSummary | undefined;
}

import { Injectable, NotFoundException } from '@nestjs/common';
import type { FeatureRequest } from './entities/feature-request.entity.js';
import { FeatureRequestRepository } from './interfaces/feature-request-repository.interface.js';

@Injectable()
export class FeatureRequestService {
  constructor(private readonly featureRequestRepository: FeatureRequestRepository) {}

  /** 나중에 받은 것부터 돌려줘요. */
  list(): FeatureRequest[] {
    return this.featureRequestRepository.findAll().toReversed();
  }

  find(id: string): FeatureRequest {
    const request = this.featureRequestRepository.find(id);
    if (!request) throw new NotFoundException('PRD를 찾을 수 없어요.');
    return request;
  }

  /** 같은 id의 요청을 마지막으로 지운 때를 1970년부터 센 초예요. 지운 요청의 아이디어를 다시 컨펌하면 같은 id로 돌아와요. */
  removedAt(id: string): number | undefined {
    return this.featureRequestRepository.removedAt(id);
  }

  /** 이 가운데 지워서 없는 요청이에요. 받은 적이 없는 것은 넣지 않아요. */
  removed(ids: string[]): { request: string; removedAt: number }[] {
    return ids.flatMap((request) => {
      if (this.featureRequestRepository.find(request)) return [];
      const removedAt = this.removedAt(request);
      return removedAt === undefined ? [] : [{ request, removedAt }];
    });
  }

  open(request: Omit<FeatureRequest, 'createdAt' | 'deployNow'>): FeatureRequest {
    // 서버의 시계가 뒤로 가면 다시 컨펌한 요청이 지운 때보다 먼저 받은 것이 돼서, Mac이 열 때마다 만든 것을 지워요.
    const createdAt = Math.max(Date.now() / 1000, this.removedAt(request.id) ?? 0);
    const opened = { ...request, deployNow: false, createdAt };
    this.featureRequestRepository.save(opened);
    return opened;
  }

  remove(id: string): void {
    this.featureRequestRepository.remove(id);
  }

  chooseDeploy(id: string, deployNow: boolean): void {
    this.featureRequestRepository.chooseDeploy(id, deployNow);
  }

  changeParticipants(id: string, participants: string[]): void {
    this.featureRequestRepository.changeParticipants(id, participants);
  }
}

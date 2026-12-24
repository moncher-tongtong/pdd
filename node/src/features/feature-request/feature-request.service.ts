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
    if (!request) throw new NotFoundException('없는 요청이에요.');
    return request;
  }

  /** 이 가운데 지운 요청과, 지운 때를 1970년부터 센 초예요. 받은 적이 없는 것은 넣지 않아요. */
  removed(ids: string[]): { request: string; removedAt: number }[] {
    return ids.flatMap((request) => {
      const removedAt = this.featureRequestRepository.removedAt(request);
      return removedAt === undefined ? [] : [{ request, removedAt }];
    });
  }

  open(request: Omit<FeatureRequest, 'createdAt' | 'deployNow'>): FeatureRequest {
    const opened = { ...request, deployNow: false, createdAt: Date.now() / 1000 };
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

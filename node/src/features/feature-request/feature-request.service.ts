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

  /** 이 가운데 지웠거나 만든 적이 없는 요청이에요. */
  missing(ids: string[]): string[] {
    return ids.filter((id) => !this.featureRequestRepository.find(id));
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

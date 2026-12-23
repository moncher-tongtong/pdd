import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { shapeErrors } from '../../utils/shape.util.js';
import { FEATURE_PROPOSAL_SPECS } from './constants/feature-request.constant.js';
import type { FeatureProposal, FeatureRequest } from './entities/feature-request.entity.js';
import { FeatureRequestRepository } from './interfaces/feature-request-repository.interface.js';

@Injectable()
export class FeatureRequestService {
  constructor(private readonly featureRequestRepository: FeatureRequestRepository) {}

  list(): FeatureRequest[] {
    return this.featureRequestRepository.findAll();
  }

  /** 양식에서 틀린 곳이에요. 맞으면 빈 목록이에요. */
  errors(value: unknown): string[] {
    const errors = shapeErrors(value, FEATURE_PROPOSAL_SPECS, 'proposal', '$');
    if (errors.length) return errors;
    const { figma } = value as FeatureProposal;
    return !figma || isFigma(figma) ? [] : ['$.figma: https://www.figma.com 주소여야 해요'];
  }

  propose(proposal: FeatureProposal): FeatureRequest {
    const request = { ...proposal, id: randomUUID().slice(0, 8), createdAt: Date.now() / 1000 };
    this.featureRequestRepository.save(request);
    return request;
  }
}

/** 화면이 링크로 걸고 나중에 AI가 여는 주소라서 다른 곳은 받지 않아요. */
function isFigma(address: string): boolean {
  const url = URL.parse(address);
  return url?.protocol === 'https:' && /^(www\.)?figma\.com$/.test(url.hostname);
}

import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { shapeErrors } from '../../utils/shape.util.js';
import { FEATURE_PROPOSAL_SPECS } from './constants/feature-request.constant.js';
import type { FeatureProposal, FeatureRequest } from './entities/feature-request.entity.js';
import { FeatureRequestRepository } from './interfaces/feature-request-repository.interface.js';

@Injectable()
export class FeatureRequestService {
  constructor(private readonly featureRequestRepository: FeatureRequestRepository) {}

  /** 나중에 받은 것부터 돌려줘요. */
  list(): FeatureRequest[] {
    return this.featureRequestRepository.findAll().toReversed();
  }

  find(id: string): FeatureRequest {
    const request = this.featureRequestRepository.findAll().find((item) => item.id === id);
    if (!request) throw new NotFoundException('없는 요청이에요.');
    return request;
  }

  /** 양식에 적힌 그대로 받아 다듬어요. 빈 칸은 적지 않은 것으로 봐요. */
  propose(form: unknown): FeatureRequest {
    const proposal = filled(form);
    const errors = shapeErrors(proposal, FEATURE_PROPOSAL_SPECS, 'proposal', '$');
    if (errors.length) throw new BadRequestException(errors);
    const { figma } = proposal as FeatureProposal;
    if (figma && !isFigma(figma)) {
      throw new BadRequestException('Figma 주소는 https://www.figma.com/ 으로 시작해야 해요.');
    }
    const request = {
      ...(proposal as FeatureProposal),
      id: randomUUID().slice(0, 8),
      createdAt: Date.now() / 1000,
    };
    this.featureRequestRepository.save(request);
    return request;
  }
}

function filled(form: unknown): unknown {
  if (typeof form !== 'object' || form === null) return form;
  return Object.fromEntries(
    Object.entries(form)
      .map(([key, value]): [string, unknown] => [key, typeof value === 'string' ? value.trim() : value])
      .filter(([, value]) => value !== ''),
  );
}

/** 화면이 링크로 걸고 나중에 AI가 여는 주소라서 다른 곳은 받지 않아요. */
function isFigma(address: string): boolean {
  const url = URL.parse(address);
  return url?.protocol === 'https:' && /^(www\.)?figma\.com$/.test(url.hostname);
}

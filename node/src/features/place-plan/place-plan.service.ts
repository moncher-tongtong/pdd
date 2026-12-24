import { Injectable } from '@nestjs/common';
import { IdeaService } from '../idea/idea.service.js';
import type { Place } from '../product-definition/entities/product-definition.entity.js';
import { RequestStatusService } from '../request-status/request-status.service.js';
import type { PlacePlan } from './interfaces/place-plan-response.interface.js';

@Injectable()
export class PlacePlanService {
  constructor(
    private readonly ideaService: IdeaService,
    private readonly requestStatusService: RequestStatusService,
  ) {}

  /** 무엇이든 붙은 자리만 돌려줘요. 아이디어에서 나온 작업은 아이디어로 보여서 넣지 않아요. */
  list(): PlacePlan[] {
    const plans = new Map<string, PlacePlan>();
    /** 이름은 올릴 때의 것이라 그 뒤에 바뀌었을 수 있어서 보지 않아요. */
    const at = ({ kind, id }: Place): PlacePlan => {
      const key = `${kind} ${id}`;
      const plan = plans.get(key) ?? { kind, id, ideas: [], works: [] };
      plans.set(key, plan);
      return plan;
    };
    for (const { id, label, stage, stageLabel, place } of this.ideaService.list()) {
      if (place) at(place).ideas.push({ id, label, stage, stageLabel });
    }
    for (const { requests } of this.requestStatusService.groups()) {
      for (const { id, label, phase, phaseLabel, place, direct } of requests) {
        if (direct && place) at(place).works.push({ id, label, phase, phaseLabel });
      }
    }
    return [...plans.values()];
  }
}

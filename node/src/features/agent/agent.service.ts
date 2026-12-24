import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { Place } from '../../place.js';
import { shapeErrors } from '../../utils/shape.util.js';
import { Mac } from '../runner/interfaces/mac.interface.js';
import { notManager, TeamService } from '../team/team.service.js';
import { AGENT_SPECS, AGENTS, STATUS_MS } from './constants/agent.constant.js';
import type { AgentId } from './entities/agent.entity.js';
import { AgentRepository } from './interfaces/agent-repository.interface.js';
import type { AgentResponse, AgentStatus } from './interfaces/agent-response.interface.js';
import { Agents } from './interfaces/agents.interface.js';
import type { Agent } from './interfaces/agents.interface.js';

/** 이 프로젝트의 일을 어느 에이전트에게 맡길지 정해요. */
@Injectable()
export class AgentService {
  private asked?: { at: number; away?: string; statuses: Promise<AgentStatus[]> };

  constructor(
    private readonly agentRepository: AgentRepository,
    private readonly agents: Agents,
    private readonly teamService: TeamService,
    private readonly mac: Mac,
    private readonly place: Place,
  ) {}

  /** 일을 시작할 때 한 번만 불러요. 도중에 다시 고르더라도 시작한 에이전트가 마쳐야 해요. */
  chosen(): Agent & { id: AgentId } {
    const id = this.agentRepository.latest() ?? AGENTS[0];
    return { ...this.agents[id], id };
  }

  async find(): Promise<AgentResponse> {
    const team = this.teamService.find();
    return {
      chosen: this.chosen().id,
      agents: await this.statuses(),
      locked: notManager(team, '에이전트를 고를'),
    };
  }

  async choose(form: unknown): Promise<AgentResponse> {
    const { agents, locked } = await this.find();
    if (locked) throw new ForbiddenException(locked);
    const errors = shapeErrors(form, AGENT_SPECS, 'choice', '$');
    if (errors.length) throw new BadRequestException(errors);
    const { agent } = form as { agent: AgentId };
    const blocked = agents.find(({ id }) => id === agent)!.blocked;
    if (blocked) throw new ConflictException(blocked);
    this.agentRepository.add(agent, this.teamService.find().me);
    return this.find();
  }

  /** 명령을 띄워서 묻는 것이라 화면을 그릴 때마다 묻지 않게 잠깐 기억해요. 이은 Mac이 켜지거나 꺼지면 바로 다시 물어요. */
  private statuses(): Promise<AgentStatus[]> {
    const at = Date.now();
    const away = this.mac.away(this.place.id);
    if (!this.asked || away !== this.asked.away || at - this.asked.at > STATUS_MS)
      this.asked = { at, away, statuses: this.ask() };
    return this.asked.statuses;
  }

  private ask(): Promise<AgentStatus[]> {
    return Promise.all(
      AGENTS.map(async (id) => {
        const { name } = this.agents[id];
        return { id, name, blocked: await this.agents[id].blocked() };
      }),
    );
  }
}

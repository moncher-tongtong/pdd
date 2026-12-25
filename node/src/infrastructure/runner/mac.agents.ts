import type { AgentId } from '../../features/agent/entities/agent.entity.js';
import { Agents } from '../../features/agent/interfaces/agents.interface.js';
import type { Agent, AgentOffer, AgentOptions } from '../../features/agent/interfaces/agents.interface.js';
import type { Mac } from '../../features/runner/interfaces/mac.interface.js';

/** 일을 시킨 사람마다 다른 Mac에서 도는 에이전트예요. */
export class MacAgents extends Agents {
  constructor(
    private readonly mac: Mac,
    private readonly project: string,
  ) {
    super();
  }

  of(person: string | undefined, options: AgentOptions): Record<AgentId, Agent> {
    return {
      claude: this.agent('claude', person, options),
      codex: this.agent('codex', person, options),
    };
  }

  offer(person: string, agent: AgentId): Promise<AgentOffer> {
    // Mac이 꺼져 있어서 묻지 못한 것도 지금 쓸 수 없는 까닭이에요.
    return this.mac
      .call(this.project, 'agent.offer', { agent }, { person })
      .catch(({ message }: Error) => ({ blocked: message, efforts: [], models: [] }));
  }

  private agent(agent: AgentId, person: string | undefined, options: AgentOptions): Agent {
    const { mac, project } = this;
    return {
      idea: {
        write: (source, schema, signal) =>
          mac.call(project, 'idea.write', { agent, options, source, schema }, { person, signal }),
      },
      prd: {
        write: (source, schema, signal) =>
          mac.call(project, 'prd.write', { agent, options, source, schema }, { person, signal }),
      },
      chat: {
        reply: (turn, onTold, signal) =>
          mac.call(project, 'chat.reply', { agent, options, turn }, { person, onTold, signal }),
      },
      build: {
        build: (turn, schema, onTold, signal) =>
          mac.call(project, 'build.build', { agent, options, turn, schema }, { person, onTold, signal }),
      },
    };
  }
}

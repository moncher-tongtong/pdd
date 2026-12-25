import type { AgentId } from '../../features/agent/entities/agent.entity.js';
import { Agents } from '../../features/agent/interfaces/agents.interface.js';
import type { Agent } from '../../features/agent/interfaces/agents.interface.js';
import type { Mac } from '../../features/runner/interfaces/mac.interface.js';

/** 일을 시킨 사람마다 다른 Mac에서 도는 에이전트예요. */
export class MacAgents extends Agents {
  constructor(
    private readonly mac: Mac,
    private readonly project: string,
  ) {
    super();
  }

  of(person: string | undefined): Record<AgentId, Agent> {
    return {
      claude: this.agent('claude', 'Claude Code', person),
      codex: this.agent('codex', 'Codex', person),
    };
  }

  private agent(agent: AgentId, name: string, person: string | undefined): Agent {
    const { mac, project } = this;
    return {
      name,
      idea: {
        write: (source, schema, signal) =>
          mac.call(project, 'idea.write', { agent, source, schema }, { person, signal }),
      },
      prd: {
        write: (source, schema, signal) =>
          mac.call(project, 'prd.write', { agent, source, schema }, { person, signal }),
      },
      chat: {
        reply: (turn, onTold, signal) =>
          mac.call(project, 'chat.reply', { agent, turn }, { person, onTold, signal }),
      },
      build: {
        build: (turn, schema, onTold, signal) =>
          mac.call(project, 'build.build', { agent, turn, schema }, { person, onTold, signal }),
      },
      // Mac이 꺼져 있어서 묻지 못한 것도 지금 쓸 수 없는 까닭이에요.
      blocked: () =>
        mac.call(project, 'agent.blocked', { agent }, { person }).then(
          (reason) => reason ?? undefined,
          ({ message }: Error) => message,
        ),
    };
  }
}

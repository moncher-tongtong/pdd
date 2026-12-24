import type { AgentId } from '../../features/agent/entities/agent.entity.js';
import { Agents } from '../../features/agent/interfaces/agents.interface.js';
import type { Agent } from '../../features/agent/interfaces/agents.interface.js';
import type { Mac } from '../../features/runner/interfaces/mac.interface.js';

/** 프로젝트에 이은 Mac의 에이전트예요. */
export class MacAgents extends Agents {
  readonly claude: Agent;
  readonly codex: Agent;

  constructor(mac: Mac, project: string) {
    super();
    const agentOf = (agent: AgentId, name: string): Agent => ({
      name,
      idea: {
        write: (source, schema, signal) =>
          mac.call(project, 'idea.write', { agent, source, schema }, { signal }),
      },
      prd: {
        write: (source, schema, signal) =>
          mac.call(project, 'prd.write', { agent, source, schema }, { signal }),
      },
      chat: {
        reply: (turn, onTold, signal) => mac.call(project, 'chat.reply', { agent, turn }, { onTold, signal }),
      },
      build: {
        build: (turn, schema, onTold, signal) =>
          mac.call(project, 'build.build', { agent, turn, schema }, { onTold, signal }),
      },
      // Mac이 꺼져 있어서 묻지 못한 것도 지금 쓸 수 없는 까닭이에요.
      blocked: () =>
        mac.call(project, 'agent.blocked', { agent }).then(
          (reason) => reason ?? undefined,
          ({ message }: Error) => message,
        ),
    });
    this.claude = agentOf('claude', 'Claude Code');
    this.codex = agentOf('codex', 'Codex');
  }
}

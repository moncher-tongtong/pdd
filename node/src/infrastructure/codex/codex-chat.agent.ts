import type { AgentOptions } from '../../features/agent/interfaces/agents.interface.js';
import { ChatAgent } from '../../features/request-chat/interfaces/chat-agent.interface.js';
import type { ChatTurn } from '../../features/request-chat/interfaces/chat-agent.interface.js';
import { CHAT_ROLE, chatPrompt } from '../agent/chat.prompt.js';
import { guided } from '../agent/guide.prompt.js';
import { answering } from '../agent/limits.js';
import { spawnGroup } from '../process/group.process.js';
import { readLines } from '../process/lines.process.js';
import {
  codexCommand,
  confined,
  INITIALIZE,
  MISSING,
  OWN_TOOLS_ONLY,
  PROFILE,
  UNFINISHED,
} from './codex.command.js';

const OUTDATED =
  '설치된 Codex가 오래돼서 AI가 앱 폴더만 읽게 제한할 수 없어요. ChatGPT 앱이나 codex 명령을 최신 버전으로 업데이트해 주세요.';

/** 보낸 것에 돌아온 답이에요. */
interface Answer {
  /** 무엇에 대한 답인지 알아보게 보낼 때 붙인 이름이에요. 보낸 `method`를 그대로 써요. */
  id: string;
  result?: {
    config?: { mcp_servers: object };
    thread?: { id: string };
    activePermissionProfile?: { id: string } | null;
  };
  error?: { message: string };
}

/** 일하는 동안 알려 오는 것 가운데 쓰는 것이에요. */
type News =
  | { method: 'item/agentMessage/delta'; params: { itemId: string; delta: string } }
  | { method: 'item/completed'; params: { item: { type: string; text?: string } } }
  | { method: 'error'; params: { error: { message: string } } }
  | { method: 'turn/completed'; params: { turn: { status: string; error: { message: string } | null } } };

/** 답을 쓰는 대로 보여 주려고, 다 쓴 말만 내놓는 `codex exec` 대신 `codex app-server`와 이야기해요. */
export class CodexChatAgent extends ChatAgent {
  constructor(
    private readonly app: string,
    private readonly options: AgentOptions,
  ) {
    super();
  }

  async reply(
    turn: ChatTurn,
    onText: (text: string) => void,
    signal: AbortSignal,
  ): Promise<{ text: string; session: string }> {
    const child = spawnGroup(codexCommand(), ['app-server', ...OWN_TOOLS_ONLY], this.app, answering(signal));
    const send = (message: object): void => void child.stdin.write(`${JSON.stringify(message)}\n`);
    const ask = (method: string, params: object): void => send({ id: method, method, params });
    const heard: { session: string; text: string; done: boolean; problem?: string; writing?: string } = {
      session: '',
      text: '',
      done: false,
    };

    const stop = (problem: string): void => {
      heard.problem = problem;
      child.stdin.end();
    };

    const answered = ({ id, result, error }: Answer): void => {
      if (error) return stop(error.message);
      if (id === 'initialize') {
        send({ method: 'initialized' });
        ask('config/read', { cwd: this.app });
      } else if (id === 'config/read') {
        const thread = this.thread(result!.config!.mcp_servers);
        if (turn.session) ask('thread/resume', { ...thread, threadId: turn.session, excludeTurns: true });
        else ask('thread/start', thread);
      } else if (id === 'thread/start' || id === 'thread/resume') {
        // 권한을 모르는 옛 Codex는 받은 이름을 무시하고 이 컴퓨터의 기본 샌드박스로 열어요.
        if (result!.activePermissionProfile?.id !== PROFILE) return stop(OUTDATED);
        heard.session = result!.thread!.id;
        const { model, effort = 'medium', guides } = this.options;
        const input = [{ type: 'text', text: guided(chatPrompt(turn), guides), text_elements: [] }];
        // 사람이 기다리고 있어서, 고르지 않았으면 이 컴퓨터의 설정이 더 오래 생각하게 되어 있어도 따르지 않아요.
        ask('turn/start', { threadId: heard.session, input, model, effort });
      }
    };

    const told = (news: News): void => {
      switch (news.method) {
        case 'item/agentMessage/delta':
          // 코드를 읽기 전에 한 말은 답이 아니라서 새 말을 시작하면 비워요.
          if (heard.writing !== news.params.itemId) heard.text = '';
          heard.writing = news.params.itemId;
          heard.text += news.params.delta;
          onText(heard.text);
          break;
        case 'item/completed':
          if (news.params.item.type === 'agentMessage') heard.text = news.params.item.text!;
          break;
        // 다시 해 보는 동안에도 와서, 끝내 마치지 못했을 때만 까닭으로 써요.
        case 'error':
          heard.problem = news.params.error.message;
          break;
        case 'turn/completed':
          heard.done = news.params.turn.status === 'completed';
          heard.problem = news.params.turn.error?.message ?? heard.problem;
          child.stdin.end();
      }
    };

    const closed = readLines<Answer | News>(child, MISSING, (said) =>
      'method' in said ? told(said) : answered(said),
    );
    ask('initialize', INITIALIZE);
    const complaint = await closed;
    if (!heard.done) throw new Error(`${UNFINISHED}\n${heard.problem ?? complaint}`.trim());
    return { text: heard.text, session: heard.session };
  }

  /** 앱만, 읽기만 하게 해요. 이어 갈 때도 다시 줘야 해요. 이 컴퓨터에 이어 둔 MCP 서버는 이름마다 꺼야 꺼져요. */
  private thread(servers: object): object {
    const off = Object.keys(servers).map((name) => [name, { enabled: false }]);
    return {
      cwd: this.app,
      permissions: PROFILE,
      approvalPolicy: 'never',
      developerInstructions: CHAT_ROLE,
      config: { ...confined('read'), mcp_servers: Object.fromEntries(off) },
    };
  }
}

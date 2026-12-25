import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { Subject } from 'rxjs';
import { Place } from '../../place.js';
import { WatchedMap } from '../../utils/watched-map.util.js';
import { acting } from '../account/account.service.js';
import { AgentService } from '../agent/agent.service.js';
import type { FeatureRequest } from '../feature-request/entities/feature-request.entity.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { RequestPrdService } from '../request-prd/request-prd.service.js';
import { Mac, seatOf } from '../runner/interfaces/mac.interface.js';
import { TeamService } from '../team/team.service.js';
import { RequestChatRepository } from './interfaces/request-chat-repository.interface.js';
import type { RequestChatResponse } from './interfaces/request-chat-response.interface.js';

/** 쓰고 있는 답이에요. */
interface Reply {
  text: string;
  startedAt: number;
  abort: AbortController;
}

@Injectable()
export class RequestChatService implements OnModuleDestroy {
  /** 답을 쓰기 시작하거나 그치면 알려요. */
  readonly changes = new Subject<void>();
  /** 쓰고 있는 답이 바뀔 때마다 알려요. */
  readonly written = new Subject<void>();

  /** 요청마다 쓰고 있는 답이나 마치지 못한 답이에요. 마친 답은 저장소에 있어요. */
  private readonly replies = new WatchedMap<string, Reply | { problem: string; stoppedAt: number }>(() =>
    this.changes.next(),
  );
  private readonly closed = new AbortController();

  constructor(
    private readonly featureRequestService: FeatureRequestService,
    private readonly requestChatRepository: RequestChatRepository,
    private readonly agentService: AgentService,
    private readonly requestPrdService: RequestPrdService,
    private readonly teamService: TeamService,
    private readonly mac: Mac,
    private readonly place: Place,
  ) {}

  find(requestId: string): RequestChatResponse {
    this.featureRequestService.find(requestId);
    const { me } = this.teamService.find();
    const messages = this.teamService
      .named(this.requestChatRepository.messages(requestId))
      .map(({ member, ...said }) => ({ ...said, mine: member === me }));
    const writingPrdSince = this.requestPrdService.find(requestId).writingSince;
    const reply = this.replies.get(requestId);
    if (reply && 'text' in reply) {
      if (reply.text) messages.push({ author: 'agent', text: reply.text, mine: false });
      return { state: 'replying', messages, replyingSince: reply.startedAt, writingPrdSince };
    }
    const last = messages.at(-1);
    return {
      state: !last ? 'new' : last.author === 'agent' ? 'ready' : 'stopped',
      problem: reply?.problem,
      messages,
      writingPrdSince,
    };
  }

  /** 답을 마치지 못하고 멈춘 때예요. 서버를 다시 띄우면 언제 멈췄는지 몰라요. */
  stoppedAt(requestId: string): number | undefined {
    const reply = this.replies.get(requestId);
    return reply && 'stoppedAt' in reply ? reply.stoppedAt : undefined;
  }

  /** 사람의 말을 적고 답을 받기 시작해요. */
  say(requestId: string, form: unknown): RequestChatResponse {
    const text = (form as { text?: unknown } | undefined)?.text;
    if (typeof text !== 'string' || !text.trim()) throw new BadRequestException('메시지를 입력해 주세요.');
    const request = this.featureRequestService.find(requestId);
    if (this.find(requestId).state === 'replying')
      throw new ConflictException('AI가 답변을 마친 뒤에 보내 주세요.');
    const { me } = this.teamService.find();
    this.requestChatRepository.add(requestId, { author: 'person', member: me, text: text.trim() });
    acting.exit(() => void this.reply(request, me));
    return this.find(requestId);
  }

  /** 이야기를 시작하거나, 마치지 못한 답을 다시 받아요. */
  ask(requestId: string): RequestChatResponse {
    const request = this.featureRequestService.find(requestId);
    const { state } = this.find(requestId);
    if (state === 'replying' || state === 'ready')
      throw new ConflictException('AI가 이미 답변했거나 답변하고 있어요.');
    const { me } = this.teamService.find();
    acting.exit(() => void this.reply(request, me));
    return this.find(requestId);
  }

  /** 쓰던 답을 버려요. 사람이 한 말은 남아서 다시 답을 받거나 말을 더할 수 있어요. */
  cancel(requestId: string): RequestChatResponse {
    const reply = this.replies.get(requestId);
    if (!reply || !('abort' in reply)) throw new ConflictException('지금은 AI가 답변하고 있지 않아요.');
    reply.abort.abort();
    this.stop(requestId, 'AI의 답변을 멈췄어요.');
    return this.find(requestId);
  }

  /** 지울 요청의 쓰던 답과 옮겨 적던 PRD를 버려요. */
  forget(requestId: string): void {
    const reply = this.replies.get(requestId);
    if (reply && 'abort' in reply) reply.abort.abort();
    this.replies.delete(requestId);
    this.requestPrdService.forget(requestId);
  }

  onModuleDestroy(): void {
    this.closed.abort();
  }

  private async reply(request: FeatureRequest, person: string): Promise<void> {
    const reply: Reply = { text: '', startedAt: Date.now() / 1000, abort: new AbortController() };
    const signal = AbortSignal.any([reply.abort.signal, this.closed.signal]);
    this.replies.set(request.id, reply);
    try {
      const { left, waiting } = this.requestPrdService.standing(request.id);
      const agent = this.agentService.chosen('chat', person);
      const mac = this.mac.linked(this.place.id, person);
      const seat = mac && seatOf(mac);
      const { text, session } = await agent.worker.reply(
        {
          request,
          messages: this.teamService.named(this.requestChatRepository.messages(request.id)),
          session: seat && this.requestChatRepository.session(request.id, agent, seat),
          prd: this.requestPrdService.latest(request.id),
          left: [...left, ...waiting.map((question) => `결정을 기다려요: ${question}`)],
          policies: this.teamService.team().policies,
        },
        (text) => {
          reply.text = text;
          this.written.next();
        },
        signal,
      );
      if (signal.aborted) return;
      this.requestChatRepository.add(request.id, { author: 'agent', text });
      if (seat) this.requestChatRepository.keepSession(request.id, agent, { seat, session });
      this.replies.delete(request.id);
      this.requestPrdService.begin(request.id, person);
    } catch (error) {
      if (!signal.aborted) this.stop(request.id, (error as Error).message);
    }
  }

  /** 이어 가던 자리가 지워졌거나 쓰다 만 답이 남아 있을 수 있어서, 다음에는 처음부터 들려줘요. */
  private stop(requestId: string, problem: string): void {
    this.requestChatRepository.dropSession(requestId);
    this.replies.set(requestId, { problem, stoppedAt: Date.now() / 1000 });
  }
}

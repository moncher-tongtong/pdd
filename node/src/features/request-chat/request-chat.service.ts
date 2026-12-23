import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import type { FeatureRequest } from '../feature-request/entities/feature-request.entity.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { RequestPrdService } from '../request-prd/request-prd.service.js';
import { TeamService } from '../team/team.service.js';
import { ChatAgent } from './interfaces/chat-agent.interface.js';
import { RequestChatRepository } from './interfaces/request-chat-repository.interface.js';
import type { RequestChatResponse } from './interfaces/request-chat-response.interface.js';

@Injectable()
export class RequestChatService {
  /** 요청마다 쓰고 있는 답이나 답을 마치지 못한 까닭이에요. 마친 답은 저장소에 있어요. */
  private readonly replies = new Map<string, { text: string } | { problem: string }>();

  constructor(
    private readonly featureRequestService: FeatureRequestService,
    private readonly requestChatRepository: RequestChatRepository,
    private readonly chatAgent: ChatAgent,
    private readonly requestPrdService: RequestPrdService,
    private readonly teamService: TeamService,
  ) {}

  find(requestId: string): RequestChatResponse {
    this.featureRequestService.find(requestId);
    const messages = this.requestChatRepository.messages(requestId);
    const writingPrd = this.requestPrdService.find(requestId).state === 'writing';
    const reply = this.replies.get(requestId);
    if (reply && 'text' in reply) {
      if (reply.text) messages.push({ author: 'agent', text: reply.text });
      return { state: 'replying', messages, writingPrd };
    }
    const last = messages.at(-1);
    return {
      state: !last ? 'new' : last.author === 'agent' ? 'ready' : 'stopped',
      problem: reply?.problem,
      messages,
      writingPrd,
    };
  }

  /** 사람의 말을 적고 답을 받기 시작해요. */
  say(requestId: string, form: unknown): RequestChatResponse {
    const text = (form as { text?: unknown } | undefined)?.text;
    if (typeof text !== 'string' || !text.trim()) throw new BadRequestException('할 말을 적어야 해요.');
    const request = this.featureRequestService.find(requestId);
    if (this.find(requestId).state === 'replying') throw new ConflictException('답을 다 쓴 뒤에 보내요.');
    this.requestChatRepository.add(requestId, { author: 'person', text: text.trim() });
    void this.reply(request);
    return this.find(requestId);
  }

  /** 이야기를 시작하거나, 마치지 못한 답을 다시 받아요. */
  ask(requestId: string): RequestChatResponse {
    const request = this.featureRequestService.find(requestId);
    const { state } = this.find(requestId);
    if (state === 'replying' || state === 'ready') throw new ConflictException('새로 답할 말이 없어요.');
    void this.reply(request);
    return this.find(requestId);
  }

  private async reply(request: FeatureRequest): Promise<void> {
    this.replies.set(request.id, { text: '' });
    try {
      const { text, session } = await this.chatAgent.reply(
        {
          request,
          messages: this.requestChatRepository.messages(request.id),
          session: this.requestChatRepository.session(request.id),
          prd: this.requestPrdService.find(request.id).prd,
          policies: this.teamService.find().policies,
        },
        (written) => this.replies.set(request.id, { text: written }),
      );
      this.requestChatRepository.add(request.id, { author: 'agent', text });
      this.requestChatRepository.keepSession(request.id, session);
      this.replies.delete(request.id);
      this.requestPrdService.rewrite(request.id);
    } catch (error) {
      // 이어 가던 자리가 지워져서 실패했을 수 있어요. 다음에는 처음부터 들려줘요.
      this.requestChatRepository.keepSession(request.id, undefined);
      this.replies.set(request.id, { problem: (error as Error).message });
    }
  }
}

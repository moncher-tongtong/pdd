import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { ChatTextDto, RequestChatDto } from './dto/request-chat.dto.js';
import type { RequestChatResponse } from './interfaces/request-chat-response.interface.js';
import { RequestChatService } from './request-chat.service.js';

@ApiTags('request-chat')
@Controller('api/requests/:id/chat')
@UseGuards(TeamGuard)
export class RequestChatController {
  constructor(private readonly requestChatService: RequestChatService) {}

  /** GET /api/requests/:id/chat 으로 요청을 두고 나눈 대화를 내줘요. */
  @Get()
  @ApiOperation({ operationId: 'getChat', summary: '요청을 두고 나눈 대화를 내놓아요.' })
  @ApiOkResponse({ type: RequestChatDto })
  getChat(@Param('id') id: string): RequestChatResponse {
    return this.requestChatService.find(id);
  }

  /** POST /api/requests/:id/chat/messages 로 할 말을 보내고 답을 받기 시작해요. */
  @Post('messages')
  @ApiOperation({ operationId: 'postChatMessage', summary: '할 말을 보내고 답을 받기 시작해요.' })
  @ApiBody({ type: ChatTextDto })
  @ApiCreatedResponse({ type: RequestChatDto })
  postMessage(@Param('id') id: string, @Body() body: unknown): RequestChatResponse {
    return this.requestChatService.say(id, body);
  }

  /** POST /api/requests/:id/chat/reply 로 이야기를 시작하거나 마치지 못한 답을 다시 받아요. */
  @Post('reply')
  @ApiOperation({
    operationId: 'postChatReply',
    summary: '이야기를 시작하거나 마치지 못한 답을 다시 받아요.',
  })
  @ApiCreatedResponse({ type: RequestChatDto })
  postReply(@Param('id') id: string): RequestChatResponse {
    return this.requestChatService.ask(id);
  }

  /** DELETE /api/requests/:id/chat/reply 로 쓰고 있는 답을 취소해요. */
  @Delete('reply')
  @ApiOperation({ operationId: 'deleteChatReply', summary: '쓰고 있는 답을 취소해요.' })
  @ApiOkResponse({ type: RequestChatDto })
  deleteReply(@Param('id') id: string): RequestChatResponse {
    return this.requestChatService.cancel(id);
  }
}

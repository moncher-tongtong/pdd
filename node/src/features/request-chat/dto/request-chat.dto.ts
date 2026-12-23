import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AUTHORS, CHAT_STATES } from '../constants/request-chat.constant.js';
import type { ChatState } from '../entities/request-chat.entity.js';
import type {
  ChatMessageResponse,
  RequestChatResponse,
} from '../interfaces/request-chat-response.interface.js';

export class ChatTextDto {
  @ApiProperty() text!: string;
}

export class ChatMessageDto extends ChatTextDto implements Pick<ChatMessageResponse, keyof ChatMessageDto> {
  @ApiProperty({ enum: AUTHORS, enumName: 'ChatAuthor' }) author!: ChatMessageResponse['author'];
  @ApiPropertyOptional({ description: '말한 사람의 이름이에요. 에이전트의 말이면 없어요.' }) name?: string;
  @ApiProperty({ description: '내가 한 말인지예요.' }) mine!: boolean;
}

export class RequestChatDto implements Pick<RequestChatResponse, keyof RequestChatDto> {
  @ApiProperty({ enum: CHAT_STATES, enumName: 'ChatState' }) state!: ChatState;
  @ApiPropertyOptional({ description: '에이전트가 답을 마치지 못한 까닭이에요.' }) problem?: string;
  @ApiProperty({
    type: [ChatMessageDto],
    description: '먼저 적은 것부터예요. 쓰고 있는 답은 쓴 만큼 마지막에 들어 있어요.',
  })
  messages!: ChatMessageDto[];
  @ApiPropertyOptional({ description: '답을 쓰고 있으면 쓰기 시작한 때예요. 1970년부터 센 초예요.' })
  replyingSince?: number;
  @ApiPropertyOptional({
    description: '마친 답을 PRD로 옮겨 적고 있으면 적기 시작한 때예요. 1970년부터 센 초예요.',
  })
  writingPrdSince?: number;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<ChatMessageDto, ChatMessageResponse>,
  Covers<RequestChatDto, RequestChatResponse>,
] = [true, true];

import { Injectable } from '@nestjs/common';
import { filter, groupBy, map, merge, mergeMap, share, throttleTime } from 'rxjs';
import type { Observable } from 'rxjs';
import { IdeaService } from '../idea/idea.service.js';
import { Place } from '../../place.js';
import { ProductMapService } from '../product-map/product-map.service.js';
import { RequestChatService } from '../request-chat/request-chat.service.js';
import { RequestPrdService } from '../request-prd/request-prd.service.js';
import { Mac } from '../runner/interfaces/mac.interface.js';
import { TOPIC_MILLISECONDS } from './constants/live.constant.js';
import type { Topic } from './entities/live.entity.js';
import { StoredChanges } from './interfaces/stored-changes.interface.js';

/** 저장소에 적은 것과 메모리에만 있는 것이 바뀐 것을 한 줄기로 모아요. */
@Injectable()
export class LiveService {
  readonly topics: Observable<Topic>;

  constructor(
    storedChanges: StoredChanges,
    productMapService: ProductMapService,
    ideaService: IdeaService,
    requestChatService: RequestChatService,
    requestPrdService: RequestPrdService,
    mac: Mac,
    place: Place,
  ) {
    const as = (changes: Observable<void>, topic: Topic): Observable<Topic> => changes.pipe(map(() => topic));
    this.topics = merge(
      storedChanges.topics,
      as(productMapService.changes, 'map'),
      as(ideaService.changes, 'idea'),
      as(requestChatService.changes, 'chat'),
      as(requestChatService.written, 'reply'),
      as(requestPrdService.changes, 'prd'),
      // 만들기는 이은 Mac이 켜질 때까지 기다려서, 켜지고 꺼지면 무엇을 기다리는지가 바뀌어요.
      mac.changes.pipe(
        filter((project) => project === place.id),
        map(() => 'build' as const),
      ),
    ).pipe(
      groupBy((topic) => topic),
      mergeMap((same) =>
        same.pipe(throttleTime(TOPIC_MILLISECONDS, undefined, { leading: true, trailing: true })),
      ),
      share(),
    );
  }
}

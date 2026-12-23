import type { Observable } from 'rxjs';
import type { Topic } from '../entities/live.entity.js';

/** 저장소에 적은 것이 바뀌면 알려요. 서비스마다 알리지 않아도 돼서 새로 적는 것을 빠뜨리지 않아요. */
export abstract class StoredChanges {
  abstract readonly topics: Observable<Topic>;
}

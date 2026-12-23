/** 서버가 내놓는 맵의 모양이에요. 서버의 OpenAPI에서 만든 타입에 화면에서 부르는 이름을 붙여요. */
import type { FlagsDto, MetricsDto } from '@/shared/api/generated/pdd.schemas';

export type {
  BondKind,
  ChartedDto as Charted,
  FlagState,
  LinkDto as Link,
  LinkKind,
  MapViewDto as MapView,
  NodeKind,
  MapPlaceDto as Place,
  State,
} from '@/shared/api/generated/pdd.schemas';

/** 원격에서 받은 플래그 값과 이벤트 지표예요. 받기 전이거나 받지 못했으면 비어 있어요. */
export interface Remote {
  flags?: FlagsDto;
  metrics?: MetricsDto;
}

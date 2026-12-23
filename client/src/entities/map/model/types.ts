/** 서버가 내놓는 맵의 모양이에요. 서버의 OpenAPI에서 만든 타입에 화면에서 부르는 이름을 붙여요. */
import type { FlagsDto, MetricsDto } from '@/shared/api/generated/pdd.schemas';

export type {
  BondKind,
  ChartedDto as Charted,
  FlagState,
  LinkKind,
  MapShapeDto as MapShape,
  MapViewDto as MapView,
  NodeSort,
  PointDto as Point,
  RectDto as Rect,
  MapPlaceDto as Place,
  TreeShapeDto as TreeShape,
  BondLineDto as BondLine,
  CardDto as Card,
} from '@/shared/api/generated/pdd.schemas';

/** 깊이는 얕은 것부터, 상태는 급한 것부터 적혀 있어요. */
export { Level, State } from '@/shared/api/generated/pdd.schemas';

/** 원격에서 받은 플래그 값과 이벤트 지표예요. 받기 전이거나 받지 못했으면 비어 있어요. */
export interface Remote {
  flags?: FlagsDto;
  metrics?: MetricsDto;
}

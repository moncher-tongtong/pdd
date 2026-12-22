import type { MapView, Remote } from '@/entities/map';
import { FeatureParts } from '@/widgets/feature-parts';
import { MapBoard } from '@/widgets/map-board';
import { MapDetail } from '@/widgets/map-detail';

/** 맵과 맵에서 고른 것을 보여 줘요. 원격 값은 받기 전이면 없어요. */
export function MapPage({ view, remote }: { view: MapView; remote?: Remote }) {
  return (
    <div className="map-page">
      <div className="map-main">
        <MapBoard view={view} />
        <FeatureParts view={view} />
      </div>
      <MapDetail view={view} remote={remote} />
    </div>
  );
}

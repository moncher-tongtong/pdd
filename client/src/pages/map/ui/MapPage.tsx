import { useEffect } from 'react';
import { useMap, useRemote } from '@/entities/map';
import type { Charted, Remote } from '@/entities/map';
import { useFollowMap } from '@/features/follow-map';
import { UI } from '@/shared/config/ui';
import { FeatureParts } from '@/widgets/feature-parts';
import { MapBoard } from '@/widgets/map-board';
import { MapDetail } from '@/widgets/map-detail';

/** 서버가 계산한 맵을 받아 보여 줘요. 서버가 새로 받았다고 알리면 다시 받아요. */
export function MapPage() {
  const { data, isError } = useMap();
  const remote = useRemote();
  useFollowMap();

  const title = data?.map?.title;
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);

  if (data) return <ChartedMap charted={data} remote={remote} />;
  return isError ? <ChartedMap charted={{ problems: [UI.loadFailed] }} /> : null;
}

/** 문제가 있으면 맵 위에 보여요. 그릴 수 없을 만큼 틀렸으면 문제만 보여요. 원격 값은 받기 전이면 없어요. */
export function ChartedMap({ charted: { problems, map }, remote }: { charted: Charted; remote?: Remote }) {
  return (
    <>
      {problems.length > 0 && (
        <section className="fm-problems">
          <h2>{UI.problems(problems.length)}</h2>
          <ul>
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </section>
      )}
      {map && (
        <>
          <MapBoard view={map} />
          <MapDetail view={map} remote={remote} />
          <FeatureParts view={map} />
        </>
      )}
    </>
  );
}

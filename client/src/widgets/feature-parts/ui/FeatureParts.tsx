import { Waypoints } from 'lucide-react';
import { useMemo } from 'react';
import { Flags, LinkLegend, lookup, partTree, RuleList, treeShape, TreeSvg } from '@/entities/map';
import type { MapView } from '@/entities/map';
import { useSelection } from '@/features/select-on-map';
import { UI } from '@/shared/config/ui';
import { IconButton } from '@/shared/ui/IconButton';
import { Head } from '@/shared/ui/panel';

const LINK_KINDS = ['navigate', 'trigger', 'data'] as const;

/** 고른 기능을 열어 구성요소를 보여 줘요. 연결은 기능 안에서 끝나는 것만 그려요. */
export function FeatureParts({ view }: { view: MapView }) {
  const { feature, part, litPart, allLinks, togglePart, lightPart, showAllLinks } = useSelection(view);
  const shape = useMemo(() => {
    if (!feature) return undefined;
    const { parts } = lookup(view);
    const within = (id: string): boolean => parts.get(id)!.area === feature.id;
    const links = view.links.filter((link) => within(link.from) && within(link.to));
    return treeShape(partTree(feature, view), links);
  }, [feature, view]);
  if (!shape) return null;

  return (
    <section className={`parts${allLinks ? ' mm-all' : ''}`} id="fm-inside">
      <div className="fm-head">
        <h3>{UI.parts}</h3>
        <div className="fm-tools">
          <LinkLegend kinds={LINK_KINDS} />
          <IconButton
            icon={Waypoints}
            label={UI.allLinks}
            pressed={allLinks}
            onClick={() => showAllLinks(!allLinks)}
          />
        </div>
      </div>
      <TreeSvg shape={shape} lit={litPart} picked={part} onLight={lightPart} onPick={togglePart} />
      {part && (
        <div className="parts-detail" id="fm-part">
          <PartDetail id={part} view={view} />
        </div>
      )}
    </section>
  );
}

/** 고른 구성요소의 정의와 그 구성요소에 걸린 규칙, 결정이에요. */
function PartDetail({ id, view }: { id: string; view: MapView }) {
  const part = lookup(view).parts.get(id)!;
  return (
    <>
      <Head kicker={UI.sorts[part.kind]}>{part.label}</Head>
      <div className="panel-chips">
        <Flags flags={part.flags} />
      </div>
      <p>{part.summary}</p>
      {part.details && (
        <ul className="parts-notes">
          {part.details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}
      <RuleList
        rules={view.rules.filter((rule) => rule.targets.includes(id))}
        more={view.decisions
          .filter((decision) => decision.targets.includes(id))
          .map((decision) => (
            <li key={`decision ${decision.id}`}>
              {UI.decision} {decision.id}: {decision.label}
            </li>
          ))}
      />
    </>
  );
}

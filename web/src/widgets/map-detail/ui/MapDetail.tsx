import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { Flags, keyOf, kindOf, lookup, nodeToken, RuleList } from '@/entities/map';
import type { Lookup, MapView, Remote } from '@/entities/map';
import { useSelection } from '@/features/select-on-map';
import { UI } from '@/shared/config/ui';
import { Head, Row, Section } from '@/shared/ui/panel';
import { FeatureSignals } from './FeatureSignals';

/** 맵에서 고른 것의 정의를 보여 주는 자리예요. 고른 것이 없으면 숨어요. */
export function MapDetail({ view, remote }: { view: MapView; remote?: Remote }) {
  const { picked, pick } = useSelection(view);
  return (
    <aside className="fm-panel" id="fm-panel" aria-live="polite" hidden={!picked}>
      {picked && <Detail token={picked} view={view} remote={remote} onPick={pick} />}
    </aside>
  );
}

const rulesOf = (ids: string[], found: Lookup) => ids.map((id) => found.rules.get(id)!);

/** 결합 여럿이 한 선으로 모였으면 차례로 보여 줘요. */
function Detail({
  token,
  view,
  remote,
  onPick,
}: {
  token: string;
  view: MapView;
  remote?: Remote;
  onPick: (token: string) => void;
}) {
  const found = lookup(view);
  const key = keyOf(token);
  const kind = kindOf(token, found);
  if (kind === 'line') {
    const line = found.lines.get(key!.slice(5))!;
    return (
      <>
        <Head>
          <strong>{line.label}</strong>
          <span className="fm-kind">{UI.levels.line}</span>
        </Head>
        <Row title={UI.goal} text={line.goal} />
      </>
    );
  }
  if (kind === 'product') {
    const product = found.products.get(key!.slice(8))!;
    return (
      <>
        <Head>
          <strong>{product.label}</strong>
          <span className="fm-kind">{UI.levels.product}</span>
        </Head>
        <Row title={UI.problem} text={product.problem} />
        <Flags flags={product.flags} />
      </>
    );
  }
  if (kind === 'feature') {
    const feature = found.features.get(key!)!;
    return (
      <>
        <Head>
          <strong>{feature.label}</strong>
          <span className={`fm-badge s-${feature.state}`}>{UI.verify}</span>
        </Head>
        <Row title={UI.can} text={feature.can} />
        <Row title={UI.hypothesis} text={feature.hypothesis} />
        <Flags flags={feature.flags} />
        <FeatureSignals feature={feature.id} view={view} remote={remote} />
        <RuleList rules={rulesOf(feature.rules, found)} />
      </>
    );
  }
  if (kind === 'outside') {
    const node = found.outside.get(key!)!;
    return (
      <>
        <Head>
          <strong>{node.label}</strong>
          <span className="fm-kind">{UI.outside}</span>
        </Head>
        <p>{node.summary}</p>
        <RuleList rules={rulesOf(node.rules, found)} />
      </>
    );
  }
  const topName = (id: string): string => (found.features.get(id) ?? found.outside.get(id))!.label;
  const partName = (id: string): string => {
    const part = found.parts.get(id)!;
    return part.parent ? `${found.parts.get(part.parent)!.label} › ${part.label}` : part.label;
  };
  const jump = (id: string): ReactNode => (
    <button type="button" className="fm-jump" onClick={() => onPick(nodeToken(id))}>
      {topName(id)}
    </button>
  );
  const indices = token.slice(5).split(',').map(Number);
  return indices.map((index, order) => {
    const bond = view.bonds[index];
    return (
      <Fragment key={index}>
        {order > 0 && <hr />}
        <Head>
          {jump(bond.from)}
          <span className="fm-muted">→</span>
          {jump(bond.to)}
          <span className="fm-kind">{UI.bonds[bond.kind]}</span>
        </Head>
        <RuleList rules={rulesOf(bond.rules, found)} />
        <Section
          title={UI.basis}
          items={bond.basis.map((basis) => (
            <li key={`${basis.from} ${basis.to}`}>
              {partName(basis.from)} → {partName(basis.to)}
            </li>
          ))}
        />
      </Fragment>
    );
  });
}

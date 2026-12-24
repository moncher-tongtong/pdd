import { shapeErrors } from '../../utils/shape.util.js';
import { PRODUCT_DEFINITION_SPECS } from '../product-definition/constants/product-definition.constant.js';
import type {
  ProductDefinition,
  Description,
} from '../product-definition/entities/product-definition.entity.js';
import type { CodeStructure } from '../code-structure/entities/code-structure.entity.js';
import type { Link, Model, Node } from './entities/product-map-model.entity.js';

export const UNDESCRIBED = '설명이 아직 없어요.';

function slug(name: string): string {
  const spaced = name.replace(/(?<=[a-z0-9])(?=[A-Z])/g, '-');
  return spaced
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * 코드에서 읽은 구조에 제품 정의의 이름과 설명을 입혀요.
 *
 * 설명이 없는 노드는 코드 이름으로 두고 문제로 알려요. 코드에 없는 노드와 연결을 설명하면 문제예요.
 */
export function merge(
  definition: unknown,
  structure: CodeStructure,
): { model: Model | null; problems: string[] } {
  const problems = shapeErrors(definition, PRODUCT_DEFINITION_SPECS, 'definition', '$');
  if (problems.length) return { model: null, problems };
  const { nodes: descriptions, links: wordingList, ...rest } = definition as ProductDefinition;

  const described = new Map<string, Description>();
  descriptions.forEach((node, i) => {
    if (described.has(node.code)) problems.push(`nodes[${i}] (${node.id}): code가 같은 노드가 앞에 있어요`);
    described.set(node.code, node);
  });
  const anchors = new Set(structure.nodes.map((node) => node.anchor));
  for (const node of descriptions) {
    if (!anchors.has(node.code)) problems.push(`nodes (${node.id}): 코드에서 찾지 못했어요 (${node.code})`);
  }

  const ids = new Map<string, string>();
  const nodes: Node[] = [];
  for (const found of structure.nodes) {
    const parent = found.parent === undefined ? undefined : ids.get(found.parent);
    const description = described.get(found.anchor);
    let named: Pick<Node, 'id' | 'label' | 'summary' | 'feature' | 'details'>;
    if (description) {
      const { code: _, ...kept } = description;
      named = kept;
    } else {
      const name = slug(found.name) || `node-${nodes.length}`;
      named = { id: parent ? `${parent}.${name}` : name, label: found.name, summary: UNDESCRIBED };
      problems.push(`${found.anchor}: 설명이 없어요. product/map.json의 nodes에 code로 적어요`);
    }
    const node: Node = { ...named, kind: found.kind };
    if (found.flags) node.flags = found.flags;
    if (found.events) node.events = found.events;
    if (parent) node.parent = parent;
    ids.set(found.anchor, node.id);
    nodes.push(node);
  }

  const labels = new Map(nodes.map((node) => [node.id, node.label]));
  const between = (from: string, to: string): string => `${from} → ${to}`;
  const wordings = new Map(wordingList.map((wording) => [between(wording.from, wording.to), wording]));
  const links: Link[] = [];
  for (const found of structure.links) {
    const from = ids.get(found.from)!;
    const to = ids.get(found.to)!;
    const wording = wordings.get(between(from, to));
    wordings.delete(between(from, to));
    const link: Link = { from, to, kind: found.kind, label: wording?.label ?? labels.get(to)! };
    const when = wording?.when ?? found.when;
    if (when) link.when = when;
    links.push(link);
  }
  for (const ends of wordings.keys()) problems.push(`links (${ends}): 코드에서 찾지 못한 연결이에요`);
  return { model: { ...rest, nodes, links }, problems };
}

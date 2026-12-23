import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ApiPropertyOptions } from '@nestjs/swagger';
import { LINK_KINDS, NODE_KINDS } from '../../code-structure/constants/code-structure.constant.js';
import type { LinkKind, NodeKind } from '../../code-structure/entities/code-structure.entity.js';
import { BOND_KINDS, LEVELS, NODE_SORTS, STATES } from '../constants/product-map.constant.js';
import type {
  ProductMapResponse,
  ProductMap,
  RosterFeature,
  RosterGroup,
} from '../interfaces/product-map-response.interface.js';
import type {
  BondLine,
  CardView,
  Level,
  MapShape,
  NodeSort,
  Point,
  Rect,
  TreeShape,
} from '../interfaces/product-map-shape.interface.js';
import type { BondKind, State } from '../entities/product-map-model.entity.js';
import type { Basis } from '../entities/feature-map.entity.js';
import { SignalDto } from '../../code-structure/dto/code-structure.dto.js';
import {
  DecisionDto,
  FeatureDto,
  LineDto,
  NamedMapPlaceDto,
  ProductDto,
} from '../../product-definition/dto/product-definition.dto.js';

// 맵의 모양을 OpenAPI로 적어서 화면이 이 모양대로 만든 코드로 맵을 받게 해요.
// 계산은 `interfaces`의 타입만 알아요. 여기 클래스는 그 타입을 implements 해서 둘이 어긋나면 컴파일이 막아요.
// 제품 정의와 코드 구조에서 그대로 오는 칸은 그 기능의 DTO를 이어 받아요.

const strings: ApiPropertyOptions = { type: [String] };

export class PointDto implements Pick<Point, keyof PointDto> {
  @ApiProperty() x!: number;
  @ApiProperty() y!: number;
}

export class RectDto extends PointDto implements Pick<Rect, keyof RectDto> {
  @ApiProperty() width!: number;
  @ApiProperty() height!: number;
}

export class CardDto extends RectDto implements Pick<CardView, keyof CardDto> {
  @ApiProperty() key!: string;
  @ApiProperty() label!: string;
  @ApiProperty({ enum: NODE_SORTS, enumName: 'NodeSort' }) sort!: NodeSort;
  @ApiProperty({ description: '접힌 묶음에 무엇이 몇 개 들었는지예요. 없으면 비어 있어요.' }) note!: string;
  @ApiPropertyOptional({ enum: STATES, enumName: 'State' }) state?: State;
  @ApiProperty({ description: '플래그로 끌 수 있는지예요.' }) switch!: boolean;
}

export class MapBoxDto implements Pick<MapShape['boxes'][number], keyof MapBoxDto> {
  @ApiProperty({ type: CardDto }) card!: CardDto;
  @ApiProperty({ type: RectDto, description: '묶음의 이름을 적을 자리예요.' }) head!: RectDto;
}

export class MapNodeDto implements Pick<MapShape['nodes'][number], keyof MapNodeDto> {
  @ApiProperty({ type: CardDto }) card!: CardDto;
  @ApiProperty({ ...strings, description: '노드를 감싼 상자예요. 바깥 것부터 적어요.' }) above!: string[];
}

export class BondLineDto implements Pick<BondLine, keyof BondLineDto> {
  @ApiProperty({ type: 'integer', isArray: true, description: '이 선으로 모인 `bonds`의 번호예요.' })
  indices!: number[];
  @ApiProperty() from!: string;
  @ApiProperty() to!: string;
  @ApiProperty({ enum: BOND_KINDS, enumName: 'BondKind' }) kind!: BondKind;
  @ApiProperty({ type: [PointDto] }) points!: PointDto[];
  @ApiPropertyOptional({ enum: STATES, enumName: 'State' }) state?: State;
  @ApiPropertyOptional({ type: RectDto, description: '선의 이름을 적을 자리예요. 틈이 없으면 비워요.' })
  tag?: RectDto;
}

export class MapShapeDto implements Pick<MapShape, keyof MapShapeDto> {
  @ApiProperty({ type: RectDto }) bounds!: RectDto;
  @ApiProperty({ type: [MapBoxDto] }) boxes!: MapBoxDto[];
  @ApiProperty({ type: [MapNodeDto] }) nodes!: MapNodeDto[];
  @ApiProperty({ type: [BondLineDto] }) bonds!: BondLineDto[];
}

export class MapShapesDto implements Pick<ProductMap['shapes'], keyof MapShapesDto> {
  @ApiProperty({ type: MapShapeDto }) line!: MapShapeDto;
  @ApiProperty({ type: MapShapeDto }) product!: MapShapeDto;
  @ApiProperty({ type: MapShapeDto }) feature!: MapShapeDto;
}

export class TreeBranchDto implements Pick<TreeShape['branches'][number], keyof TreeBranchDto> {
  @ApiProperty({ description: '선이 닿는 자식이에요.' }) key!: string;
  @ApiProperty({ type: [PointDto] }) points!: PointDto[];
}

export class TreeLinkDto implements Pick<TreeShape['links'][number], keyof TreeLinkDto> {
  @ApiProperty() from!: string;
  @ApiProperty() to!: string;
  @ApiProperty({ enum: LINK_KINDS, enumName: 'LinkKind' }) kind!: LinkKind;
  @ApiProperty({ type: [PointDto] }) points!: PointDto[];
}

export class TreeShapeDto implements Pick<TreeShape, keyof TreeShapeDto> {
  @ApiProperty({ type: RectDto }) bounds!: RectDto;
  @ApiProperty({ type: [CardDto], description: '첫 노드는 가지의 뿌리인 기능이에요.' }) nodes!: CardDto[];
  @ApiProperty({ type: [TreeBranchDto] }) branches!: TreeBranchDto[];
  @ApiProperty({ type: [TreeLinkDto] }) links!: TreeLinkDto[];
}

export class ProductViewDto
  extends ProductDto
  implements Pick<ProductMap['products'][number], keyof ProductViewDto>
{
  @ApiProperty({ enum: STATES, enumName: 'State' }) state!: State;
  @ApiProperty({ ...strings, description: '제품의 기능을 모두 거두는 원격 플래그예요.' }) flags!: string[];
}

export class SignalViewDto
  extends SignalDto
  implements Pick<ProductMap['flags'][number], keyof SignalViewDto>
{
  @ApiProperty({ ...strings, description: '쓴 곳이 놓인 기능이에요.' }) features!: string[];
}

export class FeatureViewDto
  extends FeatureDto
  implements Pick<ProductMap['features'][number], keyof FeatureViewDto>
{
  @ApiProperty({ enum: STATES, enumName: 'State' }) state!: State;
  @ApiProperty(strings) flags!: string[];
  @ApiProperty(strings) events!: string[];
  @ApiProperty(strings) rules!: string[];
  @ApiProperty({ type: TreeShapeDto, description: '기능을 구성요소로 펼쳐 그릴 자리예요.' })
  tree!: TreeShapeDto;
}

export class OutsideDto implements Pick<ProductMap['outside'][number], keyof OutsideDto> {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiProperty() summary!: string;
  @ApiProperty(strings) rules!: string[];
}

export class PartDto implements Pick<ProductMap['parts'][number], keyof PartDto> {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: NODE_KINDS, enumName: 'NodeKind' }) kind!: NodeKind;
  @ApiProperty() label!: string;
  @ApiProperty() summary!: string;
  @ApiProperty({ description: '이 구성요소가 놓인 기능이나 바깥의 id예요.' }) area!: string;
  @ApiPropertyOptional() feature?: string;
  @ApiPropertyOptional() parent?: string;
  @ApiPropertyOptional(strings) details?: string[];
  @ApiPropertyOptional(strings) flags?: string[];
  @ApiPropertyOptional(strings) events?: string[];
}

export class LinkDto implements Pick<ProductMap['links'][number], keyof LinkDto> {
  @ApiProperty() from!: string;
  @ApiProperty() to!: string;
  @ApiProperty({ enum: LINK_KINDS, enumName: 'LinkKind' }) kind!: LinkKind;
  @ApiProperty() label!: string;
  @ApiPropertyOptional() when?: string;
}

export class BasisDto implements Pick<Basis, keyof BasisDto> {
  @ApiProperty() from!: string;
  @ApiProperty() to!: string;
  @ApiProperty() label!: string;
  @ApiPropertyOptional() when?: string;
}

export class BondDto implements Pick<ProductMap['bonds'][number], keyof BondDto> {
  @ApiProperty() from!: string;
  @ApiProperty() to!: string;
  @ApiProperty({ enum: BOND_KINDS, enumName: 'BondKind' }) kind!: BondKind;
  @ApiProperty({ type: [BasisDto] }) basis!: BasisDto[];
  @ApiProperty(strings) rules!: string[];
}

export class RuleViewDto implements Pick<ProductMap['rules'][number], keyof RuleViewDto> {
  @ApiProperty() id!: string;
  @ApiProperty() text!: string;
  @ApiProperty(strings) targets!: string[];
  @ApiProperty({ enum: STATES, enumName: 'State' }) state!: State;
}

export class RosterProductDto implements Pick<RosterFeature['product'], keyof RosterProductDto> {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
}

export class RosterFeatureDto implements Pick<RosterFeature, keyof RosterFeatureDto> {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiProperty({ description: '할 수 있는 일이에요. 실패했으면 깨진 규칙이에요.' }) text!: string;
  @ApiProperty({ type: RosterProductDto }) product!: RosterProductDto;
  @ApiProperty(strings) flags!: string[];
  @ApiProperty({ type: 'integer' }) ruleCount!: number;
}

export class RosterGroupDto implements Pick<RosterGroup, keyof RosterGroupDto> {
  @ApiProperty({ enum: STATES, enumName: 'State' }) state!: State;
  @ApiProperty({ type: [RosterFeatureDto] }) features!: RosterFeatureDto[];
}

export class MapViewDto implements Pick<ProductMap, keyof MapViewDto> {
  @ApiProperty() title!: string;
  @ApiPropertyOptional({ description: '테스트를 돌린 때예요. 1970년부터 센 초예요.' }) ranAt?: number;
  @ApiProperty({ type: [LineDto] }) lines!: LineDto[];
  @ApiProperty({ type: [ProductViewDto] }) products!: ProductViewDto[];
  @ApiProperty({ type: [FeatureViewDto] }) features!: FeatureViewDto[];
  @ApiProperty({ type: [OutsideDto] }) outside!: OutsideDto[];
  @ApiProperty({ type: [PartDto] }) parts!: PartDto[];
  @ApiProperty({ type: [LinkDto] }) links!: LinkDto[];
  @ApiProperty({ type: [BondDto] }) bonds!: BondDto[];
  @ApiProperty({ type: [RuleViewDto] }) rules!: RuleViewDto[];
  @ApiProperty({ type: [DecisionDto] }) decisions!: DecisionDto[];
  @ApiProperty({ type: [SignalViewDto] }) flags!: SignalViewDto[];
  @ApiProperty({ type: [SignalViewDto] }) events!: SignalViewDto[];
  @ApiProperty({ enum: LEVELS, enumName: 'Level', description: '처음 펼쳐 보일 깊이예요.' }) opened!: Level;
  @ApiProperty({ type: MapShapesDto, description: '깊이마다 맵을 그릴 자리예요.' }) shapes!: MapShapesDto;
  @ApiProperty({ type: [RosterGroupDto], description: '목록으로 볼 때의 기능이에요. 급한 상태부터예요.' })
  roster!: RosterGroupDto[];
}

export class ChartedDto implements Pick<ProductMapResponse, keyof ChartedDto> {
  @ApiProperty({ ...strings, description: '코드와 맵이 맞지 않는 곳이에요.' }) problems!: string[];
  @ApiPropertyOptional({ type: MapViewDto, description: '그릴 수 없을 만큼 틀렸으면 없어요.' })
  map?: MapViewDto;
  @ApiPropertyOptional({
    type: [NamedMapPlaceDto],
    description: '아이디어나 작업을 붙일 수 있는 자리예요. 맵이 없으면 없어요.',
  })
  places?: NamedMapPlaceDto[];
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<ProductViewDto, ProductMap['products'][number]>,
  Covers<FeatureViewDto, ProductMap['features'][number]>,
  Covers<SignalViewDto, ProductMap['flags'][number]>,
  Covers<OutsideDto, ProductMap['outside'][number]>,
  Covers<PartDto, ProductMap['parts'][number]>,
  Covers<LinkDto, ProductMap['links'][number]>,
  Covers<BasisDto, Basis>,
  Covers<BondDto, ProductMap['bonds'][number]>,
  Covers<RuleViewDto, ProductMap['rules'][number]>,
  Covers<RosterFeatureDto, RosterFeature>,
  Covers<RosterGroupDto, RosterGroup>,
  Covers<MapViewDto, ProductMap>,
  Covers<ChartedDto, ProductMapResponse>,
  Covers<CardDto, CardView>,
  Covers<MapBoxDto, MapShape['boxes'][number]>,
  Covers<MapNodeDto, MapShape['nodes'][number]>,
  Covers<BondLineDto, BondLine>,
  Covers<MapShapeDto, MapShape>,
  Covers<TreeShapeDto, TreeShape>,
] = [
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
  true,
];

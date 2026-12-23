import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ApiPropertyOptions } from '@nestjs/swagger';
import { PLACE_KINDS } from '../constants/product-definition.constant.js';
import type {
  Decision,
  Description,
  Feature,
  Line,
  NamedPlace,
  Place,
  Product,
  ProductDefinition,
  Rule,
  Wording,
} from '../entities/product-definition.entity.js';

// 사람이 적는 제품 정의의 모양을 OpenAPI로 적어요. 받을 때는 검사하지 않고, 틀린 곳은 맵을 계산할 때 문제로 나와요.

const strings: ApiPropertyOptions = { type: [String] };

export class LineDto implements Pick<Line, keyof LineDto> {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiProperty() goal!: string;
}

export class ProductDto implements Pick<Product, keyof ProductDto> {
  @ApiProperty() id!: string;
  @ApiProperty() line!: string;
  @ApiProperty() label!: string;
  @ApiProperty() problem!: string;
}

export class FeatureDto implements Pick<Feature, keyof FeatureDto> {
  @ApiProperty() id!: string;
  @ApiProperty() product!: string;
  @ApiProperty() label!: string;
  @ApiProperty() can!: string;
  @ApiProperty() hypothesis!: string;
}

export class RuleDto implements Pick<Rule, keyof RuleDto> {
  @ApiProperty() id!: string;
  @ApiProperty() text!: string;
  @ApiProperty(strings) targets!: string[];
  @ApiPropertyOptional({ ...strings, description: "'Suite/테스트 이름' 꼴이에요." }) tests?: string[];
}

export class DecisionDto implements Pick<Decision, keyof DecisionDto> {
  @ApiProperty() id!: number;
  @ApiProperty() label!: string;
  @ApiProperty() text!: string;
  @ApiProperty(strings) targets!: string[];
}

export class DescriptionDto implements Pick<Description, keyof DescriptionDto> {
  @ApiProperty() id!: string;
  @ApiProperty({ description: '스캐너가 보낸 노드의 anchor예요.' }) code!: string;
  @ApiProperty() label!: string;
  @ApiProperty() summary!: string;
  @ApiPropertyOptional() feature?: string;
  @ApiPropertyOptional(strings) details?: string[];
}

export class WordingDto implements Pick<Wording, keyof WordingDto> {
  @ApiProperty() from!: string;
  @ApiProperty() to!: string;
  @ApiPropertyOptional() label?: string;
  @ApiPropertyOptional() when?: string;
}

export class ProductDefinitionDto implements Pick<ProductDefinition, keyof ProductDefinitionDto> {
  @ApiProperty() title!: string;
  @ApiProperty({ type: [LineDto] }) lines!: LineDto[];
  @ApiProperty({ type: [ProductDto] }) products!: ProductDto[];
  @ApiProperty({ type: [FeatureDto] }) features!: FeatureDto[];
  @ApiProperty({ type: [DescriptionDto] }) nodes!: DescriptionDto[];
  @ApiProperty({ type: [WordingDto] }) links!: WordingDto[];
  @ApiPropertyOptional({ type: [RuleDto] }) rules?: RuleDto[];
  @ApiPropertyOptional({ type: [DecisionDto] }) decisions?: DecisionDto[];
}

export class MapPlaceDto implements Pick<Place, keyof MapPlaceDto> {
  @ApiProperty({ enum: PLACE_KINDS, enumName: 'MapPlaceKind' }) kind!: Place['kind'];
  @ApiProperty() id!: string;
}

export class NamedMapPlaceDto extends MapPlaceDto implements Pick<NamedPlace, keyof NamedMapPlaceDto> {
  @ApiProperty({ description: '제품군부터 이어 적은 이름이에요.' }) label!: string;
}

/** 클래스에 빠뜨린 칸이 있으면 여기서 컴파일이 막아요. */
type Covers<Dto, Shape> = Exclude<keyof Shape, keyof Dto> extends never ? true : never;
export const COVERED: [
  Covers<LineDto, Line>,
  Covers<ProductDto, Product>,
  Covers<FeatureDto, Feature>,
  Covers<RuleDto, Rule>,
  Covers<DecisionDto, Decision>,
  Covers<DescriptionDto, Description>,
  Covers<WordingDto, Wording>,
  Covers<ProductDefinitionDto, ProductDefinition>,
  Covers<MapPlaceDto, Place>,
  Covers<NamedMapPlaceDto, NamedPlace>,
] = [true, true, true, true, true, true, true, true, true, true];

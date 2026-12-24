import { ApiProperty } from '@nestjs/swagger';
import { PLACE_KINDS } from '../constants/product-definition.constant.js';
import type { Feature, Line, NamedPlace, Place, Product } from '../entities/product-definition.entity.js';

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
  Covers<MapPlaceDto, Place>,
  Covers<NamedMapPlaceDto, NamedPlace>,
] = [true, true, true, true, true];

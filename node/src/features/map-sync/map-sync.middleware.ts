import { Injectable } from '@nestjs/common';
import type { NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { MapSyncService } from './map-sync.service.js';

/** 프로젝트에 연결한 저장소의 CI만 들여보내요. 큰 글을 읽기 전에 걸러야 해서 가드가 아니에요. */
@Injectable()
export class MapSyncMiddleware implements NestMiddleware {
  constructor(private readonly mapSyncService: MapSyncService) {}

  async use({ headers, params }: Request, response: Response, next: NextFunction): Promise<void> {
    const token = headers.authorization?.replace(/^Bearer /, '') ?? '';
    const refused = await this.mapSyncService.refusal(params.id as string, token);
    if (refused) {
      response.status(refused.getStatus()).json(refused.getResponse());
      return;
    }
    response.locals.isFromCi = true;
    next();
  }
}

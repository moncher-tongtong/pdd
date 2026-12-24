import { Module } from '@nestjs/common';
import { AdminRepository } from '../../features/admin/interfaces/admin-repository.interface.js';
import { SharedDatabase } from './shared-database.js';
import { SqliteAdminRepository } from './sqlite-admin.repository.js';

/** 고객의 서버가 연 데이터베이스를 받아서 써요. 열고 닫는 것은 그 서버가 해요. */
@Module({
  providers: [
    {
      provide: AdminRepository,
      inject: [SharedDatabase],
      useFactory: (database: SharedDatabase) => new SqliteAdminRepository(database),
    },
  ],
  exports: [AdminRepository],
})
export class SqliteAdminModule {}

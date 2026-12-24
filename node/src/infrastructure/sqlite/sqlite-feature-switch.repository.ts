import type { SwitchId } from '../../features/feature-switch/entities/feature-switch.entity.js';
import { FeatureSwitchRepository } from '../../features/feature-switch/interfaces/feature-switch-repository.interface.js';
import type { SharedDatabase } from './shared-database.js';

export class SqliteFeatureSwitchRepository extends FeatureSwitchRepository {
  constructor(private readonly database: SharedDatabase) {
    super();
  }

  isOn(id: SwitchId, organization: string): boolean | undefined {
    const [row] = this.database.all(
      `SELECT is_on FROM feature_switch WHERE id = ? AND organization_id IN (?, '')
         ORDER BY organization_id DESC LIMIT 1`,
      id,
      organization,
    );
    return row && row.is_on === 1;
  }
}

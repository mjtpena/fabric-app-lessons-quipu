import { entity, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class ContributingFactor {
  @uuid()
  id!: string;

  @uuid()
  incidentId!: string;

  @set(
    'config_change',
    'capacity',
    'dependency',
    'monitoring_gap',
    'process_gap',
    'handoff',
    'data_quality',
    'security',
    'deploy_tooling',
  )
  factor!:
    | 'config_change'
    | 'capacity'
    | 'dependency'
    | 'monitoring_gap'
    | 'process_gap'
    | 'handoff'
    | 'data_quality'
    | 'security'
    | 'deploy_tooling';

  @text({ max: 200, optional: true })
  note?: string;

  @text({ min: 1, max: 60 })
  ownerSub!: string;
}

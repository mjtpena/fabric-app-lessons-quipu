import { date, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class Incident {
  @uuid()
  id!: string;

  @text({ min: 3, max: 100 })
  title!: string;

  @date()
  on!: Date;

  @int()
  severity!: number;

  @text({ min: 1, max: 40 })
  system!: string;

  @int()
  minutesToRestore!: number;

  @text({ max: 500 })
  summary!: string;

  @text({ min: 1, max: 60 })
  ownerSub!: string;

  @text({ min: 1, max: 100 })
  ownerName!: string;
}

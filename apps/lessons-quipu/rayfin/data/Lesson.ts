import { date, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class Lesson {
  @uuid()
  id!: string;

  @uuid()
  incidentId!: string;

  @text({ min: 3, max: 300 })
  text!: string;

  @set('detect', 'respond', 'prevent', 'communicate')
  kind!: 'detect' | 'respond' | 'prevent' | 'communicate';

  @set('proposed', 'adopted', 'retired')
  status!: 'proposed' | 'adopted' | 'retired';

  @date({ optional: true })
  adoptedOn?: Date;

  @date({ optional: true })
  lastCitedOn?: Date;

  @int()
  citations!: number;

  @text({ min: 1, max: 60 })
  ownerSub!: string;
}

import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class ActionItem {
  @uuid()
  id!: string;

  @uuid()
  incidentId!: string;

  @text({ min: 3, max: 120 })
  title!: string;

  @text({ min: 1, max: 60 })
  assigneeSub!: string;

  @text({ min: 1, max: 100 })
  assigneeName!: string;

  @date()
  dueOn!: Date;

  @date({ optional: true })
  doneOn?: Date;

  @set('open', 'done', 'dropped')
  status!: 'open' | 'done' | 'dropped';

  @text({ min: 1, max: 60 })
  ownerSub!: string;
}

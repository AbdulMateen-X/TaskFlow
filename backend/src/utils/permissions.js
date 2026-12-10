export const managers = ['owner', 'admin'];
export const roles = ['owner', 'admin', 'member'];
export const canManage = role => managers.includes(role);
export const canInvite = (actor, target) => (actor === 'owner' && ['admin','member'].includes(target)) || (actor === 'admin' && target === 'member');
export const canChangeRole = (actor, target, next) => actor === 'owner' && ['admin','member'].includes(target) && ['admin','member'].includes(next);
export const canRemove = (actor, target) => (actor === 'owner' && ['admin','member'].includes(target)) || (actor === 'admin' && target === 'member');
export const isId = value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);

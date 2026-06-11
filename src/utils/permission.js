import store from '@/store'

export function hasPermi(permission) {
  if (!permission) {
    return true
  }
  const permissions = store.state?.permissions || []
  if (!permissions.length) {
    return import.meta.env.VITE_APP_PERMISSION_EMPTY_ALLOW === 'true'
  }
  return permissions.includes('*:*:*') || permissions.includes(permission)
}

export function hasAnyPermi(items) {
  if (!Array.isArray(items) || !items.length) {
    return true
  }
  return items.some(item => hasPermi(item))
}

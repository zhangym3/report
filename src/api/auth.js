import request from '@/utils/request'

export function login(data) {
  return request({
    url: '/auth/login',
    method: 'post',
    data,
    allowAnonymous: true,
    waitHostContext: false
  })
}

export function validateSsoTicket(data) {
  return request({
    url: '/auth/sso/validate',
    method: 'post',
    data,
    allowAnonymous: true,
    waitHostContext: false
  })
}

export function logout() {
  return request({
    url: '/auth/logout',
    method: 'delete'
  })
}

export function getCodeImg() {
  return request({
    url: '/code',
    method: 'get',
    timeout: 20000,
    allowAnonymous: true,
    waitHostContext: false
  })
}

export function getInfo() {
  return request({
    url: '/system/user/getInfo',
    method: 'get'
  })
}

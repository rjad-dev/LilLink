import { request } from './auth'

export type Link = { id: string; code: string; targetUrl: string; shortUrl: string; createdAt: string }

export const listLinks = () => request<{ links: Link[] }>('/links').then((data) => data.links)

export const createLink = (url: string) =>
  request<{ link: Link }>('/links', { method: 'POST', body: { url } }).then((data) => data.link)

export const deleteLink = (id: string) => request<null>(`/links/${id}`, { method: 'DELETE' })

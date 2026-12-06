import { request } from './auth'

export type Link = { id: string; code: string; targetUrl: string; shortUrl: string; createdAt: string }

export const listLinks = () => request<{ links: Link[] }>('/links').then((data) => data.links)

export const createLink = (url: string) =>
  request<{ link: Link }>('/links', { method: 'POST', body: { url } }).then((data) => data.link)

export const deleteLink = (id: string) => request<null>(`/links/${id}`, { method: 'DELETE' })

export type Breakdown = { label: string; clicks: number }

export type Analytics = {
  days: number
  totals: { clicks: number; visitors: number }
  daily: { date: string; clicks: number }[]
  breakdowns: {
    countries: Breakdown[]
    browsers: Breakdown[]
    operatingSystems: Breakdown[]
    devices: Breakdown[]
    referrers: Breakdown[]
  }
}

export const getAnalytics = (id: string) => request<Analytics>(`/links/${id}/analytics`)

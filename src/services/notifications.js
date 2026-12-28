import api from './api';

export async function fetchNotifications(params = {}) {
  const response = await api.get('/api/notifications', {
    params: {
      page: params.page ?? 0,
      size: params.size ?? 10,
    },
  });
  return response.data;
}

export async function fetchUnreadCount() {
  const response = await api.get('/api/notifications/unread-count');
  return response.data;
}

export async function markNotificationAsRead(id) {
  const response = await api.put(`/api/notifications/${id}/read`);
  return response.data;
}


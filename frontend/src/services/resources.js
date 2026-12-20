/**
 * Resource-specific API helpers built on the generic client.
 * Each function maps 1:1 to a REST endpoint in backend/api/*.php.
 */

import { api } from './api.js';

export const authApi = {
  me: () => api.get('/auth/me'),
  login: (email, password) => api.post('/auth/login', { email, password }),
  logout: () => api.post('/auth/logout'),
  register: (payload) => api.post('/auth/register', payload),
  updateProfile: (payload) => api.put('/auth/profile', payload),
  changePassword: (currentPassword, newPassword) =>
    api.put('/auth/password', { current_password: currentPassword, new_password: newPassword }),
};

export const dashboardApi = {
  get: () => api.get('/dashboard'),
};

export const academicYearsApi = {
  list: () => api.get('/academic-years'),
  get: (id) => api.get(`/academic-years/${id}`),
  create: (payload) => api.post('/academic-years', payload),
  update: (id, payload) => api.put(`/academic-years/${id}`, payload),
  remove: (id) => api.delete(`/academic-years/${id}`),
  activate: (id, semesterId = null) =>
    api.post(`/academic-years/${id}/activate`, semesterId ? { semester_id: semesterId } : {}),
  updateSemester: (id, payload) => api.put(`/semesters/${id}`, payload),
  setSemesterStatus: (id, status) => api.post(`/semesters/${id}/status`, { status }),
};

export const subjectsApi = {
  list: (query) => api.get('/subjects', query),
  get: (id) => api.get(`/subjects/${id}`),
  create: (payload) => api.post('/subjects', payload),
  update: (id, payload) => api.put(`/subjects/${id}`, payload),
  remove: (id) => api.delete(`/subjects/${id}`),
};

export const teachersApi = {
  list: (query) => api.get('/teachers', query),
  create: (payload) => api.post('/teachers', payload),
  update: (id, payload) => api.put(`/teachers/${id}`, payload),
  remove: (id) => api.delete(`/teachers/${id}`),
};

export const gradesApi = {
  list: (query) => api.get('/grades', query),
  create: (payload) => api.post('/grades', payload),
  update: (id, payload) => api.put(`/grades/${id}`, payload),
  remove: (id) => api.delete(`/grades/${id}`),
};

export const schedulesApi = {
  list: (query) => api.get('/schedules', query),
  create: (payload) => api.post('/schedules', payload),
  update: (id, payload) => api.put(`/schedules/${id}`, payload),
  remove: (id) => api.delete(`/schedules/${id}`),
};

export const assignmentsApi = {
  list: (query) => api.get('/assignments', query),
  get: (id) => api.get(`/assignments/${id}`),
  create: (payload) => api.post('/assignments', payload),
  update: (id, payload) => api.put(`/assignments/${id}`, payload),
  setStatus: (id, status) => api.patch(`/assignments/${id}/status`, { status }),
  remove: (id) => api.delete(`/assignments/${id}`),
};

export const groupsApi = {
  list: (query) => api.get('/groups', query),
  get: (id) => api.get(`/groups/${id}`),
  create: (payload) => api.post('/groups', payload),
  update: (id, payload) => api.put(`/groups/${id}`, payload),
  remove: (id) => api.delete(`/groups/${id}`),
  addMember: (groupId, payload) => api.post(`/groups/${groupId}/members`, payload),
  updateMember: (groupId, memberId, payload) => api.put(`/groups/${groupId}/members/${memberId}`, payload),
  removeMember: (groupId, memberId) => api.delete(`/groups/${groupId}/members/${memberId}`),
};

export const projectsApi = {
  list: (query) => api.get('/projects', query),
  get: (id) => api.get(`/projects/${id}`),
  create: (payload) => api.post('/projects', payload),
  update: (id, payload) => api.put(`/projects/${id}`, payload),
  remove: (id) => api.delete(`/projects/${id}`),
};

export const enrollmentsApi = {
  list: () => api.get('/enrollments'),
  create: (payload) => api.post('/enrollments', payload),
  update: (id, payload) => api.put(`/enrollments/${id}`, payload),
  remove: (id) => api.delete(`/enrollments/${id}`),
};

export const transactionsApi = {
  list: (query) => api.get('/transactions', query),
  get: (id) => api.get(`/transactions/${id}`),
  create: (payload) => api.post('/transactions', payload),
  update: (id, payload) => api.put(`/transactions/${id}`, payload),
  setVerification: (id, verification_status, notes) =>
    api.patch(`/transactions/${id}/verification`, { verification_status, notes }),
  remove: (id) => api.delete(`/transactions/${id}`),
};

export const plansApi = {
  list: (query) => api.get('/plans', query),
  create: (payload) => api.post('/plans', payload),
  update: (id, payload) => api.put(`/plans/${id}`, payload),
  remove: (id) => api.delete(`/plans/${id}`),
};

export const todosApi = {
  list: () => api.get('/todos'),
  create: (payload) => api.post('/todos', payload),
  update: (id, payload) => api.put(`/todos/${id}`, payload),
  remove: (id) => api.delete(`/todos/${id}`),
};

export const goalsApi = {
  list: () => api.get('/goals'),
  create: (payload) => api.post('/goals', payload),
  update: (id, payload) => api.put(`/goals/${id}`, payload),
  remove: (id) => api.delete(`/goals/${id}`),
};

export const remindersApi = {
  list: () => api.get('/reminders'),
  create: (payload) => api.post('/reminders', payload),
  update: (id, payload) => api.put(`/reminders/${id}`, payload),
  remove: (id) => api.delete(`/reminders/${id}`),
};

export const notesApi = {
  list: (query) => api.get('/notes', query),
  get: (id) => api.get(`/notes/${id}`),
  create: (payload) => api.post('/notes', payload),
  update: (id, payload) => api.put(`/notes/${id}`, payload),
  remove: (id) => api.delete(`/notes/${id}`),
};

export const achievementsApi = {
  list: (query) => api.get('/achievements', query),
  create: (payload) => api.post('/achievements', payload),
  update: (id, payload) => api.put(`/achievements/${id}`, payload),
  remove: (id) => api.delete(`/achievements/${id}`),
};

export const attachmentsApi = {
  list: (entityType, entityId) => api.get('/attachments', { entity_type: entityType, entity_id: entityId }),
  upload: (entityType, entityId, file) => {
    const form = new FormData();
    form.append('entity_type', entityType);
    form.append('entity_id', String(entityId));
    form.append('file', file);
    return api.upload('/attachments', form);
  },
  remove: (id) => api.delete(`/attachments/${id}`),
};

export const reportsApi = {
  get: () => api.get('/reports'),
};
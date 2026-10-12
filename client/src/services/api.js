import axios from 'axios';

/**
 * Centralized Axios API instance
 * In development, Vite proxies requests starting with /api to Express backend
 */
const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json'
  },
  timeout: 15000
});

// Request interceptor: Automatically attach JWT token from localStorage if present
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('staynight_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: Standardize error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const customError = {
      message: error.response?.data?.message || error.message || 'Something went wrong. Please try again.',
      status: error.response?.status
    };
    return Promise.reject(customError);
  }
);

/**
 * Health check endpoint test
 */
export async function checkServerHealth() {
  const response = await api.get('/health');
  return response.data;
}

/**
 * Authentication Service (Phase 2)
 */
export const authService = {
  async register(userData) {
    const response = await api.post('/auth/register', userData);
    return response.data;
  },

  async login(credentials) {
    const response = await api.post('/auth/login', credentials);
    return response.data;
  },

  async getMe() {
    const response = await api.get('/auth/me');
    return response.data;
  }
};

/**
 * Room Management Service (Phase 2)
 */
export const roomService = {
  async getAllRooms(params = {}) {
    const response = await api.get('/rooms', { params });
    return response.data;
  },

  async getRoomById(id) {
    const response = await api.get(`/rooms/${id}`);
    return response.data;
  },

  async getMyRooms() {
    const response = await api.get('/rooms/my-rooms');
    return response.data;
  },

  async createRoom(data) {
    // If data is FormData (file upload), set proper multipart header
    const isFormData = data instanceof FormData;
    const config = isFormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : {};
    const response = await api.post('/rooms', data, config);
    return response.data;
  },

  async updateRoom(id, data) {
    const isFormData = data instanceof FormData;
    const config = isFormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : {};
    const response = await api.put(`/rooms/${id}`, data, config);
    return response.data;
  },

  async deleteRoom(id) {
    const response = await api.delete(`/rooms/${id}`);
    return response.data;
  }
};

export default api;
